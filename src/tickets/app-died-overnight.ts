import type { Cause, Check, RuledOut, Started, Ticket, World } from '../engine/contract';
import { need } from '../engine/need';
import { PENDING } from '../world/updates';

/**
 * SPOILERS: this file holds the answers.
 *
 * The caller blames the update every time, and is right once. What changed last night is a lead. The
 * test server, which hasn't had the update, is what turns it into proof or rules it out.
 */

const SITE = 'attendance.centre.test';
const TEST_SITE = 'attendance-test.centre.test';
const LIVE = '10.20.4.60';
const TEST = '10.20.4.61';
const DNS = '10.20.0.10';
const DC = '10.20.0.11';
const APP = 'Attendance';
const ACCOUNT = 'svc-attendance';

const UPDATE = 'KB5990117';
const LATE = 'KB5990118';
const BEFORE = 'KB5989904';
const NOVEMBER = 'KB5989902';

const WINDOWS = 'for Microsoft server operating system version 24H2 for x64-based Systems';
const DOTNET =
  'for .NET Framework 3.5 and 4.8.1 for Microsoft server operating system version 24H2 for x64';

const rollup = (build: string) =>
  `Package_for_RollupFix~31bf3856ad364e35~amd64~~26100.${build}.1.8`;
const december = rollup('59117');

/** What both servers had before this week. A server without its updates isn't one to compare with. */
const november = (day: string) => [
  {
    id: BEFORE,
    title: `2026-11 Cumulative Update ${DOTNET}`,
    at: `${day}T22:19:00`,
    pack: 'Package_for_DotNetRollup_481~31bf3856ad364e35~amd64~~10.0.59904.2',
  },
  {
    id: NOVEMBER,
    title: `2026-11 Cumulative Update ${WINDOWS}`,
    at: `${day}T22:18:00`,
    pack: rollup('58902'),
  },
];

const restartNeeded: Check['action'] = {
  do: 'run',
  on: 'app01',
  command: `Test-Path "${PENDING}"`,
};

/** Both servers restart the app at four every morning. */
const nightly = (day: string, more: Partial<Started> = {}): Started => ({
  at: `${day}T04:00:12`,
  service: APP,
  with: BEFORE,
  ...more,
});

const crashed: RuledOut = {
  says: 'At 22:32 the app started with the update in place, and ran.',
  facts: ['ran-after'],
};
const serverUp: RuledOut = {
  says: 'The server answers, so it’s on and on the network.',
  facts: ['server-awake'],
};

const everyone: Cause['answers'][string] = {
  says: 'Everyone. Two instructors have been at my door already.',
  facts: ['everyone'],
};
const blames: Cause['answers'][string] = {
  says: 'Your own note. “Updates on Tuesday night.” And this morning it’s dead.',
  facts: ['a-lead'],
};
const mayRestart: Cause['answers'][string] = {
  says: 'Yes, if you tell me first. They’re writing it down on paper until ten.',
  facts: ['may-restart'],
};

/** The live server as it was after last night: updated, restarted, and what the app did then. */
function lastNight(world: World, app: 'app01' | 'app02', starts: Started[]) {
  const server = need(world.machines?.[app], app);
  server.starts = [...starts, ...(server.starts ?? []).filter((each) => each.at < '2026-12-08T12')];
  server.services = { [APP]: 'Stopped' };
  return server;
}

export const ticket: Ticket = {
  id: 'app-died-overnight',
  number: 8,
  title: 'Attendance has stopped working since last night',
  group: 'overnight',
  skills: ['Patching', 'Windows servers', 'Accounts and Active Directory'],
  caller: { name: 'Marcus', role: 'Course coordinator' },
  again: 'Attendance is down this morning. It was fine yesterday. Is it the updates again?',
  chainIntro: 'For Attendance to open, each of these has to be true',

  steps: [
    {
      id: 'up',
      label: 'The server is on',
      term: 'Power and network',
      about: `The app lives on a server of its own, app01, at ${LIVE}. It was restarted last night.`,
      checks: [
        {
          id: 'open-live',
          label: 'Open Attendance on Marcus’s laptop',
          action: { do: 'look', at: `caller/browser/${SITE}` },
          why: 'See it fail yourself, and read the exact message. It’s also the check that has to pass at the end.',
        },
        {
          id: 'ping-live',
          label: 'See if the live server replies',
          action: { do: 'run', on: 'caller', command: `ping ${LIVE}` },
          why: 'Servers sometimes don’t come back from a restart. A reply settles that in five seconds.',
        },
      ],
    },
    {
      id: 'updates',
      label: 'Its updates are finished',
      term: 'Patching',
      about:
        'Many updates go in only partly while Windows runs. The rest happens as it restarts, and until then some files are new and some are old.',
      checks: [
        {
          id: 'patch-list',
          label: 'Open the patch list',
          action: { do: 'look', at: 'patch list' },
          why: 'It says what went on which server, and when. What changed last night is where to look first. It isn’t proof.',
        },
        {
          id: 'installed',
          label: 'List the updates on the live server',
          action: { do: 'run', on: 'app01', command: 'Get-HotFix | Sort-Object InstalledOn' },
          why: 'The list on the server beats the plan on paper. It doesn’t come in order by itself, so sort it by date.',
        },
        {
          id: 'restart-needed',
          label: 'See whether Windows is waiting for a restart',
          action: restartNeeded,
          hint: 'Updates go in, then the server restarts. Is it really finished?',
          why: 'Windows puts this key in the registry when an update needs a restart, and takes it away afterwards. So all you need to know is whether it’s there.',
        },
      ],
    },
    {
      id: 'account',
      label: 'The app can sign in',
      term: 'Service account',
      about:
        'A service signs in to Windows as someone, with a name and a password. This one has an account of its own in the domain.',
      checks: [
        {
          id: 'service',
          label: 'Look at the app’s service',
          action: { do: 'look', at: 'app01/service' },
          why: 'It says whether the app is running, whether it’s set to start by itself, and which account it signs in with.',
        },
        {
          id: 'account',
          label: 'Look at the app’s account',
          action: {
            do: 'run',
            on: 'dc01',
            command: `Get-ADUser ${ACCOUNT} -Properties LockedOut, PasswordExpired, PasswordLastSet | Format-List Enabled, LockedOut, PasswordExpired, PasswordLastSet`,
          },
          hint: 'A service signs in like a person does. Is there anything wrong with its account?',
          why: 'Nobody sees a reminder when a service’s password is about to run out. A program that’s already running carries on, and the next time it starts, it can’t.',
        },
      ],
    },
    {
      id: 'starts',
      label: 'The app starts',
      term: 'Service',
      about:
        'Attendance is a service: a program that Windows starts by itself. It’s restarted at four every morning, on both servers.',
      checks: [
        {
          id: 'app-log',
          label: 'Read the live server’s Application log',
          action: {
            do: 'run',
            on: 'app01',
            command:
              'Get-WinEvent -LogName Application -MaxEvents 4 | Format-List TimeCreated, ProviderName, Message',
          },
          why: 'Programs write here, and so does Windows when one of them crashes. Look at the times as well as the words: when did it last start properly?',
        },
        {
          id: 'system-log',
          label: 'Read its System log',
          action: {
            do: 'run',
            on: 'app01',
            command:
              'Get-WinEvent -LogName System -MaxEvents 5 | Format-List TimeCreated, ProviderName, Message',
          },
          hint: 'The app’s own log goes quiet. Windows keeps another one, about the services it starts.',
          why: 'Windows writes here about its services, its updates and its restarts. If a service never got as far as running, this is the log that knows.',
        },
      ],
    },
    {
      id: 'answers',
      label: 'It answers',
      term: 'App',
      about:
        'The app’s page opens in a browser. There’s a test server too, with the same app on it, and the same account.',
      checks: [
        {
          id: 'open-test',
          label: 'Open the test server’s Attendance',
          action: { do: 'look', at: `caller/browser/${TEST_SITE}` },
          hint: 'There’s a second server with the same app. What’s the same there, and what isn’t?',
          why: 'Two servers that are nearly the same are a gift. If one works and one doesn’t, the cause is in the difference. If neither works, it’s in what they share.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'when',
      text: 'When did it last work?',
      why: 'It narrows down the time. “Last night” can be before the update, or after it.',
    },
    {
      id: 'who',
      text: 'Is it only you, or other people too?',
      why: 'If it’s everyone, look at the server and not at a laptop.',
    },
    {
      id: 'blames',
      text: 'What makes you think it’s the updates?',
      why: 'People often have a good reason. Find out what they saw, and what they’re guessing.',
    },
    {
      id: 'restart',
      text: 'If I need to restart it, is now all right?',
      why: 'A restart takes the app away from everybody. Ask before you need it.',
    },
  ],

  facts: [
    {
      id: 'worked-at-five',
      note: 'It worked at five yesterday afternoon',
      means: 'That was before the update. So it could be the update, or anything else since then.',
    },
    {
      id: 'worked-late',
      note: 'It worked at eleven last night',
      means:
        'Check that against the time of the update. If the update was earlier, the app ran with it.',
    },
    {
      id: 'everyone',
      note: 'Nobody can open Attendance',
      means: 'So it’s the server or the app, and not one laptop.',
    },
    {
      id: 'a-lead',
      note: 'Marcus blames the updates because of the timing',
      means: 'It’s a good lead. But other things happen at night too, so it needs testing.',
    },
    {
      id: 'may-restart',
      note: 'The server may be restarted, if Marcus knows first',
      means: 'Classes write attendance down on paper until ten.',
    },

    {
      id: 'page-down',
      note: 'Attendance doesn’t answer',
      means: 'The browser found the server’s address, and nothing answered there.',
      highlight: 'took too long to respond',
      when: [{ topic: 'site.opened', site: SITE, ok: false }],
      fails: 'answers',
    },
    {
      id: 'page-up',
      note: 'Attendance opens',
      means: 'People can use it again.',
      highlight: 'The page opens',
      when: [{ topic: 'site.opened', on: 'caller', site: SITE, ok: true }],
      shows: { step: 'answers', state: 'working' },
    },
    {
      id: 'server-awake',
      note: 'The live server replies',
      means: 'It came back from last night’s restart. So the trouble is on it, not with it.',
      highlight: `Reply from ${LIVE}`,
      when: [{ topic: 'ping', on: 'caller', ip: LIVE, ok: true }],
      shows: { step: 'up', state: 'working' },
    },
    {
      id: 'only-live',
      note: 'The live server was updated last night. The test server wasn’t',
      means:
        'They run the same app, and last night is the difference between them. So compare the two.',
      highlight: 'Not yet',
      when: [{ topic: 'document.read', id: 'patch list' }],
    },
    {
      id: 'second-update',
      note: `A second update, ${LATE}, went in at 22:48, after the restart`,
      means:
        'Nobody planned it, and the time set aside for restarts ended at 23:00. See whether it needed one.',
      highlight: '22:48',
      when: [{ topic: 'document.read', id: 'patch list', proves: 'second update' }],
    },
    {
      id: 'installed',
      note: `${UPDATE} was installed on the live server on 8 December`,
      means:
        'So the update really did go in, as planned. This doesn’t say whether it did any harm.',
      highlight: UPDATE,
      when: [{ topic: 'update.listed', on: 'app01', id: UPDATE }],
    },
    {
      id: 'waiting',
      note: 'Windows on the live server is waiting for a restart',
      means:
        'An update is only partly in. Some files are new, and others are swapped as the server restarts. An app that needs both can’t rely on either.',
      highlight: ['True', 'Install Pending'],
      when: [{ topic: 'restart.pending', on: 'app01', pending: true }],
      shows: { step: 'updates', state: 'broken' },
    },
    {
      id: 'finished',
      note: 'Windows on the live server isn’t waiting for a restart',
      means: 'So whatever was installed is all the way in.',
      highlight: ['False', 'State : Installed'],
      when: [{ topic: 'restart.pending', on: 'app01', pending: false }],
      shows: { step: 'updates', state: 'working' },
    },
    {
      id: 'service-stopped',
      note: 'The Attendance service is stopped, though it’s set to start by itself',
      means:
        'So nobody switched it off for good. Something stops it from running. The logs may say what.',
      highlight: 'Stopped',
      when: [{ topic: 'service.read', on: 'app01', name: APP, status: 'Stopped' }],
    },
    {
      id: 'service-running',
      note: 'The Attendance service is running',
      means: 'It started, and it stayed up.',
      highlight: 'Running',
      when: [{ topic: 'service.read', on: 'app01', name: APP, status: 'Running' }],
      shows: { step: 'starts', state: 'working' },
    },
    {
      id: 'runs-as',
      note: `The app signs in as CENTRE\\${ACCOUNT}`,
      means:
        'It’s an ordinary account in the domain, so the domain’s rules for passwords go for it too.',
      highlight: ACCOUNT,
      when: [{ topic: 'service.account', on: 'app01', name: APP, who: ACCOUNT }],
    },
    {
      id: 'account-fine',
      note: 'The app’s account is on, and its password hasn’t expired',
      means: 'So the app can sign in with it.',
      highlight: ['PasswordExpired : False', 'PasswordExpired   : False'],
      when: [{ topic: 'password.expired', on: 'dc01', who: ACCOUNT, expired: false }],
      shows: { step: 'account', state: 'working' },
    },
    {
      id: 'account-expired',
      note: 'The password of the app’s account has expired',
      means:
        'It was set on 10 August, and here a password lasts 120 days. That ran out late last night. The app stayed up until its next restart, at four.',
      highlight: ['PasswordExpired : True', 'PasswordExpired   : True'],
      when: [{ topic: 'password.expired', on: 'dc01', who: ACCOUNT, expired: true }],
      shows: { step: 'account', state: 'broken' },
    },
    {
      id: 'crashes',
      note: 'The app has crashed at every start since 22:32 last night',
      means:
        'That’s a minute after the restart that finished the update. The log says that it crashed, and not why.',
      highlight: ['Faulting application name', 'terminated unexpectedly'],
      when: [{ topic: 'service.failed', on: 'app01', why: 'crash' }],
      shows: { step: 'starts', state: 'broken' },
    },
    {
      id: 'closed-itself',
      note: 'At four the app checked whether a restart was pending, and closed itself',
      means:
        'RebootPending is Windows’ name for “waiting for a restart”. The app’s maker decided that it shouldn’t run on files that are only partly replaced.',
      highlight: 'RebootPending',
      when: [{ topic: 'service.failed', on: 'app01', why: 'waiting' }],
      shows: { step: 'updates', state: 'broken' },
      fails: 'starts',
    },
    {
      id: 'refused',
      note: 'Windows wouldn’t sign the app in at four, because its password has expired',
      means:
        'So the app never got to run at all. That’s why its own log says nothing about this morning.',
      highlight: ['The password for this account has expired.', 'logon failure'],
      when: [{ topic: 'service.failed', on: 'app01', why: 'expired' }],
      shows: { step: 'account', state: 'broken' },
      fails: 'starts',
    },
    {
      id: 'mismatch',
      note: 'The app is still using the account’s old password',
      means:
        'The domain has a new one, and the service has to be given it too. It’s kept in two places.',
      highlight: 'The user name or password is incorrect.',
      when: [{ topic: 'service.failed', on: 'app01', why: 'wrong password' }],
    },
    {
      id: 'ran-after',
      note: 'At 22:32, with the update in place, the app started normally',
      means: 'So it can run with that update. Whatever stopped it came later in the night.',
      highlight: '10:32:10 PM',
      when: [{ topic: 'service.ran', on: 'app01', name: APP, with: UPDATE }],
    },
    {
      id: 'test-fine',
      note: 'Attendance on the test server works',
      means:
        'It’s the same app, with the same account. So look for what’s different between the two.',
      highlight: 'The page opens',
      when: [{ topic: 'site.opened', site: TEST_SITE, ok: true }],
    },
    {
      id: 'test-down',
      note: 'Attendance on the test server is down as well',
      means: 'So don’t look for what’s special about the live server. Look for what the two share.',
      highlight: 'took too long to respond',
      when: [{ topic: 'site.opened', site: TEST_SITE, ok: false }],
    },
    {
      id: 'differs-by-update',
      note: 'The server without the update is fine, and the one with it isn’t',
      means:
        'They have the same app, the same account and the same updates from November. Now the timing is more than a coincidence.',
      from: ['only-live', 'test-fine'],
    },
    {
      id: 'not-the-update',
      note: 'The server without the update is down too',
      means:
        'So the update can’t be what stopped it. They share the app, the account and the restart at four.',
      from: ['only-live', 'test-down'],
    },
  ],

  decoys: [
    { id: 'server-off', label: 'The live server never came back after last night’s restart' },
    {
      id: 'left-off',
      label: 'Somebody stopped the app for the updates, and forgot to start it again',
    },
  ],

  fixes: [
    {
      id: 'start-it',
      label: 'Start the app again',
      actions: [{ do: 'run', on: 'app01', command: `Start-Service ${APP}` }],
      risk: 'Nothing: it’s stopped already. But Windows tried the same thing at four this morning.',
      undo: 'Stop it with Stop-Service.',
    },
    {
      id: 'remove-update',
      label: `Take off ${UPDATE}, and hold it back for now`,
      actions: [
        {
          do: 'run',
          on: 'app01',
          command: `DISM /Online /Remove-Package /PackageName:${december} /NoRestart`,
        },
        { do: 'set', thing: 'patch list', control: 'hold back', to: UPDATE },
      ],
      risk: 'The server goes without December’s security fixes until there’s an answer. It’s one update on one server, and it’s written down. It comes off at the next restart.',
      undo: 'Install the update again.',
      half: 'It’s set to come off. But nobody has told the patch list, so it would be back the next time updates go on.',
      next: 'restart',
    },
    {
      id: 'restart',
      label: 'Agree on a time with Marcus, and restart the live server',
      actions: [{ do: 'run', on: 'app01', command: 'Restart-Computer' }],
      risk: 'Everything on that server is away for a few minutes. Attendance is down already, and Marcus knows.',
      undo: 'You can’t. It’s done as soon as it starts.',
      again: true,
      forGood: true,
    },
    {
      id: 'new-password',
      label: 'Give the app’s account a new password: in the domain, and on both servers',
      actions: [
        {
          do: 'run',
          on: 'dc01',
          command: `Set-ADAccountPassword -Identity ${ACCOUNT} -Reset -NewPassword (Read-Host "New password" -AsSecureString)`,
        },
        { do: 'set', thing: 'app01/service', control: 'password', to: 'the new password' },
        { do: 'set', thing: 'app02/service', control: 'password', to: 'the new password' },
      ],
      risk: 'Whatever else uses this account stops at its next sign-in, until it has the new one too. Here that’s only these two servers. Keep the password in the team’s password safe.',
      undo: 'You can’t go back to the old one. Set another, in all three places.',
      forGood: true,
      half: 'The domain has a new password. The service still uses the old one, on both servers.',
    },
    {
      id: 'remove-all',
      label: 'Take off all of this year’s updates, to be safe',
      actions: [{ do: 'set', thing: 'app01/updates', control: 'remove', to: 'all updates' }],
      risk: 'Every hole they closed is open again.',
      undo: 'Install them all again, one restart after another.',
      harm: 'One update is a suspect, at most. Taking off the rest puts the whole server at risk, and you still wouldn’t know what did it.',
    },
    {
      id: 'never-update',
      label: 'Turn updates off on both servers, so this never happens again',
      actions: [{ do: 'set', thing: 'patch list', control: 'updates', to: 'off' }],
      risk: 'Attendance stays down this morning. And every hole that’s found in Windows from now on stays open on these two.',
      undo: 'Turn them on again, and catch up.',
      harm: 'Break-ins often come through a hole that an update had already closed. The answer to a bad update is to try it on the test server first.',
    },
  ],

  healthy: {
    now: '2026-12-09T08:20',
    machines: {
      caller: {
        label: 'Marcus’s laptop',
        host: 'LT-MARCUS',
        ip: '10.20.8.47',
        dns: [DNS],
        user: 'marcus',
      },
      app01: {
        label: 'Live server',
        host: 'APP01',
        ip: LIVE,
        dns: [DNS],
        services: { [APP]: 'Running' },
        runsAs: { [APP]: { who: ACCOUNT, since: '2026-10-13T10:05' } },
        restarted: '2026-12-08T22:31:04',
        updates: [
          {
            id: UPDATE,
            title: `2026-12 Cumulative Update ${WINDOWS}`,
            at: '2026-12-08T22:31:40',
            pack: december,
          },
          ...november('2026-11-10'),
        ],
        starts: [
          nightly('2026-12-09', { with: UPDATE }),
          { at: '2026-12-08T22:32:10', service: APP, with: UPDATE },
          nightly('2026-12-08'),
          nightly('2026-12-07'),
          nightly('2026-12-06'),
        ],
      },
      app02: {
        label: 'Test server',
        host: 'APP02',
        ip: TEST,
        dns: [DNS],
        services: { [APP]: 'Running' },
        runsAs: { [APP]: { who: ACCOUNT, since: '2026-10-13T10:05' } },
        restarted: '2026-11-12T22:20:11',
        updates: november('2026-11-12'),
        starts: [nightly('2026-12-09'), nightly('2026-12-08'), nightly('2026-12-07')],
      },
      dc01: {
        label: 'Domain controller',
        host: 'DC01',
        ip: DC,
        dns: [DNS],
        accounts: {
          [ACCOUNT]: {
            name: 'Attendance service',
            enabled: true,
            locked: false,
            passwords: ['2026-10-13T10:05'],
          },
          marcus: {
            name: 'Marcus',
            enabled: true,
            locked: false,
            passwords: ['2026-09-21T09:12'],
          },
        },
        lockout: { threshold: 5, minutes: 30 },
      },
    },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: {
          [SITE]: { addresses: [LIVE], ttl: 3600 },
          [TEST_SITE]: { addresses: [TEST], ttl: 3600 },
          'app01.centre.test': { addresses: [LIVE], ttl: 3600 },
          'app02.centre.test': { addresses: [TEST], ttl: 3600 },
          'dc01.centre.test': { addresses: [DC], ttl: 3600 },
        },
      },
    },
    listeners: [
      { ip: LIVE, port: 443, label: 'Attendance', site: SITE, service: APP },
      { ip: TEST, port: 443, label: 'Attendance (test)', site: TEST_SITE, service: APP },
    ],
    documents: {
      'patch list': {
        title: 'Patch list, December',
        rows: [
          ['What', `${UPDATE}, the cumulative update for Windows Server 2025`],
          ['app01, live', 'Tuesday 8 December. In at 22:26, restarted at 22:31'],
          ['app02, test', 'Not yet. Planned for Thursday 10 December'],
        ],
      },
    },
  },

  lab: {
    title: 'What a server remembers about last night',
    about:
      'Two of the three causes, on a server of your own: a Windows that’s waiting for a restart, and a service whose account is refused. You read the same logs that settle the ticket, with all the noise a real server has in them.',
    minutes: 25,
    tried: false,
    needs: [
      'A Windows Server virtual machine with Desktop Experience, which has the usual windows. Nothing else should depend on it, because you’ll restart it',
      'An administrator account on it',
    ],
    setUp: [
      {
        do: 'Open Windows PowerShell as administrator. See which updates the server has, and which restarts it’s had. 6005 is Windows saying that its log has started, which it does at every start.',
        type: [
          'Get-HotFix | Sort-Object InstalledOn',
          "Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='EventLog'; Id=6005} -MaxEvents 5",
        ],
        expect:
          'A short list of updates with their dates, and the last few times the server started.',
      },
      {
        do: 'Ask whether Windows is waiting for a restart.',
        type: [`Test-Path "${PENDING}"`],
        expect: 'False. If it says True, restart the server and ask again.',
      },
    ],
    breakIt: [
      {
        do: 'First: add something that needs a restart, and don’t restart.',
        type: ['Install-WindowsFeature Containers'],
        expect: 'Restart Needed says Yes, and a warning says to restart the server.',
      },
      {
        do: 'Second: give a service an account that can’t sign in. This makes a local account, and asks for a password of your own choice.',
        type: ['New-LocalUser svc-lab -Password (Read-Host "New password" -AsSecureString)'],
      },
      {
        do: 'Open Services. Find Print Spooler, and open its Log On tab. Choose “This account”, type .\\svc-lab, and give it a wrong password on purpose. Then restart the service.',
        type: ['Restart-Service Spooler'],
        expect: 'An error. It says that the service can’t be started, and not why.',
      },
    ],
    findIt: [
      {
        do: 'Ask about the restart again.',
        type: [`Test-Path "${PENDING}"`],
        expect: 'True. Nothing else on the server looks any different.',
      },
      {
        do: 'See what the System log has to say about the service.',
        type: [
          "Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='Service Control Manager'} -MaxEvents 5 | Format-List TimeCreated, Id, Message",
        ],
        expect:
          'Events 7038 and 7000, a moment apart. 7000 says it was a logon failure, and 7038 says why. In the ticket it was an expired password. Here it’s a wrong one, so the reason is worded differently.',
      },
    ],
    putItBack: [
      {
        do: 'Give the spooler its usual account again, start it, and remove the one you made. Keep the space after obj=.',
        type: [
          'sc.exe config Spooler obj= LocalSystem',
          'Start-Service Spooler',
          'Remove-LocalUser svc-lab',
        ],
      },
      {
        do: 'Restart, so that the feature is all the way in. Then ask again.',
        type: ['Restart-Computer', `Test-Path "${PENDING}"`],
        expect: 'False. The restart is all it was waiting for.',
      },
      {
        do: 'Take the feature off, and restart once more.',
        type: ['Uninstall-WindowsFeature Containers', 'Restart-Computer'],
      },
    ],
  },

  shift: {
    place: 'attendance',
    asks: 'who',
    chases: 'Marcus here. We’re writing it down on paper, and that’ll do for an hour or so.',
    late: 'It’s Marcus. Paper won’t do any more. The next groups are here, and I can’t see who’s missing.',
  },

  goal: [
    {
      label: 'Have Marcus open Attendance',
      why: 'That’s what failed. A service that says it’s running isn’t the same as a page that opens.',
      action: { do: 'look', at: `caller/browser/${SITE}` },
      expect: { topic: 'site.opened', on: 'caller', site: SITE, ok: true },
    },
    {
      label: 'Open Attendance on the test server',
      why: 'It uses the same account, so what you did to one can stop the other.',
      action: { do: 'look', at: `caller/browser/${TEST_SITE}` },
      expect: { topic: 'site.opened', on: 'caller', site: TEST_SITE, ok: true },
    },
    {
      label: 'See that nothing on the live server is waiting for a restart',
      why: 'If something is, tonight could go like last night. Leave the server finished.',
      action: restartNeeded,
      expect: { topic: 'restart.pending', on: 'app01', pending: false },
    },
  ],

  causes: [
    {
      id: 'update-breaks-it',
      round: 'guided',
      label: 'Last night’s update makes the app crash as it starts',
      breaks: 'starts',
      says: 'Attendance is down. It was fine when I left. Didn’t you do updates last night?',
      thanks: 'It’s up. So it was the updates. Will it happen again next month?',
      stuck: {
        many: 'everyone',
        by: 100,
        says: 'Nobody could open Attendance. They could keep it on paper for part of the morning.',
      },
      answers: {
        when: { says: 'It was on my screen when I left, at five.', facts: ['worked-at-five'] },
        who: everyone,
        blames,
        restart: mayRestart,
      },
      change: (world) => {
        const server = lastNight(world, 'app01', [
          nightly('2026-12-09', { failed: 'crash', with: UPDATE }),
          { at: '2026-12-08T22:32:10', service: APP, failed: 'crash', with: UPDATE },
        ]);
        need(server.updates?.[0], UPDATE).breaks = APP;
      },
      path: [
        { ask: 'when' },
        { ask: 'blames' },
        { check: 'open-live' },
        { check: 'ping-live' },
        { mark: 'up', as: 'working' },
        { check: 'patch-list' },
        { check: 'restart-needed' },
        { mark: 'updates', as: 'working' },
        { check: 'app-log' },
        { mark: 'starts', as: 'broken' },
        { check: 'open-test' },
      ],
      provenBy: [['crashes', 'differs-by-update']],
      doubts: {
        crashes: 'What happens when the app tries to start, and since when?',
        'differs-by-update':
          'The update is one thing that happened last night. How does a server without it do?',
      },
      notThese: {
        'half-updated': {
          says: 'Windows isn’t waiting for a restart, and the app got far enough to crash.',
          facts: ['finished', 'crashes'],
        },
        'account-expired': {
          says: 'The app signed in and started before it crashed, and the test server uses the same account.',
          facts: ['crashes', 'test-fine', 'account-fine'],
        },
        'server-off': serverUp,
        'left-off': {
          says: 'The log shows Windows starting it twice since then. It crashed both times.',
          facts: ['crashes'],
        },
      },
      solvedBy: [['remove-update', 'restart']],
      notYet: [
        {
          after: 'remove-update',
          says: 'The update is still in place. It comes off when the server restarts, so agree on a time.',
        },
        { after: 'restart', says: 'The server is back, and the app has crashed again.' },
        { after: 'start-it', says: 'It started, and crashed again after a few seconds.' },
      ],
      writeUp: {
        cause: `Attendance crashed at every start after ${UPDATE} went on the live server on Tuesday night. The test server runs the same app without that update, and was fine.`,
        fix: `Took off ${UPDATE} with DISM, restarted at a time agreed with Marcus, and held the update back on the patch list. Asked the app’s supplier about it.`,
        prevent:
          'Update the test server first, open the app there, and wait a day before the live one. This month it was the other way round.',
        mention: [
          'How you know it was the update, and not only the timing',
          'One update came off, and the others stayed',
          'Who is following it up, because the server can’t go without for long',
        ],
      },
    },
    {
      id: 'half-updated',
      round: 'hints',
      label: 'An update is only partly in, and Windows is waiting for another restart',
      breaks: 'updates',
      says: 'Attendance won’t open this morning. You did updates last night, didn’t you? It was fine before that.',
      thanks: 'Back already? I’d have guessed you’d need all morning.',
      stuck: {
        many: 'everyone',
        by: 100,
        says: 'Nobody could open Attendance. They could keep it on paper for part of the morning.',
      },
      answers: {
        when: { says: 'Yesterday at five, when I left.', facts: ['worked-at-five'] },
        who: everyone,
        blames,
        restart: mayRestart,
      },
      change: (world) => {
        const server = lastNight(world, 'app01', [
          nightly('2026-12-09', { failed: 'waiting', with: UPDATE }),
          { at: '2026-12-08T22:32:10', service: APP, with: UPDATE },
        ]);
        server.updates?.unshift({
          id: LATE,
          title: `2026-12 Cumulative Update ${DOTNET}`,
          at: '2026-12-08T22:48:00',
          pack: 'Package_for_DotNetRollup_481~31bf3856ad364e35~amd64~~10.0.60118.1',
          unfinished: true,
        });
        const list = need(world.documents?.['patch list'], 'patch list');
        list.rows.push(['app01, live', `${LATE}, for .NET Framework, went in by itself at 22:48`]);
        list.proves = 'second update';
      },
      path: [
        { ask: 'when' },
        { check: 'open-live' },
        { check: 'ping-live' },
        { mark: 'up', as: 'working' },
        { check: 'app-log' },
        { check: 'restart-needed' },
        { mark: 'updates', as: 'broken' },
      ],
      provenBy: [['waiting', 'closed-itself']],
      doubts: {
        waiting: 'Are last night’s updates really finished?',
        'closed-itself': 'What happened when the app tried to start at four?',
      },
      notThese: {
        'update-breaks-it': crashed,
        'account-expired': {
          says: 'The app got to run its own checks at four, so Windows had signed it in.',
          facts: ['closed-itself', 'account-fine', 'test-fine'],
        },
        'server-off': serverUp,
        'left-off': {
          says: 'The app started at 22:32, after the update. It closed itself at four.',
          facts: ['ran-after', 'closed-itself'],
        },
      },
      solvedBy: [['restart']],
      notYet: [
        {
          after: 'start-it',
          says: 'It ran the same check, and closed itself again. Windows is still waiting.',
        },
        {
          after: 'remove-update',
          says: 'The app started with this update in place, at 22:32. So it hadn’t done anything wrong, and without it the server is missing December’s security fixes.',
          undo: true,
        },
      ],
      writeUp: {
        cause: `A second update, ${LATE}, went on the live server at 22:48, after Tuesday’s planned restart, and needed another one. At its own restart at four, Attendance saw that Windows was waiting, and closed itself.`,
        fix: 'Restarted the server at a time agreed with Marcus. The update finished, the app started, and nothing is waiting any more.',
        prevent:
          'After an update night, check that nothing is still waiting for a restart before you call it done. And leave time for a second one.',
        mention: [
          'The update itself did no harm. It wasn’t finished',
          'Marcus knew about the restart first',
          'You checked afterwards that nothing was waiting',
        ],
      },
    },
    {
      id: 'account-expired',
      round: 'solo',
      label: 'The password of the app’s own account has expired',
      breaks: 'account',
      says: 'Good morning. Attendance is down, and I know why: your updates last night. Can you take them off?',
      thanks: 'So it wasn’t the updates at all? I’d have bet my lunch on it.',
      stuck: {
        many: 'everyone',
        by: 100,
        says: 'Nobody could open Attendance. They could keep it on paper for part of the morning.',
      },
      answers: {
        when: {
          says: 'I looked something up from home at about eleven. It was fine then.',
          facts: ['worked-late'],
        },
        who: everyone,
        blames,
        restart: mayRestart,
      },
      change: (world) => {
        lastNight(world, 'app01', [
          nightly('2026-12-09', { failed: 'expired', with: UPDATE }),
          { at: '2026-12-08T22:32:10', service: APP, with: UPDATE },
        ]);
        lastNight(world, 'app02', [
          nightly('2026-12-09', { failed: 'expired' }),
          nightly('2026-12-08'),
        ]);
        const set = '2026-08-10T23:50';
        const account = need(world.machines?.dc01?.accounts?.[ACCOUNT], ACCOUNT);
        account.passwords = [set];
        for (const app of ['app01', 'app02']) {
          need(world.machines?.[app]?.runsAs?.[APP], app).since = set;
        }
      },
      path: [
        { ask: 'when' },
        { check: 'ping-live' },
        { mark: 'up', as: 'working' },
        { check: 'patch-list' },
        { check: 'open-test' },
        { check: 'system-log' },
        { mark: 'account', as: 'broken' },
      ],
      provenBy: [['refused'], ['account-expired', 'runs-as', 'test-down']],
      doubts: {
        refused: 'What did Windows write down when it tried to start the app at four?',
        'account-expired': 'Is the account that the app signs in with still good?',
        'runs-as': 'Which account does the app use?',
        'test-down': 'Does it fit what you see on the other server?',
      },
      notThese: {
        'update-breaks-it': {
          says: 'The test server hasn’t had the update, and it’s down too.',
          facts: ['not-the-update', 'ran-after'],
        },
        'half-updated': {
          says: 'Windows isn’t waiting for a restart, and the app never got to run.',
          facts: ['finished', 'refused'],
        },
        'server-off': serverUp,
        'left-off': {
          says: 'Windows tried to start it at four, and the account was refused.',
          facts: ['refused', 'ran-after'],
        },
      },
      solvedBy: [['new-password']],
      notYet: [
        {
          after: 'start-it',
          says: 'Windows refused to sign the app in again. Starting it once more doesn’t give it a password that works.',
        },
        {
          after: 'restart',
          says: 'The server is back, and the app still can’t sign in.',
        },
        {
          after: 'remove-update',
          says: 'The test server never had that update, and it’s down as well. So the update hadn’t done anything wrong, and without it the server is missing December’s security fixes.',
          undo: true,
        },
      ],
      writeUp: {
        cause: `The password of ${ACCOUNT}, the account Attendance signs in with, expired late on Tuesday night, 120 days after it was set. The app ran until its restart at four, and couldn’t sign in again. The update on the same evening had nothing to do with it: the test server hadn’t had it, and was down too.`,
        fix: 'Set a new password in the domain, and gave it to the service on both servers. Attendance opens on both.',
        prevent:
          'Keep a list of the accounts that services use, with a reminder two weeks before a password runs out. Better still, move the app to a managed service account (gMSA). Windows changes that password by itself.',
        mention: [
          'What ruled out the update',
          'The password was changed in every place that uses it',
          'What will stop it from happening again in 120 days',
        ],
      },
    },
  ],

  sources: [
    {
      title: 'Event ID 7038: Service Start Operations',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-r2-and-2008/cc756341(v=ws.10)',
      checks:
        'What Windows writes when a service can’t sign in, and that an expired password causes it',
    },
    {
      title: 'Troubleshoot application or service crashing behavior',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/performance/troubleshoot-application-service-crashing-behavior',
      checks: 'What the Application log says about a crash, and what it doesn’t',
    },
    {
      title: 'KB5064489 for Windows Server 2025',
      url: 'https://support.microsoft.com/en-us/topic/6d701323-0247-482a-98ae-6b23032fa45f',
      checks:
        'wusa can’t remove a monthly update, and DISM /Remove-Package can. Every update says so',
    },
    {
      title: 'Determine pending reboot status, PowerShell style',
      url: 'https://devblogs.microsoft.com/scripting/determine-pending-reboot-statuspowershell-style-part-1/',
      checks: 'The RebootPending key exists only while a restart is needed',
    },
    {
      title: 'Get-HotFix',
      url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/get-hotfix',
      checks: 'What it lists, and that you have to sort it',
    },
    {
      title: 'Group Managed Service Accounts overview',
      url: 'https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-managed-service-accounts/group-managed-service-accounts/group-managed-service-accounts-overview',
      checks: 'Windows can manage a service account’s password by itself',
    },
  ],
};
