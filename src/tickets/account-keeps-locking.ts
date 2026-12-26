import type { Cause, Check, RuledOut, Ticket, World } from '../engine/contract';
import { need } from '../engine/need';
import { centreCA } from '../world/centre';
import { practiceDomain, practiceNeeds } from './shared/practice-domain';

/**
 * SPOILERS: this file holds the answers.
 *
 * A locked account is what you see. The fault is something, somewhere, that keeps signing in with a
 * password she no longer has. The domain controller's log says where to look.
 *
 * Every old password here is at least three changes old. A domain controller doesn't count the last
 * two, so a story about a password changed once could be wrong. See `world/lockout.ts`.
 */

const SITE = 'lms.centre.test';
const LMS = '10.20.4.32';
const MAIL = '10.20.4.70';
const DNS = '10.20.0.10';
const DC = '10.20.0.11';

const account: Check['action'] = {
  do: 'run',
  on: 'dc01',
  command:
    'Get-ADUser priya -Properties LockedOut, PasswordLastSet | Format-List Name, Enabled, LockedOut, PasswordLastSet',
};
const unlock = { do: 'run' as const, on: 'dc01', command: 'Unlock-ADAccount priya' };

/** With the source gone and the account not unlocked yet. */
const quiet =
  'Nothing is sending the old password any more. The account is still locked from the last time.';

const typing: RuledOut = {
  says: 'It locks while she isn’t typing a password at all.',
  facts: ['not-typing'],
};
const strict: RuledOut = {
  says: 'It takes five wrong passwords in half an hour. That’s an ordinary rule, and nobody else is having trouble with it.',
  facts: ['rule-fair'],
};
const laptopClean = (named: string): RuledOut => ({
  says: 'Her laptop has no saved passwords, and it isn’t the computer in the log.',
  facts: ['laptop-clean', named],
});
const phonesFine = (named: string): RuledOut => ({
  says: 'Her phone gets in whenever her account is open. And a phone’s wrong passwords would come through the mail server, which isn’t the computer in the log.',
  facts: ['phones-fine', named],
});
const signedOut = (named: string): RuledOut => ({
  says: 'She isn’t signed in on the Room 12 PC, and it isn’t the computer in the log.',
  facts: ['room-gone', named],
});

const computers: Cause['answers'][string] = {
  says: 'My laptop, and the teaching PC in Room 12. Those are the only two.',
  facts: ['two-computers'],
};
const phone: Cause['answers'][string] = {
  says: 'Yes, on my phone. I put the new password in on it the same day.',
  facts: ['phone-told'],
};

/** Sets when her password changed, newest first, and gives her own phone the new one. */
function changed(
  world: World,
  now: string,
  passwords: string[],
  renewed: Record<string, string> = {},
) {
  world.now = now;
  const domain = need(world.machines?.dc01, 'dc01');
  const priya = need(domain.accounts?.priya, 'priya');
  priya.passwords = passwords;
  priya.locked = true;
  // Passwords last 120 days, and it's been months.
  const others = need(domain.accounts, 'accounts');
  for (const [who, at] of Object.entries(renewed)) need(others[who], who).passwords = [at];
  const latest = need(passwords[0], 'password');
  need(world.machines?.mail01, 'mail01').phones = [
    { who: 'dana', phone: 'a phone set up in May 2025', since: now },
    { who: 'marcus', phone: 'a phone set up in January 2026', since: now },
    { who: 'priya', phone: 'a phone set up in August 2026', since: latest },
  ];
  return domain;
}

export const ticket: Ticket = {
  id: 'account-keeps-locking',
  number: 5,
  title: 'My account keeps locking',
  group: 'sign-in',
  skills: ['Accounts and Active Directory', 'Windows desktops'],
  caller: { name: 'Priya', role: 'Instructor' },
  again: 'My account has locked again. That’s the third time since yesterday.',
  chainIntro:
    'For Priya’s account to stay open, all of these have to be true. They’re places to look, not a sequence, so take them in any order',
  places: true,

  steps: [
    {
      id: 'stranger',
      label: 'Nobody else is trying',
      term: 'Lockout event',
      about:
        'Each time an account locks, a domain controller writes down which computer the last wrong password came from.',
      checks: [
        {
          id: 'lockouts',
          label: 'Read the domain controller’s Security log',
          action: { do: 'look', at: 'dc01/security log' },
          hint: 'Somewhere, a wrong password keeps arriving. Which log would name the computer it comes from?',
          why: 'Event 4740 is written when an account locks. Its Caller Computer Name is the computer that passed the wrong password on, so it tells you where to look next.',
        },
      ],
    },
    {
      id: 'laptop',
      label: 'Her laptop has the right password',
      term: 'Saved passwords',
      about:
        'Windows can keep a password for a server and send it by itself. When the real one changes, the saved one doesn’t.',
      checks: [
        {
          id: 'laptop-saved',
          label: 'Open the saved passwords on her laptop',
          action: { do: 'look', at: 'caller/saved passwords' },
          why: 'Credential Manager lists the servers it has a password for, and when each was last changed. It never shows the password itself.',
        },
      ],
    },
    {
      id: 'others',
      label: 'So does every other PC',
      term: 'Open sessions',
      about:
        'If you leave a PC without signing out, you’re still signed in behind the scenes. Your programs carry on, with the password you used that day.',
      checks: [
        {
          id: 'room-sessions',
          label: 'See who’s signed in on the Room 12 PC',
          action: { do: 'run', on: 'room12', command: 'quser' },
          why: 'It lists everyone who is signed in, and since when. Disc, for disconnected, means they left without signing out.',
        },
      ],
    },
    {
      id: 'phone',
      label: 'So does her phone',
      term: 'Mail',
      about:
        'A phone checks for mail every few minutes. It signs in to the mail server, and the mail server asks the domain controller.',
      checks: [
        {
          id: 'mail-log',
          label: 'See how phones are signing in for mail',
          action: { do: 'look', at: 'mail01/mail log' },
          why: 'The domain only hears from the mail server, never from a phone. The mail server’s own log is the place that tells one phone from another. In it, 401.1 means a sign-in failed, and the number after it says why: 1326 is a wrong password, and 1909 is a locked account.',
        },
      ],
    },
    {
      id: 'rule',
      label: 'The rule is a fair one',
      term: 'Lockout policy',
      about:
        'After a few wrong passwords the domain locks an account. It slows down anyone who’s guessing.',
      checks: [
        {
          id: 'policy',
          label: 'Read the rule for locking accounts',
          action: { do: 'run', on: 'dc01', command: 'Get-ADDefaultDomainPasswordPolicy' },
          why: 'LockoutThreshold is how many wrong passwords it takes, and LockoutObservationWindow is how long they’re counted for. If one slip were enough, the rule would be the trouble.',
        },
        {
          id: 'account',
          label: 'Look at Priya’s account',
          action: account,
          why: 'It says whether the account is locked right now, and when the password was last changed. It doesn’t say who locked it.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'changed',
      text: 'Have you changed your password lately?',
      why: 'An account that starts locking has often just had a new password. Something, somewhere, didn’t hear about it.',
    },
    {
      id: 'doing',
      text: 'What are you doing when it locks?',
      why: 'If she’s typing her password, it could be a slip. If she isn’t, something is signing in for her.',
    },
    {
      id: 'computers',
      text: 'Which computers do you use?',
      why: 'Each one is a place where an old password could still be in use.',
    },
    {
      id: 'phone',
      text: 'Do you get your mail on a phone?',
      why: 'A phone keeps a password and uses it all day without asking.',
    },
  ],

  facts: [
    {
      id: 'three-this-week',
      note: 'Priya has had three new passwords this week',
      means: 'So anything she signed in to before that has a password that’s three behind.',
    },
    {
      id: 'changed-lately',
      note: 'Priya changed her password this week, because it was due',
      means: 'The new one is in her head. Now find out where an old one is still kept.',
    },
    {
      id: 'not-typing',
      note: 'It locks when she isn’t typing a password',
      means: 'So these aren’t slips. Something is signing in as her by itself.',
    },
    {
      id: 'laptop-closed',
      note: 'Yesterday it locked while her laptop was closed',
      means: 'So it wasn’t the laptop, that time at least.',
    },
    {
      id: 'after-folder',
      note: 'It locks soon after she tries to open the marking folder on files01',
      means:
        'Windows says the password is wrong there, and nobody asked her for one. So something is sending it for her.',
    },
    {
      id: 'two-computers',
      note: 'She uses her laptop, and the teaching PC in Room 12',
      means:
        'That’s two places to look. It’s what she remembers, so the log may still know better.',
    },
    {
      id: 'phone-told',
      note: 'She says her phone has the new password',
      means: 'That’s what she remembers. The mail server knows what really arrives.',
    },

    {
      id: 'named-room',
      note: 'The wrong passwords come from the Room 12 teaching PC',
      means:
        'It’s one of our own PCs, and one she uses. Something on it is still signing in as her. Find out what.',
      highlight: 'RM12-TEACH',
      when: [{ topic: 'lockout.logged', who: 'priya', from: 'RM12-TEACH' }],
    },
    {
      id: 'named-laptop',
      note: 'The wrong passwords come from her own laptop',
      means: 'She isn’t typing them, so the laptop is sending them. Find out where it keeps one.',
      highlight: 'LT-PRIYA',
      when: [{ topic: 'lockout.logged', who: 'priya', from: 'LT-PRIYA' }],
    },
    {
      id: 'named-mail',
      note: 'The wrong passwords come from the mail server',
      means:
        'Nobody signs in at the mail server itself. It passes on what others send it, so this isn’t the end of the trail. Ask the mail server who sent them.',
      highlight: 'MAIL01',
      when: [{ topic: 'lockout.logged', who: 'priya', from: 'MAIL01' }],
    },

    {
      id: 'room-open',
      note: 'Priya is still signed in on the Room 12 PC, and has been since Monday',
      means:
        'She left without signing out, and someone else took over the screen. Whatever she had open is still running, with the password she used that morning.',
      highlight: ['priya', 'Disc'],
      when: [{ topic: 'session.read', on: 'room12', who: 'priya', present: true, left: true }],
    },
    {
      id: 'room-gone',
      note: 'Priya isn’t signed in on the Room 12 PC',
      means: 'So nothing of hers is running there.',
      when: [{ topic: 'session.read', on: 'room12', who: 'priya', present: false }],
      shows: { step: 'others', state: 'working' },
    },
    {
      id: 'laptop-old',
      note: 'Her laptop has a password saved for files01, from January',
      means:
        'She has changed it three times since then. Windows sends the saved one whenever she opens a folder there.',
      highlight: '2026-01-15',
      when: [{ topic: 'passwords.dated', on: 'caller', for: 'files01', since: '2026-01-15' }],
    },
    {
      id: 'laptop-saved',
      note: 'Her laptop has a password saved for files01',
      means: 'This list doesn’t say how old it is. Credential Manager does.',
      highlight: 'files01',
      when: [{ topic: 'passwords.read', on: 'caller', any: true, for: 'files01' }],
    },
    {
      id: 'laptop-clean',
      note: 'No passwords are saved on her laptop',
      means: 'So the laptop isn’t sending an old one by itself.',
      highlight: ['Nothing saved', 'NONE'],
      when: [{ topic: 'passwords.read', on: 'caller', any: false }],
      shows: { step: 'laptop', state: 'working' },
    },
    {
      id: 'phones-fine',
      note: 'Her phone gets in for mail whenever her account is open',
      means: 'So it has the new password, as she said.',
      highlight: 'Accepted',
      when: [{ topic: 'phones.read', who: 'priya', refused: 'none' }],
      shows: { step: 'phone', state: 'working' },
    },
    {
      id: 'phone-refused',
      note: 'Two phones check her mail, and the older one is refused every time',
      means:
        'The newer one has the right password. The older one keeps trying with one that stopped working long ago.',
      highlight: 'Refused',
      when: [{ topic: 'phones.read', who: 'priya', refused: 'some' }],
      shows: { step: 'phone', state: 'broken' },
    },
    {
      id: 'phones-refused',
      note: 'Every phone with her mail on it is refused',
      means:
        'None of them has the password she has now. If it’s just been changed, she has to change it there too. A domain controller usually doesn’t count the last two passwords, so that may not lock her. Don’t rely on it.',
      highlight: 'Refused',
      when: [{ topic: 'phones.read', who: 'priya', refused: 'all' }],
      shows: { step: 'phone', state: 'broken' },
    },

    {
      id: 'source-room',
      note: 'The Room 12 PC is still using the password from before she changed it',
      means:
        'The log names that PC, and she’s still signed in there. So it isn’t a stranger. It’s a session she forgot.',
      from: ['named-room', 'room-open'],
      shows: { step: 'others', state: 'broken' },
    },
    {
      id: 'source-laptop',
      note: 'Her laptop keeps sending a password from January to files01',
      means:
        'The log names the laptop, and there’s an old password saved on it. So it isn’t a stranger, and it isn’t her typing.',
      from: ['named-laptop', 'laptop-old'],
      shows: { step: 'laptop', state: 'broken' },
    },
    {
      id: 'source-phone',
      note: 'An older phone keeps sending an old password, through the mail server',
      means:
        'The domain’s log names the mail server, and the mail server’s log names the phone. It took both to get there.',
      from: ['named-mail', 'phone-refused'],
      shows: { step: 'phone', state: 'broken' },
    },

    {
      id: 'locked',
      note: 'Her account is locked right now',
      means:
        'That’s the symptom. Unlocking it lets her in until enough wrong passwords arrive again.',
      highlight: 'LockedOut       : True',
      when: [{ topic: 'account.read', who: 'priya', ok: false }],
    },
    {
      id: 'open',
      note: 'Her account is open',
      means: 'It’s on, and it isn’t locked.',
      highlight: 'LockedOut       : False',
      when: [{ topic: 'account.read', who: 'priya', ok: true }],
    },
    {
      id: 'new-password',
      note: 'Her password was changed within the last week',
      means: 'Everything that kept the old one has been wrong since then.',
      highlight: 'PasswordLastSet',
      when: [{ topic: 'password.read', who: 'priya', recent: true }],
    },
    {
      id: 'rule-fair',
      note: 'It takes five wrong passwords in half an hour to lock an account',
      means: 'One slip doesn’t do it. Something has to send the wrong one again and again.',
      highlight: 'LockoutThreshold            : 5',
      when: [{ topic: 'lockout.rule', threshold: 5 }],
      shows: { step: 'rule', state: 'working' },
    },
  ],

  decoys: [
    { id: 'guessing', label: 'Someone is trying to guess her password' },
    { id: 'typing', label: 'She keeps typing her password wrong' },
    { id: 'strict', label: 'The rule locks accounts after too few tries' },
  ],

  fixes: [
    {
      id: 'sign-out',
      label: 'Sign her out of the Room 12 PC, then unlock her account',
      actions: [{ do: 'run', on: 'room12', command: 'logoff 2' }, unlock],
      risk: 'Anything she left unsaved there on Monday is lost. Ask her first.',
      undo: 'She can sign in there again. Unsaved work doesn’t come back.',
      half: quiet,
    },
    {
      id: 'forget-saved',
      label: 'Delete the password saved on her laptop, then unlock her account',
      actions: [{ do: 'run', on: 'caller', command: 'cmdkey /delete:files01' }, unlock],
      risk: 'Very little. Her laptop is in the domain, so it can open folders on files01 as her without a saved password.',
      undo: 'Save it again in Credential Manager, with the password she has now.',
      half: quiet,
    },
    {
      id: 'phone-off',
      label: 'Take her mail off any phone with an old password, then unlock her account',
      actions: [{ do: 'set', thing: 'mail01/phones', control: 'priya', to: 'removed' }, unlock],
      risk: 'Mail that exists only on that phone goes with it, such as a draft. Ask her first.',
      undo: 'Add her mail to the phone again, with the password she has now.',
      half: quiet,
    },
    {
      id: 'unlock-only',
      label: 'Unlock her account',
      actions: [unlock],
      risk: 'Nothing. But whatever locked it is still out there.',
      undo: 'Nothing to undo.',
    },
    {
      id: 'new-password-again',
      label: 'Give her a new password, and unlock her account',
      actions: [
        {
          do: 'run',
          on: 'dc01',
          command:
            'Set-ADAccountPassword -Identity priya -Reset -NewPassword (Read-Host "New password" -AsSecureString)',
        },
        unlock,
      ],
      risk: 'Every place that has the right password now, such as her phone, will have a wrong one.',
      undo: 'There’s no way back to the old one. She’d have to choose another.',
      half: 'She has a new password, and her account is still locked.',
    },
    {
      id: 'never-lock',
      label: 'Stop the domain from locking accounts, and unlock hers',
      actions: [
        {
          do: 'run',
          on: 'dc01',
          command: 'Set-ADDefaultDomainPasswordPolicy -Identity centre.test -LockoutThreshold 0',
        },
        unlock,
      ],
      risk: 'It changes the rule for every account in the domain, not only hers.',
      undo: 'Set the threshold back to 5.',
      half: 'No account can lock now, for anyone. Hers is still locked from before.',
      harm: 'She’d stop locking, and so would everyone. Anyone could then guess at any account for as long as they liked. The old password would still be out there, too.',
    },
  ],

  healthy: {
    now: '2026-10-16T09:40',
    machines: {
      caller: {
        label: 'Priya’s laptop',
        host: 'LT-PRIYA',
        ip: '10.20.8.64',
        dns: [DNS],
        trustedRoots: [centreCA],
        remembers: ['priya'],
        unit: 'Staff laptops',
        saved: [],
      },
      room12: {
        label: 'Room 12 teaching PC',
        host: 'RM12-TEACH',
        ip: '10.20.12.5',
        dns: [DNS],
        trustedRoots: [centreCA],
        unit: 'Teaching PCs',
        sessions: [{ id: 3, who: 'marcus', since: '2026-10-16T08:05' }],
      },
      dc01: {
        label: 'Domain controller',
        host: 'DC01',
        ip: DC,
        dns: [DNS],
        lockout: { threshold: 5, minutes: 30 },
        accounts: {
          dana: { name: 'Dana', enabled: true, locked: false, passwords: ['2026-09-03T08:15'] },
          elena: { name: 'Elena', enabled: true, locked: false, passwords: ['2026-08-24T09:02'] },
          marcus: { name: 'Marcus', enabled: true, locked: false, passwords: ['2026-09-28T13:20'] },
          priya: { name: 'Priya', enabled: true, locked: false, passwords: ['2026-10-12T16:30'] },
        },
      },
      mail01: {
        label: 'Mail server',
        host: 'MAIL01',
        ip: MAIL,
        dns: [DNS],
        unit: 'Servers',
        phones: [],
      },
    },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: {
          'centre.test': { addresses: [DC], ttl: 600 },
          'dc01.centre.test': { addresses: [DC], ttl: 3600 },
          'mail01.centre.test': { addresses: [MAIL], ttl: 3600 },
          [SITE]: { addresses: [LMS], ttl: 3600 },
        },
      },
    },
    listeners: [
      { ip: DC, port: 88, label: 'Kerberos' },
      { ip: DC, port: 389, label: 'LDAP' },
      { ip: MAIL, port: 443, label: 'Mail' },
      { ip: LMS, port: 443, label: 'Learning site', site: SITE },
    ],
    units: {
      'Staff laptops': { signIn: ['Administrators', 'Users'] },
      'Teaching PCs': { signIn: ['Administrators', 'Users'] },
      Servers: { signIn: ['Administrators'] },
    },
  },

  shift: {
    place: 'accounts',
    chases: 'It’s Priya. I’m marking on paper in the meantime, so I can manage for a bit.',
  },

  goal: [
    {
      label: 'See whether her account is still open, half an hour later',
      why: 'It was open an hour ago too. What counts is whether it stays that way.',
      action: account,
      expect: { topic: 'account.read', who: 'priya', ok: true },
    },
    {
      label: 'Priya signs in on her laptop',
      why: 'An open account is what the domain says. This is what she needs.',
      action: { do: 'look', at: 'caller/sign in as/priya' },
      expect: { topic: 'pc.signed-in', on: 'caller', who: 'priya', ok: true },
    },
  ],

  causes: [
    {
      id: 'left-signed-in',
      round: 'guided',
      label: 'She’s still signed in on another PC, from before her password changed',
      breaks: 'others',
      says: 'You unlocked my account an hour ago, and it’s happened again. That’s twice this morning.',
      thanks: 'Half an hour, and it’s still open. I’d forgotten I was ever signed in there.',
      stuck: {
        many: 'one',
        by: 0,
        says: 'Priya couldn’t sign in, and had marking to do on paper.',
      },
      answers: {
        changed: {
          says: 'Three times this week, I’m afraid. I changed it on Monday, because it was due. By Wednesday I’d forgotten it, so Sam gave me a new one, and I had to choose another right away.',
          facts: ['three-this-week'],
        },
        doing: {
          says: 'Nothing! The last time, I was reading at my desk. I hadn’t typed a password since eight thirty.',
          facts: ['not-typing'],
        },
        computers,
        phone,
      },
      change: (world) => {
        const domain = changed(world, '2026-10-16T09:40', [
          '2026-10-14T10:20:33',
          '2026-10-14T10:06:14',
          '2026-10-12T16:30:48',
          '2026-06-18T08:44',
        ]);
        need(world.machines?.room12, 'room12').sessions = [
          { id: 2, who: 'priya', since: '2026-10-12T08:52', left: '2026-10-12T10:31' },
          { id: 3, who: 'marcus', since: '2026-10-16T08:05' },
        ];
        domain.noted = [
          { at: '2026-10-16T09:31:07', id: 4740, who: 'priya', from: 'RM12-TEACH' },
          { at: '2026-10-16T08:34:52', id: 4767, who: 'priya', by: 'support' },
          { at: '2026-10-16T08:02:19', id: 4740, who: 'priya', from: 'RM12-TEACH' },
          { at: '2026-10-15T14:11:40', id: 4767, who: 'marcus', by: 'sam' },
          { at: '2026-10-15T14:03:25', id: 4740, who: 'marcus', from: 'LT-MARCUS' },
          { at: '2026-10-14T10:20:33', id: 4723, who: 'priya' },
          { at: '2026-10-14T10:06:14', id: 4724, who: 'priya', by: 'sam' },
          { at: '2026-10-12T16:30:48', id: 4723, who: 'priya' },
        ];
      },
      path: [
        { ask: 'changed' },
        { ask: 'doing' },
        { check: 'lockouts' },
        { check: 'room-sessions' },
        { mark: 'others', as: 'broken' },
      ],
      provenBy: [['source-room'], ['named-room', 'room-open']],
      doubts: {
        'source-room':
          'Which computer do the wrong passwords come from, and what on it is sending them?',
        'named-room': 'Which computer do the wrong passwords come from?',
        'room-open': 'What on that PC could still be using her old password?',
      },
      notThese: {
        'saved-old': laptopClean('named-room'),
        'old-phone': phonesFine('named-room'),
        guessing: {
          says: 'The tries come from a PC where she’s still signed in herself. If the log named a computer that nobody knew, you’d take it to Sam right away.',
          facts: ['source-room', 'named-room'],
        },
        typing,
        strict,
      },
      solvedBy: [['sign-out']],
      notYet: [
        { after: 'unlock-only', says: 'It stayed open for eleven minutes. Then it locked again.' },
        {
          after: 'new-password-again',
          says: 'It locked again. Whatever has the old password doesn’t know about this new one either.',
        },
      ],
      writeUp: {
        cause:
          'On Monday morning Priya left the Room 12 teaching PC without signing out. Her password has changed three times since. Her session there kept using the old one, and that locked her account.',
        fix: 'Signed her out of RM12-TEACH, with her agreement, then unlocked the account. It was still open half an hour later.',
        prevent:
          'Give people a short list for when they change a password: sign out of other PCs, check saved passwords, update every phone. And have the classroom PCs sign people out at the end of the day.',
        mention: [
          'The lockout event named the Room 12 PC',
          'Unlocking alone wouldn’t have lasted',
          'Classroom PCs could sign people out by themselves',
        ],
      },
    },
    {
      id: 'saved-old',
      round: 'hints',
      label: 'Her laptop has an old password saved',
      breaks: 'laptop',
      says: 'My account has locked again. You unlocked it just after one, and it lasted about an hour.',
      thanks: 'The folder just opens now, and I haven’t been locked out since. Thank you.',
      stuck: {
        many: 'one',
        by: 0,
        says: 'Priya couldn’t sign in, and had marking to do on paper.',
      },
      answers: {
        changed: {
          says: 'Yes, yesterday morning. It was due. I’ve typed the new one a dozen times, so I’m sure of it.',
          facts: ['changed-lately'],
        },
        doing: {
          says: 'Marking. The marking folder on files01 won’t open. It says my user name or password is wrong, and I haven’t typed one! Ten minutes later I’m locked out. I hadn’t needed that folder since last winter.',
          facts: ['not-typing', 'after-folder'],
        },
        computers,
        phone,
      },
      change: (world) => {
        const domain = changed(
          world,
          '2026-11-26T14:15',
          ['2026-11-25T09:15:17', '2026-07-30T08:50', '2026-04-08T09:27', '2025-12-10T08:36'],
          { elena: '2026-11-26T08:22:03' },
        );
        need(world.machines?.caller, 'caller').saved = [
          { for: 'files01', who: 'priya', since: '2026-01-15T10:04' },
        ];
        need(world.machines?.room12, 'room12').sessions = [
          { id: 1, who: 'dana', since: '2026-11-26T12:55' },
        ];
        domain.noted = [
          { at: '2026-11-26T14:06:41', id: 4740, who: 'priya', from: 'LT-PRIYA' },
          { at: '2026-11-26T13:05:10', id: 4767, who: 'priya', by: 'support' },
          { at: '2026-11-26T12:38:55', id: 4740, who: 'priya', from: 'LT-PRIYA' },
          { at: '2026-11-26T08:22:03', id: 4723, who: 'elena' },
          { at: '2026-11-25T15:20:36', id: 4767, who: 'dana', by: 'support' },
          { at: '2026-11-25T15:12:28', id: 4740, who: 'dana', from: 'RM12-TEACH' },
          { at: '2026-11-25T09:15:17', id: 4723, who: 'priya' },
        ];
      },
      path: [
        { ask: 'doing' },
        { ask: 'changed' },
        { check: 'lockouts' },
        { check: 'laptop-saved' },
        { mark: 'laptop', as: 'broken' },
      ],
      provenBy: [['source-laptop'], ['named-laptop', 'laptop-old']],
      doubts: {
        'source-laptop':
          'Which computer do the wrong passwords come from, and what on it is sending them?',
        'named-laptop': 'Which computer do the wrong passwords come from?',
        'laptop-old': 'Is a password saved on her laptop, and how old is it?',
      },
      notThese: {
        'left-signed-in': signedOut('named-laptop'),
        'old-phone': phonesFine('named-laptop'),
        guessing: {
          says: 'The tries come from her own laptop, and only when she opens a folder. If the log named a computer that nobody knew, you’d take it to Sam right away.',
          facts: ['source-laptop', 'named-laptop'],
        },
        typing,
        strict,
      },
      solvedBy: [['forget-saved']],
      notYet: [
        { after: 'unlock-only', says: 'It stayed open for eleven minutes. Then it locked again.' },
        {
          after: 'new-password-again',
          says: 'It locked again. Whatever has the old password doesn’t know about this new one either.',
        },
      ],
      writeUp: {
        cause:
          'In January Priya’s laptop saved her password for files01. She has changed it three times since. When she went back to the marking folder this week, Windows kept sending the saved one, and that locked her account.',
        fix: 'Deleted the saved password from Credential Manager, then unlocked the account. It was still open half an hour later.',
        prevent:
          'Add saved passwords to the list for changing a password. Better still, don’t save one for files01 at all: a laptop in the domain can open its folders without.',
        mention: [
          'The lockout event named her own laptop',
          'The saved password was from January',
          'The laptop doesn’t need a saved password for files01',
        ],
      },
    },
    {
      id: 'old-phone',
      round: 'solo',
      label: 'A phone is still checking her mail with an old password',
      breaks: 'phone',
      says: 'I’m locked out again. You opened it for me at ten, and I’d barely sat down.',
      thanks:
        'My old phone! It was in a drawer until Sunday. My son has it for games now. I’ll have a word with him.',
      stuck: {
        many: 'one',
        by: 0,
        says: 'Priya couldn’t sign in, and had marking to do on paper.',
      },
      answers: {
        changed: {
          says: 'On Monday, yes. It was due.',
          facts: ['changed-lately'],
        },
        doing: {
          says: 'It isn’t when I’m doing anything. Yesterday it locked while I was teaching, with the laptop closed.',
          facts: ['not-typing', 'laptop-closed'],
        },
        computers,
        phone: {
          says: 'I do. It’s the first place I put the new password, and mail comes in on it perfectly well.',
          facts: ['phone-told'],
        },
      },
      change: (world) => {
        const domain = changed(
          world,
          '2027-01-20T11:25',
          ['2027-01-18T08:40:29', '2026-09-22T09:05', '2026-06-03T08:31', '2026-02-11T10:12'],
          {
            dana: '2026-12-21T08:32',
            elena: '2026-12-07T09:10',
            marcus: '2027-01-19T08:55:02',
          },
        );
        need(world.machines?.mail01, 'mail01').phones?.push({
          who: 'priya',
          phone: 'a phone set up in March 2023',
          since: '2026-02-11T10:20',
        });
        need(world.machines?.room12, 'room12').sessions = [
          { id: 1, who: 'marcus', since: '2027-01-20T09:48' },
        ];
        domain.noted = [
          { at: '2027-01-20T11:12:26', id: 4740, who: 'priya', from: 'MAIL01' },
          { at: '2027-01-20T10:01:45', id: 4767, who: 'priya', by: 'support' },
          { at: '2027-01-20T09:26:08', id: 4740, who: 'priya', from: 'MAIL01' },
          { at: '2027-01-19T16:40:51', id: 4767, who: 'priya', by: 'sam' },
          { at: '2027-01-19T14:17:33', id: 4740, who: 'priya', from: 'MAIL01' },
          { at: '2027-01-19T08:55:02', id: 4724, who: 'marcus', by: 'sam' },
          { at: '2027-01-18T08:40:29', id: 4723, who: 'priya' },
        ];
      },
      path: [
        { ask: 'doing' },
        { ask: 'phone' },
        { check: 'lockouts' },
        { check: 'mail-log' },
        { mark: 'phone', as: 'broken' },
      ],
      provenBy: [['source-phone'], ['named-mail', 'phone-refused']],
      doubts: {
        'source-phone': 'Which computer do the wrong passwords come from, and who sent them to it?',
        'named-mail': 'Which computer does the domain hear the wrong passwords from?',
        'phone-refused': 'The mail server passes on what it’s sent. Who sends it a wrong password?',
      },
      notThese: {
        'left-signed-in': signedOut('named-mail'),
        'saved-old': laptopClean('named-mail'),
        guessing: {
          says: 'The mail server knows the phone that’s refused. It was set up for her, years ago. If it were a device nobody knew, you’d take it to Sam right away.',
          facts: ['source-phone', 'phone-refused'],
        },
        typing,
        strict,
      },
      solvedBy: [['phone-off']],
      notYet: [
        { after: 'unlock-only', says: 'It stayed open for eleven minutes. Then it locked again.' },
        {
          after: 'new-password-again',
          says: 'It locked again. And now her own phone is refused as well.',
        },
      ],
      writeUp: {
        cause:
          'Priya’s old phone was switched on again on Sunday. It still had her mail on it, with a password from last February. It checked for mail every few minutes, was refused each time, and that locked her account. The domain’s log named the mail server, because phones sign in through it.',
        fix: 'Took her mail off the old phone, then unlocked the account. It was still open half an hour later.',
        prevent:
          'When someone gets a new phone, take mail off the old one the same day. And add “every phone, old ones too” to the list for changing a password.',
        mention: [
          'The event named the mail server, not the phone',
          'She has two phones set up, and only the old one was refused',
          'Mail should come off an old phone when it’s replaced',
        ],
      },
    },
  ],

  lab: {
    title: 'Lock an account, and find out who did it',
    about:
      'You set up a small domain, save a wrong password on a PC, and watch it lock an account. Then you unlock it in the wrong order, and see it lock again.',
    minutes: 60,
    tried: false,
    needs: practiceNeeds,
    setUp: [
      ...practiceDomain,
      {
        on: 'The server',
        do: 'Add someone to lock out, and a rule that locks accounts. The first command asks you to choose a password for kim.',
        type: [
          'New-ADUser -Name kim -SamAccountName kim -AccountPassword (Read-Host -AsSecureString "Password for kim") -Enabled $true',
          'Set-ADDefaultDomainPasswordPolicy -Identity lab.test -LockoutThreshold 5 -LockoutDuration 00:30:00 -LockoutObservationWindow 00:30:00',
        ],
        expect: 'No output from either one.',
      },
      {
        on: 'The server',
        do: 'Share a folder with a file in it.',
        type: [
          'New-Item C:\\Practice -ItemType Directory',
          'Set-Content C:\\Practice\\hello.txt "You can read this"',
          'New-SmbShare -Name practice -Path C:\\Practice',
        ],
      },
      {
        on: 'The PC',
        do: 'Sign in as LAB\\Administrator, open Windows PowerShell, and open the folder.',
        type: ['dir \\\\SERVER\\practice'],
        expect: 'It lists hello.txt.',
      },
    ],
    breakIt: [
      {
        on: 'The PC',
        do: 'Save a password for the server, under kim’s name. When it asks for the password, type one that’s wrong.',
        type: ['cmdkey /add:SERVER /user:LAB\\kim /pass'],
        expect: 'Credential added successfully. Windows doesn’t check it.',
      },
      {
        on: 'The PC',
        do: 'Sign out and in again, so the folder isn’t open already. Then open it over and over, until the message changes.',
        type: ['dir \\\\SERVER\\practice'],
        expect:
          'It doesn’t open. First the user name or password is incorrect. After a few tries the account is locked out.',
      },
    ],
    findIt: [
      {
        on: 'The server',
        do: 'See who’s locked, then find out where the wrong passwords came from.',
        type: [
          'Search-ADAccount -LockedOut | Format-Table Name, LockedOut',
          "Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4740} -MaxEvents 1 | Format-List TimeCreated, Message",
        ],
        expect: 'Near the end of the message, Caller Computer Name is the PC’s name.',
      },
      {
        on: 'The PC',
        do: 'List the saved passwords. Then find the same list in Control Panel, under Credential Manager.',
        type: ['cmdkey /list'],
        expect: 'SERVER is there, for LAB\\kim. Neither place shows the password.',
      },
      {
        on: 'The server',
        do: 'Now do it in the wrong order: unlock the account, and leave the saved password where it is. Then open the folder on the PC a few more times.',
        type: ['Unlock-ADAccount kim'],
        expect: 'It locks again.',
      },
    ],
    putItBack: [
      {
        on: 'The PC',
        do: 'Delete the saved password.',
        type: ['cmdkey /delete:SERVER'],
      },
      {
        on: 'The server',
        do: 'Unlock the account again.',
        type: ['Unlock-ADAccount kim'],
      },
      {
        on: 'The PC',
        do: 'Sign out and in once more, then open the folder a few times.',
        type: ['dir \\\\SERVER\\practice'],
        expect:
          'It opens as LAB\\Administrator, and kim stays unlocked. Search-ADAccount -LockedOut on the server lists nobody.',
      },
    ],
  },

  sources: [
    {
      title: 'Event 4740: A user account was locked out',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4740',
      checks: 'Where lockouts are logged, and what Caller Computer Name means',
    },
    {
      title: 'Troubleshooting account lockout',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc773155(v=ws.10)',
      checks: 'Open sessions and saved passwords as causes',
    },
    {
      title: 'Appendix L: Events to monitor',
      url: 'https://learn.microsoft.com/en-us/windows-server/identity/ad-ds/plan/appendix-l--events-to-monitor',
      checks: 'The other events in the log: 4723, 4724 and 4767',
    },
    {
      title: 'quser',
      url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/quser',
      checks: 'Who’s signed in, and what Disc means',
    },
    {
      title: 'cmdkey',
      url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmdkey',
      checks: 'Listing and deleting saved passwords',
    },
    {
      title: 'Unlock-ADAccount',
      url: 'https://learn.microsoft.com/en-us/powershell/module/activedirectory/unlock-adaccount',
      checks: 'Unlocking an account',
    },
  ],
};
