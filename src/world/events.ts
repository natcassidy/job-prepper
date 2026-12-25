import type { Observation, World } from '../engine/contract';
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
}

/**
 * What a computer's logs say, newest first. It's worked out from the state of things, so a log can
 * never disagree with the fault it's about.
 */
export function eventsOn(world: World, on: string): Logged[] {
  return [...vpnFailures(world, on), ...database(world, on), ...lockouts(world, on)].sort((a, b) =>
    b.at.localeCompare(a.at),
  );
}

/**
 * A domain controller writes one of these each time it locks somebody's account.
 * https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4740
 */
function lockouts(world: World, on: string): Logged[] {
  const { accounts = {}, host } = world.machines?.[on] ?? {};
  return Object.entries(accounts).flatMap(([who, { lockouts = [] }]) =>
    lockouts.map(({ at, from }) => ({
      at,
      log: 'Security' as const,
      from: 'Microsoft-Windows-Security-Auditing',
      id: 4740,
      level: 'Information' as const,
      message: [
        'A user account was locked out.',
        '',
        'Subject:',
        '\tSecurity ID:\tS-1-5-18',
        `\tAccount Name:\t${host}$`,
        '\tAccount Domain:\tCENTRE',
        '\tLogon ID:\t0x3E7',
        '',
        'Account That Was Locked Out:',
        '\tSecurity ID:\tS-1-5-21-1004336348-1177238915-682003330-1187',
        `\tAccount Name:\t${who}`,
        '',
        'Additional Information:',
        `\tCaller Computer Name:\t${from}`,
      ].join('\n'),
      seen: { topic: 'lockout.logged', on, who, from, past: true },
      text: from,
    })),
  );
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
