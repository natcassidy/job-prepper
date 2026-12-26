import type { Machine, Noted, Observation, Row, World } from '../engine/contract';
import { sidOf } from './signin';
import { inPlace } from './updates';
import { decimal, failures } from './vpn';

/** One line in a computer's event logs. */
export interface Logged {
  at: string;
  log: 'Application' | 'System' | 'Security';
  from: string; // the provider: the program that wrote it
  id: number;
  level: 'Information' | 'Warning' | 'Error';
  message: string;
  seen?: Observation; // what reading it proves
  text?: string; // the part of the message that says so
  rows?: Row[]; // the parts worth reading, for a window. All of the message, if it's left out
}

/**
 * What a computer's logs say, newest first. It's worked out from the state of things, so a log can
 * never disagree with the fault it's about.
 */
export function eventsOn(world: World, on: string): Logged[] {
  return [
    ...vpnFailures(world, on),
    ...database(world, on),
    ...starts(world, on),
    ...updates(world, on),
    ...noted(world, on),
  ].sort((a, b) => b.at.localeCompare(a.at));
}

/** The things Windows itself writes down, by their numbers. */
function noted(world: World, on: string): Logged[] {
  const machine = world.machines?.[on];
  return (machine?.noted ?? []).flatMap((each) => {
    const written = known[each.id]?.(each, machine as Machine);
    if (!written) return [];
    const { seen, ...rest } = written;
    // They stay in the log after the fault is gone.
    return [
      { at: each.at, id: each.id, ...rest, ...(seen && { seen: { ...seen, on, past: true } }) },
    ];
  });
}

// Get-WinEvent leaves the numbers as they are. Event Viewer turns them into names.
const person = (heading: string, who = '') => [
  '',
  `${heading}:`,
  `    Security ID:    ${sidOf(who)}`,
  `    Account Name:   ${who}`,
];

/** What a domain controller writes when something happens to someone's account. */
function aboutAccount(does: string, target: string) {
  return ({ who = '', by = who }: Noted): Omit<Logged, 'at' | 'id'> => ({
    log: 'Security',
    from: 'Microsoft-Windows-Security-Auditing',
    level: 'Information',
    message: [
      does,
      ...person('Subject', by),
      '    Account Domain: CENTRE',
      '    Logon ID:       0x5D2C17',
      ...person(target, who),
      '    Account Domain: CENTRE',
    ].join('\n'),
    rows: [
      ['Whose account', who],
      ['Done by', by],
    ],
  });
}

const fromNetlogon = { log: 'System', from: 'NETLOGON', level: 'Error' } as const;

/**
 * The first line, and the names of the fields, are Windows' own.
 * https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4740
 * https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/appendix-l--events-to-monitor
 * https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/broken-trust-relationship-domain-joined-device-its-domain-secure-channel-issues
 * https://learn.microsoft.com/en-us/troubleshoot/windows-server/group-policy/netlogon-event-id-5719-or-group-policy-event-1129
 */
const known: Record<number, (note: Noted, machine: Machine) => Omit<Logged, 'at' | 'id'>> = {
  4723: aboutAccount("An attempt was made to change an account's password.", 'Target Account'),
  4724: aboutAccount("An attempt was made to reset an account's password.", 'Target Account'),
  4767: aboutAccount('A user account was unlocked.', 'Target Account'),
  4740: ({ who = '', from = '' }, machine) => ({
    log: 'Security',
    from: 'Microsoft-Windows-Security-Auditing',
    level: 'Information',
    message: [
      'A user account was locked out.',
      '',
      'Subject:',
      '    Security ID:    S-1-5-18',
      `    Account Name:   ${machine.host}$`,
      '    Account Domain: CENTRE',
      '    Logon ID:       0x3E7',
      ...person('Account That Was Locked Out', who),
      '',
      'Additional Information:',
      `    Caller Computer Name:   ${from}`,
    ].join('\n'),
    rows: [
      ['Account That Was Locked Out', who],
      ['Caller Computer Name', from],
    ],
    seen: { topic: 'lockout.logged', who, from },
    text: from,
  }),
  3210: () => ({
    ...fromNetlogon,
    message:
      'This computer could not authenticate with \\\\DC01.centre.test, a Windows domain controller for domain CENTRE, and therefore this computer might deny logon requests. This inability to authenticate might be caused by another computer on the same network using the same name or the password for this computer account is not recognized. If this message appears again, contact your system administrator.',
    seen: { topic: 'domain.logged', why: 'not recognized' },
    text: 'recognized.',
  }),
  1129: () => ({
    log: 'System',
    from: 'Microsoft-Windows-GroupPolicy',
    level: 'Error',
    message:
      'The processing of Group Policy failed because of lack of network connectivity to a domain controller. This may be a transient condition. A success message would be generated once the machine gets connected to the domain controller and Group Policy has successfully processed. If you do not see a success message for several hours, then contact your administrator.',
    seen: { topic: 'domain.logged', why: 'no domain' },
    text: 'lack of network connectivity',
  }),
  6005: () => ({
    log: 'System',
    from: 'EventLog',
    level: 'Information',
    message: 'The Event log service was started.',
  }),
};

/** The words come after the program's name in each: a service, and whatever it signs in as. */
const refusedBecause = {
  expired: 'The password for this account has expired.',
  'wrong password': 'The user name or password is incorrect.',
};

/**
 * Each time a service of ours was started. Attendance is made up, and so is what it writes itself.
 * The rest is Windows' own.
 * https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-r2-and-2008/cc756341(v=ws.10)
 * https://learn.microsoft.com/en-us/troubleshoot/windows-server/performance/troubleshoot-application-service-crashing-behavior
 */
function starts(world: World, on: string): Logged[] {
  const machine = world.machines?.[on];
  const manager = { log: 'System', from: 'Service Control Manager', level: 'Error' } as const;
  return (machine?.starts ?? []).flatMap(
    ({ at, service, failed, with: update = '' }, i, all): Logged[] => {
      // They stay in the log after the fault is gone.
      const saw = (more: Record<string, string | boolean>) => ({
        on,
        name: service,
        past: true,
        ...more,
      });
      if (!failed) {
        return [
          {
            at,
            log: 'Application',
            from: service,
            id: 100,
            level: 'Information',
            message: `${service} 5.2 has started. Ready for connections on port 443.`,
            seen: { topic: 'service.ran', ...saw({ with: update }) },
            text: 'has started',
          },
        ];
      }
      const seen = { topic: 'service.failed', ...saw({ why: failed }) };
      if (failed === 'waiting') {
        return [
          {
            at,
            log: 'Application',
            from: service,
            id: 214,
            level: 'Error',
            message: `${service} 5.2 start-up check 4 of 6 failed: RebootPending. ${service} is closing.`,
            seen,
            text: 'RebootPending',
          },
        ];
      }
      if (failed === 'crash') {
        const booted = machine?.restarted ?? '';
        const times = all.slice(i).filter((each) => each.failed === 'crash' && each.at >= booted);
        const made = `${service}.exe, version: 5.2.0.0, time stamp: 0x6841f2c0`;
        return [
          {
            ...{ ...manager, at, id: 7034, seen, text: 'terminated unexpectedly' },
            message: `The ${service} service terminated unexpectedly. It has done this ${times.length} time(s).`,
          },
          {
            at,
            log: 'Application',
            from: 'Application Error',
            id: 1000,
            level: 'Error',
            message: [
              `Faulting application name: ${made}`,
              `Faulting module name: ${made}`,
              'Exception code: 0xc0000005',
              'Fault offset: 0x000000000001c7e4',
              `Faulting application path: C:\\Program Files\\${service}\\${service}.exe`,
            ].join('\n'),
            seen,
            text: 'Faulting application name',
          },
        ];
      }
      const who = machine?.runsAs?.[service]?.who;
      return [
        {
          ...{ ...manager, at, id: 7000, seen, text: 'logon failure' },
          message: `The ${service} service failed to start due to the following error:\nThe service did not start due to a logon failure.`,
        },
        {
          ...{ ...manager, at, id: 7038, seen, text: refusedBecause[failed] },
          message: `The ${service} service was unable to log on as CENTRE\\${who} with the currently configured password due to the following error:\n${refusedBecause[failed]}\n\nTo ensure that the service is configured properly, use the Services snap-in in Microsoft Management Console (MMC).`,
        },
      ];
    },
  );
}

/** The updates that are in, and the restart that put them there. */
function updates(world: World, on: string): Logged[] {
  const machine = world.machines?.[on];
  if (!machine?.updates) return [];
  return [
    ...inPlace(machine).map(
      ({ id, title, at }): Logged => ({
        at,
        log: 'System',
        from: 'Microsoft-Windows-WindowsUpdateClient',
        id: 19,
        level: 'Information',
        message: `Installation Successful: Windows successfully installed the following update: ${title} (${id})`,
        seen: { topic: 'update.listed', on, id, past: true },
        text: id,
      }),
    ),
    ...(machine.restarted
      ? [
          {
            at: machine.restarted,
            log: 'System' as const,
            from: 'EventLog',
            id: 6005,
            level: 'Information' as const,
            message: 'The Event log service was started.',
          },
        ]
      : []),
  ];
}

function vpnFailures(world: World, on: string): Logged[] {
  const machine = world.machines?.[on];
  const who = `${machine?.joined === false ? machine.host : 'CENTRE'}\\${machine?.user ?? 'user'}`;
  return (machine?.failures ?? []).map(({ at, code }) => ({
    at,
    log: 'Application',
    from: 'RasClient',
    id: 20227,
    level: 'Error',
    message: `CoId={8D1F4C7E-52B0-4E0A-B7C6-91A3F05D2E48}: The user ${who} dialed a connection named ${machine?.vpn?.name} which has failed. The error code returned on failure is ${decimal(code)}.`,
    seen: {
      topic: 'vpn.logged',
      on,
      why: Object.values(failures).find((each) => each.code === code)?.why ?? '',
      past: true, // it stays in the log after the fault is gone
    },
    text: `${decimal(code)}`,
  }));
}

/**
 * SQL Server writes these to the Application log as it starts and stops, word for word.
 * https://learn.microsoft.com/en-us/sql/relational-databases/errors-events/database-engine-events-and-errors-26000-to-27999
 * https://learn.microsoft.com/en-us/sql/relational-databases/errors-events/database-engine-events-and-errors-16000-to-17999
 */
function database(world: World, on: string): Logged[] {
  const { database } = world.machines?.[on] ?? {};
  if (!database) return [];
  const { using, started, stopped } = database;
  const wrote = (at: string, id: number, message: string, more: Partial<Logged> = {}): Logged => ({
    ...{ at, log: 'Application', from: 'MSSQLSERVER', id, level: 'Information', message },
    ...more,
  });
  const listening = { seen: { topic: 'database.logged', on, port: using }, text: `${using}]` };
  return [
    ...(stopped
      ? [
          wrote(
            stopped,
            17148,
            "SQL Server is terminating in response to a 'stop' request from Service Control Manager. This is an informational message only. No user action is required.",
            { seen: { topic: 'database.ended', on }, text: 'terminating' },
          ),
        ]
      : []),
    wrote(
      started,
      17126,
      'SQL Server is now ready for client connections. This is an informational message; no user action is required.',
    ),
    wrote(
      started,
      26022,
      `Server is listening on [ 'any' <ipv4> ${using}] accept sockets 1.`,
      listening,
    ),
    wrote(
      started,
      26022,
      `Server is listening on [ 'any' <ipv6> ${using}] accept sockets 1.`,
      listening,
    ),
  ];
}
