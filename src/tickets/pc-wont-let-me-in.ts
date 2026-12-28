import type { RuledOut, Ticket } from '../engine/contract';
import { need } from '../engine/need';

/**
 * SPOILERS: this file holds the answers.
 *
 * “Won’t let me in” hides three different questions: into what, who else, and where else. The
 * sign-in screen, the commands and the browser all go by the same rules in `world/domain.ts`.
 */

const SITE = 'lms.centre.test';
const DC = '10.20.0.11';
const DC_NAME = 'dc01.centre.test';
const DNS = '10.20.0.10';
const TIME = 'W32Time';

const accountFine: RuledOut = {
  says: 'The domain has her account turned on, and it isn’t locked.',
  facts: ['account-on'],
};
const domainUp: RuledOut = {
  says: 'It’s up. It answers when you ask it something.',
  facts: ['account-on', 'dc-answers'],
};
const windowsFirst = (says: string): RuledOut => ({
  says: 'It’s Windows that refuses her, before she gets as far as any site.',
  facts: [says],
});

export const ticket: Ticket = {
  id: 'pc-wont-let-me-in',
  number: 6,
  title: 'This classroom PC won’t let me in',
  group: 'sign-in',
  skills: ['Accounts and Active Directory', 'Windows desktops'],
  caller: { name: 'Dana', role: 'Instructor' },
  again: 'It’s the teaching PC in Room 12 again. It won’t let me in.',
  chainIntro: 'For anyone to start work on this PC, it has to',

  steps: [
    {
      id: 'network',
      label: 'Be on the network',
      term: 'Cable',
      about:
        'The PC is on a cable, which goes to a socket in the wall. Without a live one it can’t ask anybody anything.',
      checks: [
        {
          id: 'adapter',
          label: 'Check the PC’s network card',
          action: {
            do: 'run',
            on: 'room12',
            command: 'Get-NetAdapter | Format-List Name, Status, LinkSpeed',
          },
          hint: 'Is the PC talking to anything at all?',
          why: 'You use the PC’s own administrator account for this, because that works without the domain. Up means there’s a signal on the cable. Disconnected means there’s none.',
        },
        {
          id: 'cable',
          label: 'Look where the network cable goes',
          action: { do: 'look', at: 'room12/cable' },
          hint: 'There’s no signal. Where does the cable end up?',
          why: 'The light beside the PC’s network socket shows a live connection without signing in to anything.',
        },
        {
          id: 'sockets',
          label: 'Open the list of wall sockets',
          action: { do: 'look', at: 'socket list' },
          why: 'Many wall sockets aren’t connected to anything behind the wall. From the front they all look the same.',
        },
      ],
    },
    {
      id: 'dc',
      label: 'Find the domain',
      term: 'Domain controller',
      about:
        'A server called a domain controller keeps everyone’s accounts. The PC asks it whether a name and password are right, like an app asking an identity service.',
      checks: [
        {
          id: 'ping-dc',
          label: 'See if the domain controller replies to the PC',
          action: { do: 'run', on: 'room12', command: `ping ${DC_NAME}` },
          hint: 'Can the PC reach the server it has to ask?',
          why: 'It tests the way there from the PC itself. It says nothing about whether the domain accepts the PC.',
        },
        {
          id: 'change-list',
          label: 'Read the change list',
          action: { do: 'look', at: 'change list' },
          why: 'Something about Room 12 may have been written down. It’s a lead, not proof.',
        },
      ],
    },
    {
      id: 'trust',
      label: 'Be known to the domain',
      term: 'Computer account',
      about:
        'A PC has an account in the domain too, with a password that it changes by itself. The domain answers questions only from computers it knows.',
      checks: [
        {
          id: 'channel',
          label: 'Test whether the domain accepts the PC',
          action: { do: 'run', on: 'room12', command: 'Test-ComputerSecureChannel' },
          hint: 'People have passwords. So does the PC. Does its own still work?',
          why: 'It’s the PC signing in as itself. It can only work if the PC can reach the domain, so check that as well before you read much into a False.',
        },
      ],
    },
    {
      id: 'person',
      label: 'Accept the person',
      term: 'User account',
      about:
        'Then comes the person: an account that’s turned on, that isn’t locked, and the right password.',
      checks: [
        {
          id: 'dana-here',
          label: 'Watch Dana sign in on the PC',
          action: { do: 'look', at: 'room12/windows/dana' },
          hint: 'What exactly does Windows say when she tries?',
          why: 'Read the message on the screen yourself, word for word. Windows says something different for each kind of refusal.',
        },
        {
          id: 'priya-here',
          label: 'Ask Priya to sign in on the PC',
          action: { do: 'look', at: 'room12/windows/priya' },
          why: 'If someone else gets in, find out what’s different about them. It may not be their account.',
        },
        {
          id: 'dana-on-9',
          label: 'Ask Dana to sign in on the Room 9 PC',
          action: { do: 'look', at: 'room9/windows/dana' },
          why: 'It’s the same person and password on another PC. If it works there, leave her account alone.',
        },
        {
          id: 'account',
          label: 'Look at Dana’s account',
          action: {
            do: 'run',
            on: 'dc01',
            command: 'Get-ADUser dana -Properties LockedOut | Format-List Name, Enabled, LockedOut',
          },
          why: 'An account that’s locked or turned off stops one person on every PC. It’s quick to rule out.',
        },
      ],
    },
    {
      id: 'time',
      label: 'Have the right time',
      term: 'Clock',
      about:
        'Windows can let people in with the wrong time, but a browser can’t open a secure site. The site’s certificate has a first and a last day, and with the clock years out, none looks right.',
      checks: [
        {
          id: 'clock',
          label: 'Check the PC’s date and time',
          action: { do: 'run', on: 'room12', command: 'Get-Date' },
          hint: 'What day does the PC think it is?',
          why: 'It takes a second, and you can compare it with your own watch.',
        },
        {
          id: 'time-service',
          label: 'Check the service that sets the clock',
          action: {
            do: 'run',
            on: 'room12',
            command: `Get-Service ${TIME} | Format-List Name, Status, StartType`,
          },
          hint: 'A PC in a domain corrects its own clock. What does that?',
          why: 'W32Time is the Windows Time service. In a domain it gets the time from the domain controller and corrects the PC, however far out it is.',
        },
        {
          id: 'site-here',
          label: 'Open the learning site on the PC',
          action: { do: 'look', at: `room12/browser/${SITE}` },
          hint: 'She wants the learning site. What does the browser say?',
          why: 'It’s what people come to this PC for. The browser says why, if you read past the heading.',
        },
        {
          id: 'other-site',
          label: 'Open a different secure site on the PC',
          action: { do: 'look', at: 'room12/browser/any-other-site' },
          why: 'If every site has the same trouble, it’s the PC. If only one does, it’s that site.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'what',
      text: 'What are you trying to get into, and what does it say?',
      why: '“It won’t let me in” could be Windows, a site or a program. Each refuses people for reasons of its own.',
    },
    {
      id: 'others',
      text: 'Can anyone else get in on that PC?',
      why: 'If nobody can, it’s the PC. If somebody can, find out what’s different about them.',
    },
    {
      id: 'elsewhere',
      text: 'Can you get in on another PC?',
      why: 'If it works somewhere else, it isn’t your account. That saves resetting a password that was fine.',
    },
    {
      id: 'when',
      text: 'When did you last use it?',
      why: 'It tells you whether anything could have changed since, or whether you’re new to that PC.',
    },
  ],

  facts: [
    {
      id: 'nobody-here',
      note: 'Nobody can sign in on that PC',
      means: 'So it isn’t one person’s account. Look at the PC.',
    },
    {
      id: 'priya-can',
      note: 'Priya can sign in on that PC, and Dana can’t',
      means:
        'It looks like Dana’s account. But a PC remembers people who’ve signed in on it before, and can let them in without asking the domain.',
    },
    {
      id: 'same-for-priya',
      note: 'Priya gets the same warning on that PC',
      means: 'So it isn’t Dana’s account. Look at the PC.',
    },
    {
      id: 'fine-elsewhere',
      note: 'Dana has no trouble on another computer',
      means: 'So it’s probably about this PC, and not her account. Check the account to be sure.',
    },
    {
      id: 'new-here',
      note: 'Dana has never used that PC before',
      means: 'Then the PC has never seen her, and has to ask the domain about her.',
    },
    {
      id: 'windows-fine',
      note: 'Dana is signed in to Windows. It’s the learning site that won’t open',
      means:
        'So “it won’t let me in” is about the site. The PC and her account are past Windows already.',
    },
    {
      id: 'was-off',
      note: 'The power was off in that part of the building over the weekend',
      means: 'A PC that loses its power has to start from nothing. See what it lost.',
    },
    {
      id: 'was-away',
      note: 'The PC was taken away on Wednesday, and came back yesterday',
      means: 'Somebody did something to it. Find out what.',
    },

    {
      id: 'says-trust',
      note: 'Windows says that the trust between the PC and the domain failed',
      means:
        'The words are about “this workstation”, not about Dana. The domain doesn’t accept the PC’s own account.',
      highlight: 'trust relationship',
      when: [{ topic: 'windows.signed-in', on: 'room12', why: 'trust' }],
      shows: { step: 'trust', state: 'broken' },
    },
    {
      id: 'says-no-domain',
      note: 'Windows says that the domain isn’t available',
      means:
        'It couldn’t ask whether her password is right. That’s about the PC’s way to the domain. It says nothing about Dana.',
      highlight: 'your domain isn’t available',
      when: [{ topic: 'windows.signed-in', on: 'room12', why: 'no domain' }],
    },
    {
      id: 'dana-in',
      note: 'Dana can sign in to Windows on the PC',
      means: 'So it isn’t Windows that’s refusing her.',
      highlight: 'the desktop opens',
      when: [{ topic: 'windows.signed-in', on: 'room12', who: 'dana', ok: true }],
      shows: { step: 'person', state: 'working' },
    },
    {
      id: 'priya-saved',
      note: 'Priya gets in, though the PC isn’t connected to the network',
      means:
        'That’s a saved sign-in. Windows keeps the last ten people’s, and lets them in when it can’t reach the domain. Dana isn’t one of them.',
      highlight: 'not connected',
      when: [{ topic: 'windows.signed-in', on: 'room12', who: 'priya', saved: true }],
    },
    {
      id: 'priya-in',
      note: 'Priya can sign in to Windows on the PC',
      means: 'So Windows isn’t what stops her.',
      highlight: 'the desktop opens',
      when: [{ topic: 'windows.signed-in', on: 'room12', who: 'priya', ok: true, saved: false }],
    },
    {
      id: 'dana-on-9',
      note: 'Dana can sign in on the PC in Room 9',
      means: 'The same name and password work there. So look at what’s different about this PC.',
      highlight: 'the desktop opens',
      when: [{ topic: 'windows.signed-in', on: 'room9', who: 'dana', ok: true }],
      shows: { step: 'person', state: 'working' },
    },
    {
      id: 'account-on',
      note: 'Dana’s account is on, and it isn’t locked',
      means: 'Nothing is stopping her account.',
      highlight: 'False',
      when: [{ topic: 'account.read', on: 'dc01', who: 'dana', ok: true }],
      shows: { step: 'person', state: 'working' },
    },

    {
      id: 'connected',
      note: 'The PC’s network card has a connection',
      means: 'There’s a live signal on the cable. What’s at the other end is a separate question.',
      highlight: 'Up',
      when: [{ topic: 'adapter.read', on: 'room12', up: true }],
      shows: { step: 'network', state: 'working' },
    },
    {
      id: 'no-connection',
      note: 'The PC’s network card has no connection',
      means:
        'Disconnected means there’s no signal on the cable at all. It could be the cable, the socket in the wall, or what’s behind it.',
      highlight: ['Disconnected', 'disconnected'],
      when: [{ topic: 'adapter.read', on: 'room12', up: false }],
      shows: { step: 'network', state: 'broken' },
    },
    {
      id: 'in-b',
      note: 'The PC’s cable goes to wall socket 12-B, and its light is off',
      means:
        'It’s pushed in at both ends, so it looks right. The light says that nothing is there.',
      highlight: '12-B',
      when: [{ topic: 'cable.read', on: 'room12', socket: '12-B', live: false }],
      shows: { step: 'network', state: 'broken' },
    },
    {
      id: 'in-a',
      note: 'The PC’s cable goes to wall socket 12-A, and its light is on',
      means: 'So the socket is live.',
      highlight: '12-A',
      when: [{ topic: 'cable.read', on: 'room12', socket: '12-A', live: true }],
      shows: { step: 'network', state: 'working' },
    },
    {
      id: 'socket-list',
      note: 'Only wall socket 12-A is connected for the teaching PC',
      means: '12-B is a spare. There’s a socket on the wall and nothing behind it.',
      highlight: 'Not connected',
      when: [{ topic: 'document.read', id: 'socket list' }],
    },
    {
      id: 'dead-socket',
      note: 'The PC is plugged into a wall socket that leads nowhere',
      means:
        'There’s nothing wrong with the PC or the cable. It only has to move to the other socket.',
      from: ['in-b', 'socket-list'],
      shows: { step: 'network', state: 'broken' },
    },

    {
      id: 'dc-answers',
      note: 'The domain controller replies to the PC',
      means: 'So the PC is on the network and can find the domain.',
      highlight: `Reply from ${DC}`,
      when: [{ topic: 'ping', on: 'room12', ip: DC, ok: true }],
      shows: { step: 'dc', state: 'working' },
    },
    {
      id: 'dc-lost',
      note: 'The PC can’t find the domain controller',
      means: 'It can’t even look up the name. So ask first whether it can reach anything at all.',
      highlight: 'could not find host',
      when: [{ topic: 'dns.silent', on: 'room12' }],
    },
    {
      id: 'accepted',
      note: 'The domain accepts the PC',
      means: 'The PC’s own account works.',
      highlight: 'True',
      when: [{ topic: 'computer.trusted', on: 'room12', ok: true }],
      shows: { step: 'trust', state: 'working' },
    },
    {
      id: 'not-accepted',
      note: 'The PC can’t sign in to the domain as itself',
      means:
        'False has two meanings: the PC can’t reach the domain, or the domain doesn’t accept it. You need to know which.',
      highlight: 'False',
      when: [{ topic: 'computer.trusted', on: 'room12', ok: false }],
    },
    {
      id: 'refused',
      note: 'The PC reaches the domain, and the domain doesn’t accept it',
      means:
        'It got a reply to its ping, so this False isn’t about the network. Most likely the PC has an old password for itself. Until that’s right, the domain won’t answer it about anybody.',
      from: ['not-accepted', 'dc-answers'],
      shows: { step: 'trust', state: 'broken' },
    },

    {
      id: 'clock-right',
      note: 'The PC has the right date and time',
      means: 'So certificates look the way they should.',
      when: [{ topic: 'clock.read', on: 'room12', right: true }],
      shows: { step: 'time', state: 'working' },
    },
    {
      id: 'clock-wrong',
      note: 'The PC thinks it’s January 2019',
      means:
        'Every public site’s certificate in use today starts years after that, so to this PC none is valid yet. A small battery keeps a PC’s clock going while the power is off. When it’s flat, the clock starts again from an old date.',
      highlight: '2019',
      when: [{ topic: 'clock.read', on: 'room12', right: false }],
      shows: { step: 'time', state: 'broken' },
    },
    {
      id: 'browser-clock',
      note: 'The browser says that the PC’s clock is behind',
      means:
        'It has noticed that the date can’t be right, so it can’t check the site’s certificate.',
      highlight: 'Your clock is behind',
      when: [{ topic: 'site.opened', on: 'room12', site: SITE, error: 'clock' }],
      shows: { step: 'time', state: 'broken' },
    },
    {
      id: 'every-site',
      note: 'A different secure site won’t open on the PC, because of its clock',
      means: 'So it isn’t the learning site, or its certificate.',
      highlight: 'Your clock is behind',
      when: [{ topic: 'site.opened', on: 'room12', site: 'any-other-site', error: 'clock' }],
    },
    {
      id: 'site-opens',
      note: 'The learning site opens on the PC',
      means: 'The browser accepted its certificate, so the PC’s clock can’t be far out.',
      highlight: 'The page opens',
      when: [{ topic: 'site.opened', on: 'room12', site: SITE, ok: true }],
      shows: { step: 'time', state: 'working' },
    },
    {
      id: 'no-internet',
      note: 'The browser says there’s no internet',
      means: 'It isn’t one site. The PC can’t reach anything.',
      highlight: 'No internet',
      when: [{ topic: 'site.opened', on: 'room12', error: 'offline' }],
    },
    {
      id: 'time-off',
      note: 'The PC’s time service is set never to start',
      means:
        'It’s the only thing that would correct the clock by itself. Disabled means it won’t, however often the PC restarts.',
      highlight: 'Disabled',
      when: [{ topic: 'service.start', on: 'room12', name: TIME, type: 'Disabled' }],
      shows: { step: 'time', state: 'broken' },
    },
    {
      id: 'time-stopped',
      note: 'The PC’s time service isn’t running',
      means: 'Nothing is correcting the clock now. Is the service set to start with Windows?',
      highlight: ['Stopped', 'has not been started'],
      when: [{ topic: 'service.read', on: 'room12', name: TIME, status: 'Stopped' }],
    },
    {
      id: 'time-on',
      note: 'The PC’s time service is set to start with Windows',
      means:
        'So the domain corrects the clock, if the PC can reach it and the domain accepts the PC.',
      highlight: 'Automatic',
      when: [{ topic: 'service.start', on: 'room12', name: TIME, type: 'Automatic' }],
    },

    {
      id: 'restored',
      note: 'The PC was put back to how it was in June',
      means:
        'Everything on it is from June, and that includes its own password for the domain. The PC changes that every month or so.',
      highlight: 'image from June',
      when: [{ topic: 'document.read', id: 'change list', proves: 'restored' }],
    },
    {
      id: 'desks-moved',
      note: 'The desks in Room 12 were turned round, and the PC was plugged back in',
      means: 'Somebody had to choose where to plug it in. Check where.',
      highlight: 'plugged in again',
      when: [{ topic: 'document.read', id: 'change list', proves: 'moved' }],
    },
    {
      id: 'tidied',
      note: 'Services that looked unused were turned off on the PC in October',
      means: 'One of them may have been doing something nobody noticed. Find out which ones.',
      highlight: 'unused services turned off',
      when: [{ topic: 'document.read', id: 'change list', proves: 'tidied' }],
    },
  ],

  decoys: [
    { id: 'account-off', label: 'Dana’s account is locked or turned off' },
    { id: 'site-certificate', label: 'The learning site’s certificate has run out' },
    { id: 'dc-down', label: 'The domain controller is down' },
  ],

  fixes: [
    {
      id: 'repair',
      label: 'Give the PC and the domain a new password for each other',
      actions: [
        {
          do: 'run',
          on: 'room12',
          command: 'Test-ComputerSecureChannel -Repair -Credential CENTRE\\support',
        },
      ],
      risk: 'Very little. It changes the PC’s own password and nobody else’s. The account you give has to be allowed to do that.',
      undo: 'Nothing to undo. The old password didn’t work.',
    },
    {
      id: 'move-cable',
      label: 'Move the PC’s network cable to the socket that’s connected',
      actions: [{ do: 'set', thing: 'room12/cable', control: 'socket', to: '12-A' }],
      risk: 'Very little, as long as nothing else is using that socket.',
      undo: 'Move the cable back.',
    },
    {
      id: 'time-service',
      label: 'Turn the time service back on, and have it correct the clock',
      actions: [
        { do: 'run', on: 'room12', command: `Set-Service -Name ${TIME} -StartupType Automatic` },
        { do: 'run', on: 'room12', command: `Start-Service -Name ${TIME}` },
        { do: 'run', on: 'room12', command: 'w32tm /resync' },
      ],
      risk: 'The clock jumps forward by years. Close what’s open first, because programs can be confused by that.',
      undo: 'Set the service back to Disabled.',
    },
    {
      id: 'set-clock',
      label: 'Set the PC’s date and time by hand',
      actions: [{ do: 'set', thing: 'room12/clock', control: 'time', to: 'now' }],
      risk: 'It’s right from now on, for as long as something keeps it right.',
      undo: 'Nothing to undo. The old time was wrong.',
    },
    {
      id: 'new-password',
      label: 'Give Dana a new password',
      actions: [
        {
          do: 'run',
          on: 'dc01',
          command:
            'Set-ADAccountPassword -Identity dana -Reset -NewPassword (Read-Host -AsSecureString)',
        },
      ],
      risk: 'Her phone, her laptop and anything else that has the old one needs the new one.',
      undo: 'You can’t bring the old one back. She has to choose another.',
    },
    {
      id: 'administrator',
      label: 'Tell Dana the PC’s own administrator password, so she can use that',
      actions: [{ do: 'set', thing: 'room12/administrator', control: 'password for', to: 'Dana' }],
      risk: 'She’d get in, and could change anything on the PC.',
      undo: 'Change that password, on every PC that has the same one.',
      harm: 'Anyone who learns that password can do anything to a PC that students use. And nobody could tell afterwards who did it.',
    },
  ],

  healthy: {
    now: '2026-09-25T08:40',
    machines: {
      room12: {
        label: 'Teaching PC, Room 12',
        host: 'RM12-TEACH',
        ip: '10.20.12.5',
        dns: [DNS],
        socket: '12-A',
        services: { [TIME]: 'Running' },
        signedInBefore: ['priya'],
      },
      room9: {
        label: 'Teaching PC, Room 9',
        host: 'RM09-TEACH',
        ip: '10.20.9.5',
        dns: [DNS],
        services: { [TIME]: 'Running' },
        signedInBefore: ['dana', 'marcus'],
      },
      dc01: {
        label: 'Domain controller',
        host: 'DC01',
        ip: DC,
        dns: [DNS],
        accounts: {
          dana: { name: 'Dana', enabled: true, locked: false, passwords: ['2026-08-31T09:12'] },
          priya: { name: 'Priya', enabled: true, locked: false, passwords: ['2026-07-06T13:40'] },
          marcus: { name: 'Marcus', enabled: true, locked: false, passwords: ['2026-06-08T16:20'] },
        },
      },
    },
    sockets: { '12-A': true, '12-B': false },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: {
          [SITE]: { addresses: ['10.20.4.32'], ttl: 3600 },
          [DC_NAME]: { addresses: [DC], ttl: 3600 },
        },
      },
    },
    listeners: [{ ip: '10.20.4.32', port: 443, label: 'Learning site', site: SITE }],
    documents: {
      'socket list': {
        title: 'Network sockets, Room 12',
        rows: [
          ['12-A, by the window', 'Teaching PC. Connected'],
          ['12-B, by the door', 'Spare. Not connected to anything'],
        ],
      },
      'change list': { title: 'Change list', rows: [] },
    },
  },

  goal: [
    {
      label: 'Watch Dana sign in and open the learning site',
      why: 'It’s the whole of what she came to do, in the order she does it.',
      action: { do: 'look', at: `room12/start/dana/${SITE}` },
      expect: { topic: 'pc.used', on: 'room12', who: 'dana', ok: true },
    },
    {
      label: 'Turn the PC off at the wall and on again, then have Marcus sign in',
      why: 'It has to come up right by itself, for whoever teaches there tomorrow. Marcus has never used this PC, so Windows has no sign-in saved for him, and has to ask the domain.',
      action: { do: 'look', at: 'room12/restart/marcus' },
      expect: { topic: 'pc.restarted', on: 'room12', ok: true },
    },
  ],

  causes: [
    {
      id: 'lost-trust',
      round: 'guided',
      label: 'The PC and the domain no longer agree on the PC’s own password',
      breaks: 'trust',
      says: 'The teaching PC in Room 12 won’t let me in. I’ve got a class at ten.',
      thanks: 'It took my password straight away. Thanks.',
      answers: {
        what: {
          says: 'Windows. I type my password and it says ‘The trust relationship between this workstation and the primary domain failed.’',
          facts: ['says-trust'],
        },
        others: {
          says: 'No. Priya’s had a go too, and she gets the same.',
          facts: ['nobody-here'],
        },
        elsewhere: { says: 'Yes, I’m on the one in Room 9 now.', facts: ['fine-elsewhere'] },
        when: {
          says: 'Last week. Then somebody took it away to look at it, on Wednesday I think. It was back yesterday.',
          facts: ['was-away'],
        },
      },
      change: (world) => {
        const pc = need(world.machines?.room12, 'room12');
        pc.trustLost = true;
        pc.signedInBefore = [];
        const list = need(world.documents?.['change list'], 'change list');
        list.rows = [
          [
            'Thursday 24 September',
            'Room 12: teaching PC wouldn’t start. Put back from its image from June. Starts fine',
          ],
          ['Monday 21 September', 'Room 4: new whiteboard'],
        ];
        list.proves = 'restored';
      },
      path: [
        { ask: 'what' },
        { ask: 'others' },
        { check: 'adapter' },
        { mark: 'network', as: 'working' },
        { check: 'ping-dc' },
        { mark: 'dc', as: 'working' },
        { check: 'channel' },
        { mark: 'trust', as: 'broken' },
      ],
      provenBy: [['refused'], ['says-trust', 'dc-answers']],
      doubts: {
        refused: 'Can the PC reach the domain, and does the domain accept it?',
        'says-trust': 'What does Windows say, word for word?',
        'dc-answers': 'Can the PC reach the domain at all?',
      },
      notThese: {
        'cable-out': {
          says: 'The PC has a live connection, and the domain controller replies to it.',
          facts: ['connected', 'dc-answers', 'in-a'],
        },
        'clock-lost': { says: 'The PC has the right date and time.', facts: ['clock-right'] },
        'account-off': accountFine,
        'site-certificate': windowsFirst('says-trust'),
        'dc-down': domainUp,
      },
      solvedBy: [['repair']],
      writeUp: {
        cause:
          'The PC was put back to how it was in June. It had changed its own password for the domain since then, so the two no longer matched, and the domain wouldn’t let anyone sign in on that PC. Dana’s own account was fine.',
        fix: 'Gave the PC and the domain a new password for each other, and restarted the PC. Dana and Marcus have both signed in since.',
        prevent:
          'Add a step to the notes for putting a PC back from an image: test the PC’s trust with the domain, repair it if it’s False, and sign in as somebody before it goes back to the room.',
        mention: [
          'The PC’s own password no longer matched the domain’s',
          'It went wrong when the PC was put back from an old image',
          'It was nobody’s account, so nobody needed a new password',
        ],
      },
    },
    {
      id: 'cable-out',
      round: 'hints',
      label: 'The PC isn’t connected to the network',
      breaks: 'network',
      says: 'The teaching PC in Room 12 won’t let me in, and I’ve got people arriving.',
      thanks: 'I’m in. So it wasn’t me after all.',
      answers: {
        what: {
          says: 'Windows. It says it can’t sign me in, because my domain isn’t available. I don’t know what my domain is.',
          facts: ['says-no-domain'],
        },
        others: {
          says: 'Yes, Priya can. She walked over and got in first time. So is it just me?',
          facts: ['priya-can'],
        },
        elsewhere: {
          says: 'Everywhere else, yes. I was on my laptop a minute ago.',
          facts: ['fine-elsewhere'],
        },
        when: { says: 'Never. I usually teach in Room 4.', facts: ['new-here'] },
      },
      change: (world) => {
        world.now = '2026-10-20T08:50';
        need(world.machines?.room12, 'room12').socket = '12-B';
        const list = need(world.documents?.['change list'], 'change list');
        list.rows = [
          [
            'Monday 19 October, 17:00',
            'Room 12: desks turned round to face the window. PC and projector plugged in again',
          ],
          ['Thursday 15 October', 'Library: printer moved to the front desk'],
        ];
        list.proves = 'moved';
      },
      path: [
        { ask: 'what' },
        { ask: 'others' },
        { check: 'adapter' },
        { check: 'cable' },
        { mark: 'network', as: 'broken' },
        { check: 'sockets' },
      ],
      provenBy: [['no-connection'], ['in-b']],
      doubts: {
        'no-connection': 'Is the PC on the network at all?',
        'in-b': 'Is there a live connection at the end of the cable?',
      },
      notThese: {
        'lost-trust': {
          says: 'Windows says it can’t reach the domain. It would have to reach it to be refused.',
          facts: ['says-no-domain', 'dc-lost', 'no-connection'],
        },
        'clock-lost': { says: 'The PC has the right date and time.', facts: ['clock-right'] },
        'account-off': accountFine,
        'site-certificate': windowsFirst('says-no-domain'),
        'dc-down': { ...domainUp, facts: ['account-on'] },
      },
      solvedBy: [['move-cable']],
      writeUp: {
        cause:
          'After the desks were moved, the PC’s network cable went into a wall socket that isn’t connected to anything. The PC couldn’t ask the domain about Dana. It let Priya in because she’d signed in there before, and Windows remembers.',
        fix: 'Moved the cable to socket 12-A, which is live. Dana signed in and opened the learning site, and so did Marcus, who’d never used that PC.',
        prevent:
          'Put a blank cover on socket 12-B, or label it. And after moving a room, sign in with an account that has never used that PC, because one that has can hide this.',
        mention: [
          'The wall socket wasn’t connected to anything',
          'Priya got in only because Windows remembered her',
          'Test with an account that’s new to the PC',
        ],
      },
    },
    {
      id: 'clock-lost',
      round: 'solo',
      label: 'The PC’s clock is wrong, and nothing puts it right',
      breaks: 'time',
      says: 'The teaching PC in Room 12 won’t let me in. Can you have a look before my class?',
      thanks: 'That’s the page I needed. Thank you.',
      answers: {
        what: {
          says: 'The learning site. Windows let me in, but the site won’t. There’s some sort of warning.',
          facts: ['windows-fine'],
        },
        others: {
          says: 'Priya had the same warning on it this morning.',
          facts: ['same-for-priya'],
        },
        elsewhere: { says: 'Yes, the site’s fine on my laptop.', facts: ['fine-elsewhere'] },
        when: {
          says: 'On Friday, and it was fine. They had the power off down that end at the weekend.',
          facts: ['was-off'],
        },
      },
      change: (world) => {
        world.now = '2026-11-16T08:35';
        const pc = need(world.machines?.room12, 'room12');
        Object.assign(pc, {
          battery: 'flat',
          clock: '2019-01-01T00:21',
          services: { [TIME]: 'Stopped' },
          startup: { [TIME]: 'Disabled' },
          signedInBefore: ['priya', 'dana'],
        });
        const list = need(world.documents?.['change list'], 'change list');
        list.rows = [
          ['Saturday 14 November', 'East wing: power off all day for the electricians'],
          [
            'Tuesday 27 October',
            'Room 12: teaching PC was slow to start. Some unused services turned off',
          ],
        ];
        list.proves = 'tidied';
      },
      path: [
        { ask: 'what' },
        { ask: 'elsewhere' },
        { check: 'site-here' },
        { check: 'clock' },
        { check: 'time-service' },
        { mark: 'time', as: 'broken' },
      ],
      provenBy: [
        ['clock-wrong', 'time-off'],
        ['browser-clock', 'time-off'],
      ],
      doubts: {
        'clock-wrong': 'What day does the PC think it is?',
        'browser-clock': 'What does the browser say about the PC?',
        'time-off': 'A PC in a domain corrects its own clock. Why hasn’t this one?',
      },
      notThese: {
        'lost-trust': {
          says: 'The domain accepts the PC. It passed the test.',
          facts: ['accepted'],
        },
        'cable-out': {
          says: 'The PC has a live connection.',
          facts: ['connected', 'dc-answers', 'in-a'],
        },
        'account-off': {
          says: 'She’s signed in to Windows already, with that account.',
          facts: ['windows-fine', 'dana-in'],
        },
        'site-certificate': {
          says: 'The site opens on her laptop. On this PC, other sites have the same trouble.',
          facts: ['fine-elsewhere', 'every-site'],
        },
        'dc-down': domainUp,
      },
      solvedBy: [['time-service']],
      notYet: [
        {
          after: 'set-clock',
          says: 'It was right until the power went off. The PC can’t keep the time without power, and nothing corrects it when it starts.',
        },
      ],
      writeUp: {
        cause:
          'When the power was off at the weekend, the PC lost the time, most likely because the small battery that keeps its clock going is flat. The service that would have corrected it had been turned off in October. With the date in 2019, no secure site’s certificate looked valid.',
        fix: 'Turned the Windows Time service back on and had it correct the clock. Turned the PC off at the wall and on again, and the time was right. Setting the clock by hand would only have lasted until the next power cut. Asked for a new battery.',
        prevent:
          'Take the time service off the list of services that may be turned off, and check the clock of every PC in that wing after the power has been off.',
        mention: [
          'The PC lost the time when the power was off',
          'The service that corrects the clock had been turned off',
          'Setting the clock by hand wouldn’t have lasted',
        ],
      },
    },
  ],

  lab: {
    title: 'A clock that nobody puts right',
    about:
      'You put a computer’s clock years behind and see what a real browser makes of it. Then you find out why the time service won’t correct it, and what a PC in a domain does differently.',
    minutes: 20,
    tried: false,
    needs: [
      'A Windows virtual machine with a desktop and internet access. It shouldn’t belong to a domain',
      'An administrator account on it',
      'A copy of the machine from before you start, in case you’d like to go back: Hyper-V calls it a checkpoint',
    ],
    setUp: [
      {
        do: 'Stop the virtual machine’s host from correcting its clock. In Hyper-V, open the machine’s settings, then Integration Services, and clear Time synchronization. In other programs, look for a setting like it.',
      },
      {
        do: 'In the virtual machine, open Windows PowerShell as administrator. See what the time service is set to, and write it down. You’ll put it back at the end.',
        type: ['Get-Service W32Time | Format-List Name, Status, StartType'],
        expect: 'StartType is probably Manual on a computer that isn’t in a domain.',
      },
      {
        do: 'Open https://www.example.com in Microsoft Edge.',
        expect: 'The page opens, with no warning.',
      },
    ],
    breakIt: [
      {
        do: 'Turn off the time service, and put the clock back to 2019. That’s what a PC with a flat battery might do.',
        type: [
          'Stop-Service W32Time',
          'Set-Service W32Time -StartupType Disabled',
          "Set-Date '2019-01-01 00:00'",
        ],
      },
      {
        do: 'Close every Edge window. Open a new InPrivate window, so that Edge doesn’t show a saved copy, and go to the same page.',
        expect:
          'A page that says your clock is behind, instead of the usual warning about a certificate. Edge may word it differently.',
      },
    ],
    findIt: [
      {
        do: 'Compare the computer’s date with your own watch.',
        type: ['Get-Date'],
        expect: 'January 2019.',
      },
      {
        do: 'Then see why nothing has put it right.',
        type: ['Get-Service W32Time | Format-List Name, Status, StartType'],
        expect: 'Stopped, and Disabled.',
      },
    ],
    putItBack: [
      {
        do: 'Turn the time service on, and ask it to correct the clock.',
        type: [
          'Set-Service W32Time -StartupType Manual',
          'Start-Service W32Time',
          'w32tm /resync',
          'Get-Date',
        ],
        expect:
          'On Windows Server 2025 the clock is still years behind. Outside a domain, the service won’t change it by more than 15 hours. In a domain there’s no such limit. Windows 11 may have corrected it already, with times it learns from secure connections.',
      },
      {
        do: 'If it’s still wrong, set the date and time by hand, close to right. Type today’s in place of these. Then ask again.',
        type: ["Set-Date '2026-12-31 14:05'", 'w32tm /resync', 'Get-Date'],
        expect:
          'It says that the command completed successfully, and the time is right to the second. If it says that no time data was available, wait a minute and try again.',
      },
      {
        do: 'Open the page in Edge once more. Then put the time service back to the start type and status you wrote down, and turn the host’s time synchronization on again.',
        expect: 'The page opens, with no warning.',
      },
    ],
  },

  sources: [
    {
      title: 'Broken trust relationship between a domain-joined device and its domain',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/broken-trust-relationship-domain-joined-device-its-domain-secure-channel-issues',
      checks: 'The message on the sign-in screen, word for word, and an old password as the reason',
    },
    {
      title: 'Test-ComputerSecureChannel',
      url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/test-computersecurechannel',
      checks: 'What True and False mean, and what -Repair does',
    },
    {
      title: 'Interactive logon: Number of previous logons to cache',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/interactive-logon-number-of-previous-logons-to-cache-in-case-domain-controller-is-not-available',
      checks: 'Windows lets in people who signed in there before, and keeps ten of them by default',
    },
    {
      title: 'Configure the Windows Time service against a large time offset',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/configure-w32ime-against-huge-time-offset',
      checks: 'A PC in a domain accepts any correction. Others stop at 15 hours',
    },
    {
      title: 'Windows Time service tools and settings',
      url: 'https://learn.microsoft.com/en-us/windows-server/networking/windows-time-service/windows-time-service-tools-and-settings',
      checks: 'Where a PC in a domain gets its time, and w32tm /resync',
    },
    {
      title: 'Secure Time Seeding recommendations for Windows Server',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/active-directory/sts-recommendations-for-windows-server',
      checks:
        'Windows 11 also learns the time from secure connections, and Windows Server 2025 doesn’t',
    },
    {
      title: 'Active Directory has a newer password than the client device',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/active-directory-has-newer-password-value-than-client-device',
      checks: 'Putting back an old copy of a PC as a cause, and a restart after the repair',
    },
    {
      title: 'Chromium: how a browser decides that the clock is wrong',
      url: 'https://chromium.googlesource.com/chromium/src/+/main/components/ssl_errors/error_classification.cc',
      checks: 'It compares the clock with the time it was made',
    },
    {
      title: 'Chromium: the words on its warning pages',
      url: 'https://chromium.googlesource.com/chromium/src/+/main/components/security_interstitials_strings.grdp',
      checks: '“Your clock is behind”, and what the page says under it',
    },
  ],
};
