import type { Cause, RuledOut, Ticket } from '../engine/contract';
import { need } from '../engine/need';
import { centreCA } from '../world/centre';
import { practiceDomain, practiceNeeds } from './shared/practice-domain';

/**
 * SPOILERS: this file holds the answers.
 *
 * One complaint, and three different things that refuse. The screen says which one, if you read it.
 * Comparing with another person or another PC says whether it's about Dana at all.
 */

const SITE = 'lms.centre.test';
const LMS = '10.20.4.32';
const DNS = '10.20.0.10';
const DC = '10.20.0.11';
const PC = 'RM12-TEACH';
const LIVE = '12-03';
const DEAD = '12-07';

const signIn = (on: string, who: string) => ({
  do: 'look' as const,
  at: `${on}/sign in as/${who}`,
});

const dana: RuledOut = {
  says: 'She signs in on the PC beside it with the same name and password. Her account is fine.',
  facts: ['fine-elsewhere', 'dana-elsewhere', 'account-open'],
};
const password: RuledOut = {
  says: 'The same name and password let her in on the PC beside it.',
  facts: ['fine-elsewhere', 'dana-elsewhere'],
};
const clock: RuledOut = {
  says: 'The PC has the right date and time.',
  facts: ['clock-right'],
};
const elsewhere = (says: string): Cause['answers'][string] => ({ says, facts: ['fine-elsewhere'] });

export const ticket: Ticket = {
  id: 'pc-wont-let-me-in',
  number: 6,
  title: 'This classroom PC won’t let me in',
  group: 'sign-in',
  skills: ['Accounts and Active Directory', 'Windows desktops', 'Networks'],
  caller: { name: 'Dana', role: 'Instructor' },
  again:
    'The teaching PC in Room 12 won’t let me in. I’ve tried twice, and I teach in there in forty minutes.',
  chainIntro: 'For Dana to sign in on the Room 12 teaching PC, each of these has to work',

  steps: [
    {
      id: 'network',
      label: 'Reach the network',
      term: 'Cable',
      about:
        'You’re signed in on this PC with its own administrator account, which doesn’t need the domain. Classroom PCs are on a cable, and it has to go into a socket that somebody has connected at the other end.',
      checks: [
        {
          id: 'cable',
          label: 'Look at the PC’s network cable',
          action: { do: 'look', at: 'room12/network socket' },
          why: 'It’s the cheapest check there is. The light says whether anything is connected at the other end of the cable.',
        },
        {
          id: 'socket-list',
          label: 'Open the list of sockets',
          action: { do: 'look', at: 'socket list' },
          hint: 'The PC’s cable goes into a socket with a number on it. What does the list say about that one?',
          why: 'Rooms often have more sockets in the wall than are in use. The list says which ones lead somewhere.',
        },
        {
          id: 'ipconfig',
          label: 'See its network settings',
          action: { do: 'run', on: 'room12', command: 'ipconfig' },
          why: 'It shows the same thing from inside Windows: whether the PC has a connection, and the address it was given.',
        },
        {
          id: 'open-site',
          label: 'Open the learning site on it',
          action: { do: 'look', at: `room12/browser/${SITE}` },
          why: 'You’re signed in with the PC’s own administrator account, so you can use its browser. If a site opens, the network is fine.',
        },
      ],
    },
    {
      id: 'domain',
      label: 'Find the domain',
      term: 'Domain controller',
      about:
        'The PC doesn’t know Dana’s password. It asks a domain controller, the way an app asks an identity provider.',
      checks: [
        {
          id: 'find-dc',
          label: 'Ask the PC to find a domain controller',
          action: { do: 'run', on: 'room12', command: 'nltest /dsgetdc:centre.test /force' },
          why: 'It’s the PC’s own way of looking, and /force makes it look now instead of going by what it remembers. If it names one, the PC can get to the domain. It doesn’t say the two get along.',
        },
      ],
    },
    {
      id: 'trust',
      label: 'Be trusted by it',
      term: 'Computer account',
      about:
        'The PC has an account in the domain too, with a password that it changes by itself. If the two sides disagree on it, the domain won’t vouch for anyone there.',
      checks: [
        {
          id: 'trust-test',
          label: 'Test whether the domain trusts this PC',
          action: { do: 'run', on: 'room12', command: 'Test-ComputerSecureChannel' },
          why: 'It answers one question, True or False: do this PC and the domain still agree on the PC’s own password? A False counts only when the PC can find the domain. Without it, there’s nobody to ask.',
        },
        {
          id: 'pc-log',
          label: 'Read the PC’s System log',
          action: { do: 'look', at: 'room12/system log' },
          why: 'When a PC can’t work with the domain, it writes down why. NETLOGON is the part of Windows that talks to the domain.',
        },
        {
          id: 'change-list',
          label: 'Open the change list',
          action: { do: 'look', at: 'change list' },
          why: 'It says what was done to this PC and when. It’s a lead to test, not an answer.',
        },
        {
          id: 'pc-clock',
          label: 'Check the PC’s clock',
          action: { do: 'run', on: 'room12', command: 'Get-Date' },
          why: 'The domain’s sign-in uses the time. By default, a difference of more than five minutes is too much.',
        },
      ],
    },
    {
      id: 'person',
      label: 'Know who Dana is',
      term: 'User account',
      about:
        'Dana’s own account has to be switched on and not locked. It’s the same one on every PC.',
      checks: [
        {
          id: 'dana-beside',
          label: 'Have Dana sign in on the PC beside it',
          action: signIn('student', 'dana'),
          why: 'Same person, different PC. If she gets in here, her account and her password are fine, and the trouble is with the other PC.',
        },
        {
          id: 'priya-same',
          label: 'Have Priya try the teaching PC',
          action: signIn('room12', 'priya'),
          why: 'Same PC, different person. It says whether this is about Dana.',
        },
        {
          id: 'account',
          label: 'Look at Dana’s account',
          action: {
            do: 'run',
            on: 'dc01',
            command: 'Get-ADUser dana -Properties LockedOut | Format-List Name, Enabled, LockedOut',
          },
          why: 'A locked or disabled account is refused everywhere. The domain controller knows whether hers is.',
        },
      ],
    },
    {
      id: 'rules',
      label: 'Be allowed on this PC',
      term: 'Sign-in rules',
      about:
        'A PC can have its own list of who may sign in at its keyboard. The domain can set that list, by policy.',
      checks: [
        {
          id: 'who-may',
          label: 'See who may sign in on this PC',
          action: { do: 'look', at: 'room12/sign-in rules' },
          why: 'Having the right password isn’t enough. The setting Allow log on locally says who may use this PC at all.',
        },
        {
          id: 'filed',
          label: 'See where the domain files this PC',
          action: { do: 'run', on: 'dc01', command: `Get-ADComputer ${PC}` },
          why: 'The domain sorts its computers into units, written OU. Each unit can have its own policy, so where a PC is filed decides which rules it gets.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'message',
      text: 'What does the screen say, word for word?',
    },
    {
      id: 'elsewhere',
      text: 'Can you sign in on a different PC?',
    },
    {
      id: 'who',
      text: 'Has anyone else tried this one?',
    },
    {
      id: 'before',
      text: 'Have you used this PC before?',
    },
  ],

  facts: [
    {
      id: 'fine-elsewhere',
      note: 'Dana can sign in on another PC',
      means: 'So her account and her password are fine. Look at what’s different about this PC.',
      shows: { step: 'person', state: 'working' },
    },
    {
      id: 'nobody-else',
      note: 'Priya can’t sign in on this PC either',
      means: 'So it isn’t about Dana. Something about this PC stops people.',
    },
    {
      id: 'priya-told',
      note: 'Priya signed in on this PC this morning',
      means:
        'It looks as though it’s only Dana. Before you blame her account, ask what else is different between the two of them.',
    },
    {
      id: 'used-before',
      note: 'Dana has used this PC before',
      means: 'So something about it has changed since then.',
    },
    {
      id: 'never-before',
      note: 'Dana has never used this PC before',
      means:
        'Windows remembers people who have signed in on a PC, and can let them in without asking the domain. It has nothing to go on for someone new.',
    },
    {
      id: 'says-failed',
      note: 'The screen says that a relationship failed',
      means: 'Read it on the screen itself. The exact words name what failed.',
    },
    {
      id: 'says-trust',
      note: 'The screen says the trust between this PC and the domain has failed',
      means:
        'It isn’t about a person at all. The domain doesn’t accept the PC itself, so it won’t vouch for anyone on it.',
      highlight: 'trust relationship',
      when: [{ topic: 'pc.signed-in', on: 'room12', ok: false, why: 'no trust' }],
      shows: { step: 'trust', state: 'broken' },
    },
    {
      id: 'says-no-domain',
      note: 'The screen says the domain isn’t available',
      means:
        'The PC wanted to ask the domain who she is, and couldn’t. So nobody has looked at her password yet.',
      highlight: 'your domain isn’t available',
      when: [{ topic: 'pc.signed-in', on: 'room12', ok: false, why: 'no domain' }],
    },
    {
      id: 'says-not-allowed',
      note: 'The screen says this way of signing in isn’t allowed',
      means:
        'That isn’t what it says for a wrong password. Some rule keeps her out. Find out whose rule, and who’s on the list.',
      highlight: 'isn’t allowed',
      when: [{ topic: 'pc.signed-in', on: 'room12', ok: false, why: 'not allowed' }],
    },

    {
      id: 'link-up',
      note: 'The PC is connected to the network',
      means: 'The cable leads somewhere. That’s the first step, and no more than that.',
      highlight: ['is on', 'IPv4 Address'],
      when: [{ topic: 'link.read', on: 'room12', up: true }],
      shows: { step: 'network', state: 'working' },
    },
    {
      id: 'link-down',
      note: 'The PC has no network connection',
      means:
        'So it can’t ask the domain anything, whoever is signing in. Next: is it the cable, or what the cable goes into?',
      highlight: ['is off', 'Media disconnected'],
      when: [{ topic: 'link.read', on: 'room12', up: false }],
      shows: { step: 'network', state: 'broken' },
    },
    {
      id: 'site-opens',
      note: 'The learning site opens on this PC',
      means: 'So the network works, all the way to the servers.',
      highlight: 'The page opens',
      when: [{ topic: 'site.opened', on: 'room12', site: SITE, ok: true }],
      shows: { step: 'network', state: 'working' },
    },
    {
      id: 'no-internet',
      note: 'No site opens on this PC. The browser says there’s no internet',
      means: 'It isn’t the site. The PC isn’t on any network.',
      highlight: 'No internet',
      when: [{ topic: 'site.opened', on: 'room12', ok: false, error: 'offline' }],
      shows: { step: 'network', state: 'broken' },
    },
    {
      id: 'in-dead',
      note: `The PC’s cable goes into the socket marked ${DEAD}`,
      means: 'The socket is only one end. Where does the other one go?',
      highlight: DEAD,
      when: [{ topic: 'socket.read', on: 'room12', socket: DEAD }],
    },
    {
      id: 'in-live',
      note: `The PC’s cable goes into the socket marked ${LIVE}`,
      means: 'The list of sockets says where each one leads.',
      highlight: LIVE,
      when: [{ topic: 'socket.read', on: 'room12', socket: LIVE }],
    },
    {
      id: 'sockets',
      note: `In Room 12, sockets ${DEAD} and 12-08 don’t lead anywhere. The teaching PC belongs in ${LIVE}`,
      means: 'A cable can be pushed all the way in and still lead nowhere.',
      unlike: ['Every socket in Room 12 leads somewhere', 'The teaching PC belongs in 12-07'],
      highlight: 'Not connected',
      when: [{ topic: 'document.read', id: 'socket list' }],
    },
    {
      id: 'dead-socket',
      note: `Nothing is connected at the other end of ${DEAD}, the socket this PC uses`,
      means:
        'So it has no network, and can’t reach the domain. Someone it remembers can still get in, and someone new can’t.',
      from: ['in-dead', 'sockets'],
      shows: { step: 'network', state: 'broken' },
    },

    {
      id: 'dc-found',
      note: 'The PC finds the domain controller',
      means:
        'It’s on the network, and it can get to the domain. Whether the domain accepts it is the next question.',
      highlight: 'DC01.centre.test',
      when: [{ topic: 'domain.found', on: 'room12', ok: true }],
      shows: { step: 'domain', state: 'working' },
    },
    {
      id: 'dc-missing',
      note: 'The PC can’t find a domain controller',
      means:
        'It doesn’t say why. The PC may have no network, or nothing may be answering. Start with the one that’s cheapest to check.',
      highlight: 'ERROR_NO_SUCH_DOMAIN',
      when: [{ topic: 'domain.found', on: 'room12', ok: false }],
    },

    {
      id: 'trusted',
      note: 'The domain trusts this PC',
      means: 'The two agree on the PC’s own password. So whatever refuses, it isn’t that.',
      highlight: 'True',
      when: [{ topic: 'trust.tested', on: 'room12', ok: true }],
      shows: { step: 'trust', state: 'working' },
    },
    {
      id: 'untrusted',
      note: 'The PC and the domain don’t agree on the PC’s own password',
      means:
        'Every PC has an account in the domain, with a password of its own. This PC has one password for it, and the domain has another. Until that’s repaired, the domain won’t vouch for anyone who signs in here.',
      highlight: 'False',
      when: [{ topic: 'trust.tested', on: 'room12', ok: false }],
      shows: { step: 'trust', state: 'broken' },
    },
    {
      id: 'trust-unknown',
      note: 'The trust can’t be tested, because the PC can’t reach the domain',
      means:
        'So this says nothing about the trust, one way or the other. Find out first why it can’t reach the domain.',
      when: [{ topic: 'trust.untested', on: 'room12' }],
    },
    {
      id: 'log-untrusted',
      note: 'The PC logged that it couldn’t prove to the domain controller who it is',
      means:
        'The password it mentions is the PC’s own, not a person’s. While the domain doesn’t accept that, it won’t vouch for anyone who signs in here.',
      highlight: 'recognized.',
      when: [{ topic: 'domain.logged', on: 'room12', why: 'not recognized' }],
      shows: { step: 'trust', state: 'broken' },
    },
    {
      id: 'log-no-domain',
      note: 'The PC logged that it had no network connection to the domain when it started',
      means: 'So it’s been cut off since then, before anyone tried to sign in.',
      highlight: 'lack of network connectivity',
      when: [{ topic: 'domain.logged', on: 'room12', why: 'no domain' }],
    },
    {
      id: 'clock-right',
      note: 'The PC’s clock is right',
      means: 'So the time isn’t what’s in the way.',
      unlike: ['The PC’s clock is an hour out'],
      when: [{ topic: 'clock.read', on: 'room12', right: true }],
    },

    {
      id: 'dana-elsewhere',
      note: 'Dana signs in on the PC beside it',
      means: 'Her name and her password work. The trouble is with the other PC.',
      unlike: ['Dana can’t sign in on any PC'],
      highlight: 'Signed in',
      when: [{ topic: 'pc.signed-in', on: 'student', who: 'dana', ok: true }],
      shows: { step: 'person', state: 'working' },
    },
    {
      id: 'priya-refused',
      note: 'The teaching PC refuses Priya as well',
      means: 'The same message, for someone else. So it isn’t about Dana.',
      highlight: ['trust relationship', 'isn’t allowed'],
      when: [{ topic: 'pc.signed-in', on: 'room12', who: 'priya', ok: false }],
    },
    {
      id: 'priya-in',
      note: 'The teaching PC lets Priya in',
      means:
        'Priya uses this PC often. Windows can let someone in from memory, so this doesn’t prove that the PC can reach the domain.',
      highlight: 'Signed in',
      when: [{ topic: 'pc.signed-in', on: 'room12', who: 'priya', ok: true }],
    },
    {
      id: 'account-open',
      note: 'Dana’s account is on, and it isn’t locked',
      means:
        'There’s nothing to fix there. Resetting her password wouldn’t change anything on this PC.',
      unlike: ['Dana’s account is locked', 'Dana’s account is switched off'],
      highlight: 'LockedOut : False',
      when: [{ topic: 'account.read', who: 'dana', ok: true }],
      shows: { step: 'person', state: 'working' },
    },

    {
      id: 'anyone-may',
      note: 'Anyone with an account in the domain may sign in on this PC',
      means: 'Users covers everyone the domain knows. So this PC’s own rules aren’t in the way.',
      highlight: 'Administrators, Users',
      when: [{ topic: 'rules.read', on: 'room12', everyone: true }],
      shows: { step: 'rules', state: 'working' },
    },
    {
      id: 'exam-only',
      note: 'This PC lets only administrators and exam candidates sign in',
      means:
        'No instructor is on that list, so every instructor is refused. Where does the list come from? If something puts it there, it’ll be back.',
      highlight: 'Exam candidates',
      when: [{ topic: 'rules.read', on: 'room12', everyone: false }],
      shows: { step: 'rules', state: 'broken' },
    },
    {
      id: 'filed-exam',
      note: 'The domain files this PC with the exam PCs',
      means:
        'So it gets the exam PCs’ policy. Changing the list on the PC itself wouldn’t last: the domain would set it again.',
      highlight: 'OU=Exam PCs',
      when: [{ topic: 'computer.filed', computer: 'room12', unit: 'Exam PCs' }],
    },
    {
      id: 'filed-teaching',
      note: 'The domain files this PC with the teaching PCs',
      means: 'That’s where it belongs.',
      highlight: 'OU=Teaching PCs',
      when: [{ topic: 'computer.filed', computer: 'room12', unit: 'Teaching PCs' }],
    },
    {
      id: 'restored',
      note: 'This PC was put back to an image from June',
      means:
        'Everything on it went back to June, and that includes the password of the PC’s own account. The domain’s side didn’t.',
      highlight: 'restored from the image made in June',
      unlike: [
        'This PC was put back to an image from this week',
        'Nobody has done anything to this PC lately',
      ],
      when: [{ topic: 'document.read', id: 'change list', proves: 'image' }],
    },
    {
      id: 'desks-moved',
      note: 'The desks in Room 12 were moved over the weekend',
      means:
        'The PC would have been unplugged and plugged in again. Check that it went back where it was.',
      highlight: 'desks moved',
      unlike: ['The desks in Room 7 were moved', 'This PC was replaced over the weekend'],
      when: [{ topic: 'document.read', id: 'change list', proves: 'desks' }],
    },
    {
      id: 'exam-held',
      note: 'This PC was set up for an exam on Thursday',
      means: 'Something was done to keep people off it. Check whether all of it was put back.',
      highlight: 'set up for the exam',
      unlike: [
        'The exam was in Room 4, and not here',
        'Nobody has done anything to this PC lately',
      ],
      when: [{ topic: 'document.read', id: 'change list', proves: 'exam' }],
    },
  ],

  decoys: [
    { id: 'account-off', label: 'Dana’s account is locked, or switched off' },
    { id: 'wrong-password', label: 'Dana is using the wrong password' },
    { id: 'wrong-clock', label: 'The PC’s clock is wrong' },
  ],

  fixes: [
    {
      id: 'repair-trust',
      label: 'Repair the trust between this PC and the domain, and restart it',
      actions: [
        {
          do: 'run',
          on: 'room12',
          command: 'Test-ComputerSecureChannel -Repair -Credential CENTRE\\support',
        },
        { do: 'run', on: 'room12', command: 'Restart-Computer' },
      ],
      risk: 'The restart takes a few minutes, and anyone using the PC would lose unsaved work. Nobody is.',
      undo: 'Nothing to undo. It gives the PC a new password for its own account, and both sides keep it.',
    },
    {
      id: 'move-cable',
      label: `Move the PC’s network cable to socket ${LIVE}`,
      actions: [{ do: 'set', thing: 'room12/network socket', control: 'cable', to: LIVE }],
      risk: 'Nothing, as long as nothing else is plugged in there. Look first.',
      undo: 'Move it back.',
    },
    {
      id: 'refile',
      label: 'Move the PC back to Teaching PCs in the domain, and restart it',
      actions: [
        {
          do: 'run',
          on: 'dc01',
          command: `Move-ADObject -Identity "CN=${PC},OU=Exam PCs,DC=centre,DC=test" -TargetPath "OU=Teaching PCs,DC=centre,DC=test"`,
        },
        { do: 'run', on: 'room12', command: 'Restart-Computer' },
      ],
      risk: 'It gets all of the teaching PCs’ settings, not only this one. Make sure no other exam is booked on it.',
      undo: 'Move it back to Exam PCs, and restart it.',
      half: 'The domain has moved the PC. The PC hasn’t picked up its new rules yet: it does that when it restarts, or every hour and a half or so.',
    },
    {
      id: 'new-password',
      label: 'Give Dana a new password',
      actions: [
        {
          do: 'run',
          on: 'dc01',
          command:
            'Set-ADAccountPassword -Identity dana -Reset -NewPassword (Read-Host "New password" -AsSecureString)',
        },
      ],
      risk: 'Every place that has her old password stops working until she changes it there.',
      undo: 'There’s no way back to the old one. She’d have to choose another.',
    },
    {
      id: 'make-admin',
      label: 'Make Dana an administrator of this PC',
      actions: [
        {
          do: 'run',
          on: 'room12',
          command: 'Add-LocalGroupMember -Group Administrators -Member CENTRE\\dana',
        },
      ],
      risk: 'Anything she opens on it could change the whole PC, and the next person’s work with it.',
      undo: 'Take her out again with Remove-LocalGroupMember.',
      harm: 'It gives one person full control of a shared PC to get around a rule, and leaves everyone else where they were.',
    },
  ],

  healthy: {
    now: '2026-10-06T08:20',
    machines: {
      room12: {
        label: 'Room 12 teaching PC',
        host: PC,
        ip: '10.20.12.5',
        dns: [DNS],
        trustedRoots: [centreCA],
        socket: LIVE,
        remembers: ['priya', 'dana', 'marcus'],
        unit: 'Teaching PCs',
        noted: [{ at: '2026-10-06T07:41:12', id: 6005 }],
      },
      student: {
        label: 'Room 12 student PC',
        host: 'RM12-01',
        ip: '10.20.12.20',
        dns: [DNS],
        trustedRoots: [centreCA],
        remembers: [],
        unit: 'Student PCs',
      },
      dc01: {
        label: 'Domain controller',
        host: 'DC01',
        ip: DC,
        dns: [DNS],
        accounts: {
          dana: { name: 'Dana', enabled: true, locked: false },
          elena: { name: 'Elena', enabled: true, locked: false },
          marcus: { name: 'Marcus', enabled: true, locked: false },
          priya: { name: 'Priya', enabled: true, locked: false },
        },
      },
    },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: {
          'centre.test': { addresses: [DC], ttl: 600 },
          'dc01.centre.test': { addresses: [DC], ttl: 3600 },
          [SITE]: { addresses: [LMS], ttl: 3600 },
        },
      },
    },
    listeners: [
      { ip: DC, port: 53, label: 'DNS' },
      { ip: DC, port: 88, label: 'Kerberos' },
      { ip: DC, port: 389, label: 'LDAP' },
      { ip: DC, port: 445, label: 'File sharing' },
      { ip: LMS, port: 443, label: 'Learning site', site: SITE },
    ],
    sockets: { [LIVE]: { live: true }, [DEAD]: { live: false } },
    units: {
      'Teaching PCs': { signIn: ['Administrators', 'Users'] },
      'Student PCs': { signIn: ['Administrators', 'Users'] },
      'Exam PCs': { signIn: ['Administrators', 'CENTRE\\Exam candidates'] },
    },
    documents: {
      'socket list': {
        title: 'Room 12: network sockets',
        rows: [
          ['12-01 and 12-02', 'Projector and wall panel'],
          [LIVE, 'Teaching PC'],
          ['12-04 to 12-06', 'Student PCs'],
          [`${DEAD} and 12-08`, 'Not connected. Never wired up at the other end'],
        ],
      },
      'change list': { title: 'Change list', rows: [] },
    },
  },

  shift: {
    place: 'room 12',
    asks: 'who',
    chases:
      'Dana again, about that PC. The student one beside it lets me in, so I could start on that if I have to.',
    late: 'Dana again. They’re all here, so I’ve started on the student PC. I still need the other one.',
  },

  goal: [
    {
      label: 'Dana signs in on the Room 12 teaching PC',
      why: 'That’s what failed, on the PC where it failed.',
      action: signIn('room12', 'dana'),
      expect: { topic: 'pc.signed-in', on: 'room12', who: 'dana', ok: true },
    },
    {
      label: 'Priya signs in on it too',
      why: 'It’s everyone’s PC. A fix that lets in only Dana isn’t one.',
      action: signIn('room12', 'priya'),
      expect: { topic: 'pc.signed-in', on: 'room12', who: 'priya', ok: true },
    },
    {
      label: 'The learning site opens on it',
      why: 'Windows can let someone in from memory. This shows that the PC is really on the network.',
      action: { do: 'look', at: `room12/browser/${SITE}` },
      expect: { topic: 'site.opened', on: 'room12', site: SITE, ok: true },
    },
  ],

  causes: [
    {
      id: 'trust-lost',
      round: 'guided',
      label: 'The domain doesn’t recognize this PC any more',
      breaks: 'trust',
      says: 'The teaching PC in Room 12 won’t let me in. I’ve got a class at nine.',
      thanks: 'I’m in. Thank you! Just in time.',
      stuck: {
        many: 'some',
        by: 40,
        says: 'Nobody could sign in on the teaching PC, and Dana had a class in 40 minutes.',
      },
      answers: {
        message: {
          says: 'Something about a relationship that failed. I thought that was about me.',
          facts: ['says-failed'],
        },
        elsewhere: elsewhere('Yes. I’m on the student PC beside it, and that’s fine.'),
        who: { says: 'Priya did, just now. She gets the same thing.', facts: ['nobody-else'] },
        before: { says: 'Every week. It was fine last Tuesday.', facts: ['used-before'] },
      },
      change: (world) => {
        const pc = need(world.machines?.room12, 'room12');
        pc.untrusted = true;
        pc.noted = [
          { at: '2026-10-06T07:41:58', id: 3210 },
          { at: '2026-10-06T07:41:12', id: 6005 },
          { at: '2026-10-05T16:22:37', id: 3210 },
          { at: '2026-10-05T16:21:50', id: 6005 },
        ];
        const changes = need(world.documents?.['change list'], 'change list');
        changes.rows = [
          [
            'Monday 5 October, 16:00',
            `${PC}: kept freezing, so it was restored from the image made in June`,
          ],
          ['Thursday 1 October, 09:30', 'Room 9: spare HDMI cable added'],
        ];
        changes.proves = 'image';
      },
      path: [
        { mark: 'person', as: 'working' },
        { check: 'cable' },
        { mark: 'network', as: 'working' },
        { check: 'find-dc' },
        { mark: 'domain', as: 'working' },
        { check: 'change-list' },
        { check: 'trust-test' },
        { mark: 'trust', as: 'broken' },
      ],
      provenBy: [['untrusted']],
      doubts: {
        untrusted: 'What does the PC say when it tests that for itself?',
      },
      notThese: {
        'dead-socket': {
          says: 'The PC is on the network. It finds the domain controller.',
          facts: ['dc-found', 'link-up', 'site-opens'],
        },
        'exam-rules': {
          says: 'This PC’s rules let anyone in the domain sign in.',
          facts: ['anyone-may'],
        },
        'account-off': dana,
        'wrong-password': password,
        'wrong-clock': clock,
      },
      solvedBy: [['repair-trust']],
      notYet: [
        {
          after: 'new-password',
          says: 'Her new password works on the student PC, as the old one did. This one says what it said before.',
        },
      ],
      writeUp: {
        cause:
          'The PC was restored from an image made in June. That put back an old password for the PC’s own account, and the domain had a newer one. It stopped trusting the PC, so nobody could sign in there with a domain account.',
        fix: 'Repaired the trust with Test-ComputerSecureChannel -Repair, restarted the PC, and had two people sign in.',
        prevent:
          'Add a last step to the restore checklist: run Test-ComputerSecureChannel, and sign in once with a domain account before the PC goes back in the room.',
        mention: [
          'The message was about the PC, not about Dana',
          'It started when the PC was restored from an old image',
          'A step at the end of a restore that would catch it',
        ],
      },
    },
    {
      id: 'dead-socket',
      round: 'hints',
      label: 'The PC is plugged into a network socket that doesn’t lead anywhere',
      breaks: 'network',
      says: 'The teaching PC in Room 12 won’t let me in. It’s only me, I think. Is it my account?',
      thanks: 'It let me in. So it wasn’t me at all!',
      stuck: {
        many: 'some',
        by: 40,
        says: 'Dana couldn’t sign in on the teaching PC, and had a class in 40 minutes.',
      },
      answers: {
        message: {
          says: 'It’s a long one. “We can’t sign you in with this credential because your domain isn’t available.” Then it says to check I’m connected to the organization’s network.',
          facts: ['says-no-domain'],
        },
        elsewhere: elsewhere('Yes. I signed in on a student PC here, and it let me straight in.'),
        who: {
          says: 'Priya used it for the first class this morning, with her slides on a USB stick. She had no trouble signing in.',
          facts: ['priya-told'],
        },
        before: {
          says: 'No, never. I’m usually in Room 9.',
          facts: ['never-before'],
        },
      },
      change: (world) => {
        world.now = '2026-11-09T10:05';
        const pc = need(world.machines?.room12, 'room12');
        pc.socket = DEAD;
        pc.remembers = ['priya', 'marcus'];
        pc.noted = [
          { at: '2026-11-09T07:52:31', id: 1129 },
          { at: '2026-11-09T07:51:49', id: 6005 },
          { at: '2026-11-06T07:48:05', id: 6005 },
        ];
        const changes = need(world.documents?.['change list'], 'change list');
        changes.rows = [
          ['Saturday 7 November', 'Room 12: desks moved to face the other wall'],
          ['Wednesday 4 November, 15:00', 'Room 7: new whiteboard'],
        ];
        changes.proves = 'desks';
      },
      path: [{ check: 'cable' }, { check: 'socket-list' }, { mark: 'network', as: 'broken' }],
      provenBy: [['dead-socket'], ['in-dead', 'sockets']],
      doubts: {
        'dead-socket':
          'The PC has no network. Is that the cable, the PC, or what it’s plugged into?',
        'in-dead': 'Which socket is the PC plugged into?',
        sockets: 'Does that socket lead anywhere?',
      },
      notThese: {
        'trust-lost': {
          says: 'A PC that the domain doesn’t trust says so. This one says the domain isn’t available, because it can’t get there to ask.',
          facts: ['says-no-domain', 'trust-unknown', 'link-down', 'no-internet'],
        },
        'exam-rules': {
          says: 'Priya isn’t an exam candidate, and it lets her in. Its rules allow anyone in the domain.',
          facts: ['anyone-may', 'priya-told', 'priya-in'],
        },
        'account-off': dana,
        'wrong-password': password,
        'wrong-clock': clock,
      },
      solvedBy: [['move-cable']],
      notYet: [
        {
          after: 'new-password',
          says: 'The PC can’t reach the domain, so it hasn’t heard about the new password.',
        },
        {
          after: 'repair-trust',
          says: 'It couldn’t reach the domain to repair anything.',
        },
      ],
      writeUp: {
        cause:
          'When the desks in Room 12 were moved, the teaching PC was plugged into socket 12-07, which isn’t connected to anything. Without a network it can’t check a password. It let Priya in because it remembered her. It had never met Dana.',
        fix: 'Moved the cable to socket 12-03. Dana and Priya both signed in, and the learning site opened.',
        prevent:
          'Label the sockets that don’t lead anywhere, or cover them. After moving a PC, open a web page on it before you leave the room.',
        mention: [
          'The PC had no network, so it couldn’t ask the domain',
          'Priya got in because Windows remembered her',
          'It wasn’t Dana’s account',
        ],
      },
    },
    {
      id: 'exam-rules',
      round: 'solo',
      label: 'The PC still has the rules for an exam',
      breaks: 'rules',
      says: 'Hi. The teaching PC in Room 12 won’t let me in, and I’ve typed it very carefully.',
      thanks: 'That’s it, I’m in. I’ll tell Priya she can use it too.',
      stuck: {
        many: 'some',
        by: 40,
        says: 'Nobody could sign in on the teaching PC, and Dana had a class in 40 minutes.',
      },
      answers: {
        message: {
          says: '“The sign-in method you’re trying to use isn’t allowed. For more info, contact your network administrator.” So here I am.',
          facts: ['says-not-allowed'],
        },
        elsewhere: elsewhere('Yes, on the student PC next to it. First try.'),
        who: { says: 'Priya, before me. It turned her away too.', facts: ['nobody-else'] },
        before: { says: 'Lots of times. Last Monday, for one.', facts: ['used-before'] },
      },
      change: (world) => {
        world.now = '2026-12-14T09:10';
        const pc = need(world.machines?.room12, 'room12');
        pc.unit = 'Exam PCs';
        pc.rules = 'Exam PCs';
        pc.noted = [
          { at: '2026-12-14T07:44:20', id: 6005 },
          { at: '2026-12-10T08:03:06', id: 6005 },
        ];
        const changes = need(world.documents?.['change list'], 'change list');
        changes.rows = [
          ['Thursday 10 December, 08:00', `Room 12: ${PC} set up for the exam that afternoon`],
          ['Tuesday 8 December, 12:15', 'Room 4: projector filter cleaned'],
        ];
        changes.proves = 'exam';
      },
      path: [
        { check: 'trust-test' },
        { mark: 'trust', as: 'working' },
        { check: 'who-may' },
        { check: 'filed' },
        { mark: 'rules', as: 'broken' },
      ],
      provenBy: [['exam-only', 'filed-exam']],
      doubts: {
        'exam-only': 'Who does this PC let in, by its own rules?',
        'filed-exam': 'Where does the PC get those rules from?',
      },
      notThese: {
        'trust-lost': {
          says: 'The PC and the domain still agree with each other. The test says True.',
          facts: ['trusted'],
        },
        'dead-socket': {
          says: 'The PC is on the network. It finds the domain controller.',
          facts: ['dc-found', 'link-up', 'site-opens', 'trusted'],
        },
        'account-off': dana,
        'wrong-password': password,
        'wrong-clock': clock,
      },
      solvedBy: [['refile']],
      notYet: [
        {
          after: 'new-password',
          says: 'It isn’t asking about her password. She isn’t on the list of people who may use this PC.',
        },
        {
          after: 'make-admin',
          says: 'Dana could get in now, and nobody else can.',
        },
      ],
      writeUp: {
        cause:
          'For Thursday’s exam the teaching PC was filed with the exam PCs, whose policy lets only administrators and exam candidates sign in. It was never moved back, so every instructor was refused.',
        fix: 'Moved RM12-TEACH back to Teaching PCs, and restarted it so it picked up that policy. Two instructors signed in.',
        prevent:
          'Put “move the PCs back and restart them” on the exam checklist, with a name and a time. The day after an exam, list what’s still filed under Exam PCs.',
        mention: [
          'The message was about a rule, not a password',
          'The rule came from where the domain files the PC',
          'Every instructor was refused, not only Dana',
        ],
      },
    },
  ],

  lab: {
    title: 'A PC that its domain doesn’t recognize',
    about:
      'You join a PC to a small domain of your own, then break the link between them in two ways. The sign-in screen says something different each time, and only one of them stops everybody.',
    minutes: 60,
    tried: false,
    needs: practiceNeeds,
    setUp: [
      ...practiceDomain,
      {
        on: 'The server',
        do: 'Add two people. Each command asks you to choose a password.',
        type: [
          'New-ADUser -Name lee -SamAccountName lee -AccountPassword (Read-Host -AsSecureString "Password for lee") -Enabled $true',
          'New-ADUser -Name noor -SamAccountName noor -AccountPassword (Read-Host -AsSecureString "Password for noor") -Enabled $true',
        ],
      },
      {
        on: 'The PC',
        do: 'Sign in once as LAB\\lee, then sign out. Don’t sign in as noor yet. That difference matters later.',
        expect: 'The first time takes a minute or two.',
      },
      {
        on: 'The PC',
        do: 'Sign in with the PC’s own administrator account, by typing .\\ before its name. You’ll need it when nothing else works, so make sure now that it does. Then open Windows PowerShell as administrator.',
        type: ['Test-ComputerSecureChannel'],
        expect: 'True.',
      },
    ],
    breakIt: [
      {
        do: 'There are two faults here. Do the first, then its part of “Find it”, then its line in “Put it back”. Then come back for the second.',
      },
      {
        on: 'The PC',
        do: 'First: sign out, then unplug the PC. In your virtual machine program, disconnect its network adapter.',
      },
      {
        on: 'The server',
        do: 'Second, with the network connected again: open Active Directory Users and Computers, find the PC under Computers, right-click it, and choose Reset Account. Then restart the PC.',
        expect:
          'The domain’s side of the password is new, and the PC still has the old one. It’s what happens when a PC is restored from an old image, the other way around.',
      },
    ],
    findIt: [
      {
        on: 'The PC',
        do: 'After the first: try to sign in as LAB\\lee, then as LAB\\noor.',
        expect:
          'Lee gets in, because Windows remembers lee. Noor is told that the domain isn’t available.',
      },
      {
        on: 'The PC',
        do: 'After the second: try to sign in as LAB\\lee.',
        expect:
          'The message is about the trust relationship. Being remembered doesn’t help now, because the domain is there to say no. If lee gets in all the same, sign out, wait a minute and try again: just after a restart, the PC may still go by memory.',
      },
      {
        on: 'The PC',
        do: 'Still after the second: sign in with the PC’s own administrator account, and open Windows PowerShell as administrator.',
        type: [
          'Test-ComputerSecureChannel',
          "Get-WinEvent -FilterHashtable @{LogName='System'; ProviderName='NETLOGON'} -MaxEvents 3 | Format-List TimeCreated, Id, Message",
        ],
        expect: 'False, and event 3210.',
      },
    ],
    putItBack: [
      {
        on: 'The PC',
        do: 'After the first: connect the network adapter again, wait a minute, and sign in as LAB\\noor.',
        expect: 'Noor gets in.',
      },
      {
        on: 'The PC',
        do: 'After the second: repair the trust from the PC’s own administrator account. It asks for the password of LAB\\Administrator.',
        type: [
          'Test-ComputerSecureChannel -Repair -Credential LAB\\Administrator',
          'Restart-Computer',
        ],
        expect: 'True. After the restart, lee can sign in.',
      },
      {
        do: 'You can keep both machines for the lab in the other ticket about signing in, or delete them.',
      },
    ],
  },

  sources: [
    {
      title: 'Broken trust relationship between a domain-joined device and its domain',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/broken-trust-relationship-domain-joined-device-its-domain-secure-channel-issues',
      checks: 'The message on the screen, event 3210, and how to repair it',
    },
    {
      title: 'Active Directory has a newer password value than the client device',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/windows-security/active-directory-has-newer-password-value-than-client-device',
      checks: 'Restoring an old image breaks the trust, and a restart follows the repair',
    },
    {
      title: 'Test-ComputerSecureChannel',
      url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/test-computersecurechannel?view=powershell-5.1',
      checks: 'What True and False mean, and what -Repair needs',
    },
    {
      title: 'Remote Desktop can’t verify the identity of the remote computer',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/remote/remote-desktop-cannot-verify-identity-connecting-remote-machine',
      checks: 'The message when the domain isn’t available',
    },
    {
      title: 'Netlogon event 5719 or Group Policy event 1129',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/group-policy/netlogon-event-id-5719-or-group-policy-event-1129',
      checks: 'What Windows 10 and later log when they start without a network',
    },
    {
      title: 'Group Policy processing',
      url: 'https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/manage/group-policy/group-policy-processing',
      checks: 'When a PC picks up new rules from the domain',
    },
    {
      title: 'Cached domain logon information',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/user-profiles-and-logon/cached-domain-logon-information',
      checks: 'Windows remembers people who have signed in, ten of them by default',
    },
    {
      title: 'Allow log on locally',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/allow-log-on-locally',
      checks: 'The setting that says who may sign in at a PC. The page is an older one',
    },
  ],
};
