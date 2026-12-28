import type { RuledOut, Ticket, World } from '../engine/contract';
import { need } from '../engine/need';
import { lockOut } from '../world/passwords';

/**
 * SPOILERS: this file holds the answers.
 *
 * Every place that signs in as Priya has the date it was given its password. The world works out
 * from those which one locks her account, and which computer the log names. See world/passwords.ts.
 */

const READ_LOCKOUTS =
  "Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4740} -MaxEvents 2 | Format-List TimeCreated, Message";

const mistyping: RuledOut = {
  says: 'She wasn’t typing anything when it locked.',
  facts: ['not-typing'],
};
const domainHasIt: RuledOut = {
  says: 'The domain has the password she chose on Tuesday. That was her last change.',
  facts: ['domain-new'],
};
const laptopFine: RuledOut = {
  says: 'The one password saved on her laptop was updated after her last change.',
  facts: ['saved-new'],
};
const roomFine: RuledOut = {
  says: 'She signed in there after her last change, so that PC has the new password.',
  facts: ['session-new'],
};
const phoneFine: RuledOut = {
  says: 'Her phone had mail today, so the mail server has accepted its password.',
  facts: ['phone-fine', 'phone-accepted'],
};

/**
 * The week it happens. The password from before Monday is the fourth one back by Tuesday, and only
 * then does it count against her. `since` is when each place was given the password it has.
 */
function week(
  world: World,
  days: { monday: string; tuesday: string; today: string },
  since: Partial<Record<'session' | 'saved' | 'phone', string>>,
) {
  const { monday, tuesday, today } = days;
  world.now = `${today}T10:20`;
  const { priya } = need(world.machines?.dc01?.accounts, 'accounts');
  // Passwords last for 180 days here, which is why the first one ran out on the Monday.
  const first = new Date(Date.parse(`${monday}T08:20Z`) - 181 * 86_400_000);
  need(priya, 'priya').passwords = [
    first.toISOString().slice(0, 16),
    `${monday}T08:47`,
    `${tuesday}T09:05`,
    `${tuesday}T09:09`,
  ];
  const later = `${tuesday}T13:02`;
  need(world.machines?.pc03?.sessions?.[0], 'session').since = since.session ?? later;
  need(world.machines?.caller?.savedPasswords?.[0], 'saved').since = since.saved ?? later;
  need(world.phones?.priya, 'phone').since = since.phone ?? later;
  need(world.phones?.marcus, 'phone').since = '2026-06-08T16:30';
  lockOut(world, 'priya', `${tuesday}T15:38`, `${today}T08:11`, `${today}T10:08`);
}

export const ticket: Ticket = {
  id: 'account-keeps-locking',
  number: 5,
  title: 'My account keeps locking',
  group: 'sign-in',
  skills: ['Accounts and Active Directory', 'Windows desktops'],
  caller: { name: 'Priya', role: 'Instructor' },
  again: 'My account has locked again. That’s three times since yesterday.',
  apart: true,
  chainIntro: 'For her account to stay open, the right password has to be in use',

  steps: [
    {
      id: 'domain',
      label: 'In the domain',
      term: 'Active Directory',
      about:
        'Active Directory is where the domain keeps its accounts, on the domain controller. It holds the right password. It also counts the wrong ones, and locks the account when there are too many.',
      checks: [
        {
          id: 'account',
          label: 'Look at Priya’s account',
          action: {
            do: 'run',
            on: 'dc01',
            command:
              'Get-ADUser priya -Properties LockedOut, PasswordLastSet | Format-List Name, LockedOut, PasswordLastSet',
          },
          hint: 'Is it really locked? And how old is her password?',
          why: 'It shows whether the account is locked now, and when its password was last changed. You’ll compare every other place with that time.',
        },
        {
          id: 'lockouts',
          label: 'Find the last two lockouts in the domain controller’s log',
          action: { do: 'run', on: 'dc01', command: READ_LOCKOUTS },
          hint: 'The domain controller writes down each lockout. What does it say about where they came from?',
          why: 'A domain controller writes event 4740 each time it locks an account. The last line, Caller Computer Name, is the computer that passed on the wrong password. It’s the best clue there is to where to look.',
        },
        {
          id: 'policy',
          label: 'See how many wrong passwords it takes',
          action: {
            do: 'run',
            on: 'dc01',
            command:
              'Get-ADDefaultDomainPasswordPolicy | Format-List LockoutThreshold, LockoutObservationWindow',
          },
          why: 'With a very low number, a few slips would be enough to lock anyone out. It’s quick to rule out.',
        },
      ],
    },
    {
      id: 'laptop',
      label: 'On her laptop',
      term: 'Saved passwords',
      about:
        'Windows can save a password for a shared folder or a site, and use it without asking. When she changes her password, nothing changes the saved one.',
      checks: [
        {
          id: 'saved',
          label: 'List the passwords saved on her laptop',
          action: { do: 'run', on: 'caller', command: 'cmdkey /list' },
          hint: 'She signed in with the new password. Does anything on the laptop use another one?',
          why: 'cmdkey shows what’s saved and for which account, and never the password itself. It doesn’t say how old each one is.',
        },
        {
          id: 'credentials',
          label: 'Open Credential Manager on her laptop',
          action: { do: 'look', at: 'caller/credentials' },
          hint: 'There’s a saved password. How old is it?',
          why: 'It’s the same list, in Control Panel. This one says when each password was saved or last changed.',
        },
      ],
    },
    {
      id: 'others',
      label: 'On other computers',
      term: 'Open sessions',
      about:
        'If she signed in somewhere and never signed out, her programs are still running there. They go on using the password she signed in with.',
      checks: [
        {
          id: 'sessions',
          label: 'See who’s signed in on PC 3 in Room 12',
          action: { do: 'run', on: 'pc03', command: 'quser' },
          hint: 'Is she still signed in anywhere else?',
          why: 'It lists everyone signed in on that PC, even if nobody is sitting there. LOGON TIME says when they signed in, so you can compare it with her last change of password.',
        },
        {
          id: 'computer-list',
          label: 'Open the computer list',
          action: { do: 'look', at: 'computer list' },
          hint: 'What’s behind the name in the log?',
          why: 'The log gives a computer’s name and no more. The list says whose it is and what it does.',
        },
      ],
    },
    {
      id: 'phone',
      label: 'On her phone',
      term: 'Mail',
      about:
        'A phone keeps a password for the mail account and asks for new mail all day, in a pocket or not. It gives the password to the mail server, and the mail server asks the domain.',
      checks: [
        {
          id: 'phone-log',
          label: 'Read which phones the mail server let in',
          action: { do: 'look', at: 'mail01/phone log' },
          hint: 'What signs in through the mail server?',
          why: 'A mail server is a web server too, and its log has a line for each phone that asked for mail. 200 means it was let in, and 401 means it was turned away.',
        },
        {
          id: 'phone',
          label: 'Ask Priya to open Mail on her phone',
          action: { do: 'look', at: 'caller/phone' },
          hint: 'Is her phone still getting mail?',
          why: 'New mail only comes if the phone has the right password, so the newest message shows when it last did.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'changed',
      text: 'Has anything changed since last week?',
      why: 'An account that was fine for months doesn’t start locking for no reason.',
    },
    {
      id: 'doing',
      text: 'What were you doing when it locked?',
      why: 'If she was typing her password, it may be a slip. If she wasn’t, something else is trying to sign in as her.',
    },
    {
      id: 'where',
      text: 'Where have you signed in lately?',
      why: 'It gives you a list of places to check. People often forget one.',
    },
    {
      id: 'unlocked',
      text: 'How long does it last when we unlock it?',
      why: 'If it locks again by itself, unlocking doesn’t touch the cause.',
    },
  ],

  facts: [
    {
      id: 'changed-thrice',
      note: 'Priya’s password has changed three times since Monday',
      means:
        'So anything that still has the one from last week is wrong every time it tries. A single change wouldn’t do this: the domain refuses the last two passwords, but doesn’t count them.',
    },
    {
      id: 'not-typing',
      note: 'She wasn’t typing anything when it locked',
      means: 'So it isn’t a slip of the fingers. Something signs in as her by itself.',
    },
    {
      id: 'room12-friday',
      note: 'She used a PC in Room 12 on Friday, before she changed her password',
      means: 'That was with her old password. Did she sign out?',
    },
    {
      id: 'room12-tuesday',
      note: 'She used a PC in Room 12 on Tuesday afternoon',
      means: 'That was after her last change, so she used the new password there.',
    },
    {
      id: 'comes-back',
      note: 'Unlocking lasts for an hour or two, and then it locks again',
      means: 'Unlocking gives whatever is trying another ten tries. It doesn’t stop it.',
    },

    {
      id: 'locked',
      note: 'Priya’s account is locked',
      means:
        'A locked account refuses the right password too. So nothing she types will get her in.',
      highlight: 'True',
      when: [{ topic: 'account.read', on: 'dc01', who: 'priya', ok: false }],
    },
    {
      id: 'domain-new',
      note: 'The domain has the password she chose on Tuesday',
      means:
        'So this one works. It has the right password, and locking an account is what it’s for. PasswordLastSet is the time to compare every other place with: whatever was given her password before that has an old one.',
      highlight: '9:09:00 AM',
      when: ['2026-09-15T09:09', '2026-11-10T09:09', '2027-02-09T09:09'].map((at) => ({
        topic: 'password.set',
        on: 'dc01',
        who: 'priya',
        at,
      })),
      shows: { step: 'domain', state: 'working' },
    },
    {
      id: 'ten',
      note: 'It takes ten wrong passwords to lock an account',
      means:
        'The count goes back to 0 after half an hour without a wrong one, and each time the right one is used. Nobody mistypes a password ten times in a row, so it looks like something that tries by itself.',
      highlight: '10',
      when: [{ topic: 'policy.read', on: 'dc01', after: 10 }],
    },
    {
      id: 'from-pc',
      note: 'The lockouts came from RM12-PC03',
      means:
        'It’s a PC in Room 12, so look at who is signed in there. If nobody recognised the name, that would be a reason to stop and tell Sam: somebody could be trying to get in.',
      highlight: 'RM12-PC03',
      when: [{ topic: 'lockout.logged', on: 'dc01', who: 'priya', from: 'RM12-PC03' }],
    },
    {
      id: 'from-laptop',
      note: 'The lockouts came from her own laptop, LT-PRIYA',
      means:
        'She signed in there with the new password. So something else on the laptop must be using another one.',
      highlight: 'LT-PRIYA',
      when: [{ topic: 'lockout.logged', on: 'dc01', who: 'priya', from: 'LT-PRIYA' }],
    },
    {
      id: 'from-mail',
      note: 'The lockouts came from MAIL01',
      means:
        'Nobody works at that computer. The log names the last one to pass the password on, and that may not be where it started. So find out what signs in through this one.',
      highlight: 'MAIL01',
      when: [{ topic: 'lockout.logged', on: 'dc01', who: 'priya', from: 'MAIL01' }],
    },
    {
      id: 'names',
      note: 'MAIL01 is the mail server, and every phone signs in through it',
      means:
        'A name in the log can be a go-between. Priya’s laptop and the PCs in Room 12 are on the list under their own names.',
      highlight: 'Phones',
      when: [{ topic: 'document.read', id: 'computer list' }],
    },

    {
      id: 'saved-there',
      note: 'Her laptop has her password saved for the shared folders',
      means:
        'Windows uses the saved one for files01, even though she’s signed in with another. Find out how old it is.',
      highlight: 'files01',
      when: [{ topic: 'saved.listed', on: 'caller', target: 'files01', who: 'priya' }],
    },
    {
      id: 'saved-old',
      note: 'The password saved on her laptop is from before Monday',
      means:
        'So it’s an old one. Windows tries it when anything opens the shared folders, and programs do that all day.',
      highlight: 'Modified 2026-08-20',
      when: [{ topic: 'saved.read', on: 'caller', target: 'files01', has: 'old' }],
      shows: { step: 'laptop', state: 'broken' },
    },
    {
      id: 'saved-new',
      note: 'The password saved on her laptop was updated on Tuesday',
      means: 'That was after her last change. She must have typed the new one when it asked.',
      highlight: ['Modified 2026-09-15', 'Modified 2026-11-10', 'Modified 2027-02-09'],
      when: [{ topic: 'saved.read', on: 'caller', target: 'files01', has: 'new' }],
      shows: { step: 'laptop', state: 'working' },
    },

    {
      id: 'session-old',
      note: 'Priya has been signed in on PC 3 in Room 12 since Friday',
      means:
        'That’s before all three changes, so her programs there still have last week’s password. They try it when they need something from a server. “Disc” means that nobody is at the screen: the session goes on without her.',
      highlight: 'priya',
      when: [{ topic: 'session.read', on: 'pc03', who: 'priya', has: 'old' }],
      shows: { step: 'others', state: 'broken' },
    },
    {
      id: 'session-new',
      note: 'Priya signed in on PC 3 in Room 12 on Tuesday afternoon',
      means:
        'It’s an open session, but it began after her last change. So it has the new password.',
      highlight: 'priya',
      when: [{ topic: 'session.read', on: 'pc03', who: 'priya', has: 'new' }],
      shows: { step: 'others', state: 'working' },
    },

    {
      id: 'phone-refused',
      note: 'The mail server turns away an iPhone that signs in as Priya, every few minutes',
      means:
        '401 means that it wasn’t let in. It was happening before the account locked, so the lock isn’t the reason: its password is wrong.',
      highlight: '401',
      when: [{ topic: 'phone.logged', on: 'mail01', who: 'priya', has: 'old' }],
      shows: { step: 'phone', state: 'broken' },
    },
    {
      id: 'phone-accepted',
      note: 'The mail server let her phone in until her account locked',
      means: 'So the phone has the new password. Each 401 is from after the lock, and that’s why.',
      highlight: '200',
      when: [{ topic: 'phone.logged', on: 'mail01', who: 'priya', has: 'new' }],
      shows: { step: 'phone', state: 'working' },
    },
    {
      id: 'phone-in',
      note: 'The mail server lets her phone in now',
      means: 'The last line is a 200. So the phone has stopped using up her ten tries.',
      highlight: '200',
      when: [{ topic: 'phone.logged', on: 'mail01', who: 'priya', has: 'just now', locked: false }],
      shows: { step: 'phone', state: 'working' },
    },
    {
      id: 'phone-stuck',
      note: 'Her phone has had no new mail since Monday, and asks for a password',
      means:
        'Monday is when she first changed it. She closes the question and carries on, and the phone goes on trying with the one it has.',
      highlight: 'asks for her password',
      when: [{ topic: 'phone.read', who: 'priya', has: 'old' }],
      shows: { step: 'phone', state: 'broken' },
    },
    {
      id: 'phone-fine',
      note: 'Her phone had new mail today',
      means:
        'It’s more than a day since her last change, so the phone must have the new password. A phone that stays connected can go on with an old one for a while, but not for that long.',
      highlight: 'Came in today',
      when: [{ topic: 'phone.read', who: 'priya', has: 'new' }],
      shows: { step: 'phone', state: 'working' },
    },
  ],

  decoys: [
    { id: 'mistyping', label: 'Priya keeps typing her new password wrong' },
    { id: 'guessing', label: 'Somebody else is guessing her password' },
    { id: 'domain-old', label: 'The domain still has her old password' },
  ],

  fixes: [
    {
      id: 'sign-out',
      label: 'Sign Priya out of the PC in Room 12',
      actions: [{ do: 'run', on: 'pc03', command: 'logoff 2' }],
      risk: 'Anything she left open there closes, and what wasn’t saved is lost. So ask her first. She says there’s nothing she needs.',
      undo: 'You can’t bring the session back. She can sign in again.',
    },
    {
      id: 'delete-saved',
      label: 'Remove the password saved on her laptop',
      actions: [{ do: 'run', on: 'caller', command: 'cmdkey /delete:files01' }],
      risk: 'Very little. Windows uses the password she signed in with instead, and that’s the right one.',
      undo: 'Save it again in Credential Manager, with the password she has now. She shouldn’t need to.',
    },
    {
      id: 'update-phone',
      label: 'Have her type the new password on her phone',
      actions: [{ do: 'set', thing: 'phone/priya', control: 'password', to: 'the new one' }],
      risk: 'Very little. Let her type it herself, so that you never see it.',
      undo: 'Nothing to undo. It’s the password she uses everywhere else.',
    },
    {
      id: 'unlock',
      label: 'Unlock her account',
      actions: [{ do: 'run', on: 'dc01', command: 'Unlock-ADAccount -Identity priya' }],
      risk: 'Very little by itself. If you don’t know why it locked, it can lock again, and you’ve only delayed that.',
      undo: 'Nothing to undo. It locks again by itself if the wrong passwords go on.',
    },
    {
      id: 'reset',
      label: 'Give her another new password',
      actions: [
        {
          do: 'run',
          on: 'dc01',
          command:
            'Set-ADAccountPassword -Identity priya -Reset -NewPassword (Read-Host -AsSecureString)',
        },
      ],
      risk: 'Every place that has the current one is now out of date as well.',
      undo: 'You can’t bring the old one back. She has to choose another.',
    },
    {
      id: 'never-lock',
      label: 'Stop the domain from locking accounts',
      actions: [
        {
          do: 'run',
          on: 'dc01',
          command: 'Set-ADDefaultDomainPasswordPolicy -Identity centre.test -LockoutThreshold 0',
        },
      ],
      risk: 'It changes the rule for everyone in the domain, not only for her.',
      undo: 'Set it back to 10.',
      harm: 'Now anybody can go on guessing anybody’s password, as often as they like, and nothing stops them. The wrong tries haven’t stopped either.',
    },
  ],

  healthy: {
    now: '2026-09-16T10:20',
    machines: {
      caller: {
        label: 'Priya’s laptop',
        host: 'LT-PRIYA',
        ip: '10.20.8.64',
        dns: ['10.20.0.10'],
        user: 'priya',
        savedPasswords: [{ target: 'files01', who: 'priya', since: '2026-09-15T13:02' }],
      },
      pc03: {
        label: 'PC 3, Room 12',
        host: 'RM12-PC03',
        ip: '10.20.12.23',
        dns: ['10.20.0.10'],
        sessions: [{ id: 2, who: 'priya', since: '2026-09-15T13:02', idle: '19:05' }],
      },
      dc01: {
        label: 'Domain controller',
        host: 'DC01',
        ip: '10.20.0.11',
        dns: ['10.20.0.10'],
        locksAfter: 10,
        accounts: {
          priya: {
            name: 'Priya',
            enabled: true,
            locked: false,
            passwords: ['2026-09-15T09:09'],
          },
          marcus: {
            name: 'Marcus',
            enabled: true,
            locked: false,
            passwords: ['2026-06-08T16:20'],
          },
        },
      },
      mail01: {
        label: 'Mail server',
        host: 'MAIL01',
        ip: '10.20.4.70',
        dns: ['10.20.0.10'],
        services: { W3SVC: 'Running' },
      },
    },
    phones: {
      priya: { kind: 'iPhone', since: '2026-09-15T13:02' },
      marcus: { kind: 'Android', since: '2026-06-08T16:30' },
    },
    documents: {
      'computer list': {
        title: 'Computers at the centre',
        rows: [
          ['LT-PRIYA', 'Laptop. Priya'],
          ['RM12-PC01 to PC16', 'Students’ PCs, Room 12'],
          ['MAIL01', 'Mail server. Phones and Outlook sign in through it'],
          ['DC01', 'Domain controller'],
          ['FILES01', 'Shared folders'],
        ],
      },
    },
  },

  goal: [
    {
      label: 'Have Priya open the shared folders on her laptop',
      why: 'It takes an account that’s open, and a laptop that uses the right password.',
      action: { do: 'look', at: 'caller/files' },
      expect: { topic: 'files.opened', on: 'caller', ok: true },
    },
    {
      label: 'Look at her account again this afternoon',
      why: 'It lasted an hour or two the last times as well, so being open now proves nothing yet.',
      action: { do: 'look', at: 'dc01/later/priya' },
      expect: { topic: 'account.later', on: 'dc01', who: 'priya', ok: true },
    },
  ],

  causes: [
    {
      id: 'open-session',
      round: 'guided',
      label: 'She’s still signed in on another PC, with her old password',
      breaks: 'others',
      says: 'You unlocked my account an hour ago, and it’s happened again.',
      thanks: 'I’d forgotten all about that PC. It’s been fine since you signed me out of it.',
      answers: {
        changed: {
          says: 'My password. It ran out on Monday, so I chose a new one, and by Tuesday I’d forgotten it. Sam gave me another, and I had to change that one straight away.',
          facts: ['changed-thrice'],
        },
        doing: {
          says: 'Teaching, all three times. I was at the whiteboard, nowhere near a keyboard.',
          facts: ['not-typing'],
        },
        where: {
          says: 'On my laptop. And in Room 12 on Friday, to set up the practice exam.',
          facts: ['room12-friday'],
        },
        unlocked: {
          says: 'An hour, or two at the most. Then I’m out again.',
          facts: ['comes-back'],
        },
      },
      change: (world) => {
        week(
          world,
          { monday: '2026-09-14', tuesday: '2026-09-15', today: '2026-09-16' },
          { session: '2026-09-11T15:40' },
        );
        need(world.machines?.pc03?.sessions?.[0], 'session').idle = '4+18:12';
      },
      path: [
        { ask: 'changed' },
        { ask: 'doing' },
        { check: 'account' },
        { mark: 'domain', as: 'working' },
        { check: 'lockouts' },
        {
          check: 'sessions',
          because:
            'The log names a PC in Room 12, so go straight there. These are places and not a sequence, so you can test them in any order.',
        },
        { mark: 'others', as: 'broken' },
      ],
      provenBy: [['from-pc', 'session-old']],
      doubts: {
        'from-pc': 'Which computer do the lockouts come from? The domain controller wrote it down.',
        'session-old': 'Is she still signed in on that PC, and since when?',
      },
      notThese: {
        'saved-password': laptopFine,
        'old-phone': phoneFine,
        mistyping,
        guessing: {
          says: 'The wrong passwords come from her own session, which she left open on Friday.',
          facts: ['session-old'],
        },
        'domain-old': domainHasIt,
      },
      solvedBy: [['sign-out', 'unlock']],
      notYet: [
        {
          after: 'unlock',
          says: 'She’s in for now. Whatever has the old password goes on trying, and it takes ten tries to lock her out.',
        },
        {
          after: 'sign-out',
          says: 'Nothing is trying the old password any more. Her account is still locked, though.',
        },
        {
          after: 'reset',
          says: 'The PC in Room 12 still has last week’s password. A new one doesn’t change that.',
        },
      ],
      writeUp: {
        cause:
          'Priya was still signed in on PC 3 in Room 12, from Friday. She has changed her password three times since. Her programs there went on using the old one, and after ten wrong tries the domain locked her account.',
        fix: 'Signed her out of that PC, then unlocked her account. It was still open that afternoon.',
        prevent:
          'Restart the classroom PCs by themselves every evening, which signs everyone out. And give people a short list for when they change a password: other PCs, saved passwords, phone.',
        mention: [
          'She was still signed in on a PC in Room 12',
          'That PC went on using her old password',
          'Signing her out came first, and then unlocking',
        ],
      },
    },
    {
      id: 'saved-password',
      round: 'hints',
      label: 'Her laptop has an old password saved for the shared folders',
      breaks: 'laptop',
      says: 'You unlocked my account this morning, and I’m locked out again already.',
      thanks:
        'Still open, and it’s nearly time to go home! I didn’t know the laptop kept a password of its own.',
      answers: {
        changed: {
          says: 'I’ve had a bad week with passwords. The old one ran out on Monday, I forgot the new one, Sam gave me one for the day on Tuesday, and then I had to choose again.',
          facts: ['changed-thrice'],
        },
        doing: {
          says: 'Nothing! I was having coffee with Marcus. The laptop was open on my desk.',
          facts: ['not-typing'],
        },
        where: {
          says: 'My laptop, mostly. And Room 12 on Tuesday afternoon, for the practice exam.',
          facts: ['room12-tuesday'],
        },
        unlocked: { says: 'An hour or two. It’s never lasted a morning.', facts: ['comes-back'] },
      },
      change: (world) =>
        week(
          world,
          { monday: '2026-11-09', tuesday: '2026-11-10', today: '2026-11-11' },
          { saved: '2026-08-20T11:14' },
        ),
      path: [
        { ask: 'changed' },
        { ask: 'doing' },
        { check: 'lockouts' },
        { check: 'saved' },
        { check: 'credentials' },
        { mark: 'laptop', as: 'broken' },
      ],
      provenBy: [['from-laptop', 'saved-old']],
      doubts: {
        'from-laptop':
          'Which computer do the lockouts come from? The domain controller wrote it down.',
        'saved-old': 'Something on that computer has an old password. What, and how old is it?',
      },
      notThese: {
        'open-session': roomFine,
        'old-phone': phoneFine,
        mistyping,
        guessing: {
          says: 'The wrong passwords come from her own laptop, and there’s an old one saved on it.',
          facts: ['saved-old'],
        },
        'domain-old': domainHasIt,
      },
      solvedBy: [['delete-saved', 'unlock']],
      notYet: [
        {
          after: 'unlock',
          says: 'Her account is open, and the laptop still offers the old password for the shared folders.',
        },
        {
          after: 'delete-saved',
          says: 'Nothing is trying the old password any more. Her account is still locked, though.',
        },
        {
          after: 'reset',
          says: 'The password saved on the laptop is still the one from August. A new one doesn’t change that.',
        },
      ],
      writeUp: {
        cause:
          'Priya’s laptop had her password from August saved for the shared folders. She has changed it three times this week, and Windows went on trying the saved one until the domain locked her account.',
        fix: 'Removed the saved password, so Windows uses the one she signs in with. Then unlocked her account. It was still open that afternoon.',
        prevent:
          'People who are signed in to the domain don’t need a saved password for the shared folders. Turn saving them off for the centre’s laptops, and check for old ones when someone calls about a lockout.',
        mention: [
          'The password saved on her laptop was an old one',
          'Windows went on trying it by itself',
          'The saved one had to go first, and then she could be unlocked',
        ],
      },
    },
    {
      id: 'old-phone',
      round: 'solo',
      label: 'Her phone still has her old password',
      breaks: 'phone',
      says: 'It’s me again. You unlocked my account, and an hour later it’s locked.',
      thanks: 'So that’s why it kept asking. I just pressed Cancel every time.',
      answers: {
        changed: {
          says: 'Only my password. It ran out on Monday, and by Tuesday I’d forgotten the new one, so Sam gave me another to change.',
          facts: ['changed-thrice'],
        },
        doing: {
          says: 'I was in a meeting. My laptop was in my bag, shut.',
          facts: ['not-typing'],
        },
        where: {
          says: 'My laptop, and Room 12 on Tuesday afternoon. That’s everywhere, I think.',
          facts: ['room12-tuesday'],
        },
        unlocked: { says: 'An hour. Two, if I’m lucky.', facts: ['comes-back'] },
      },
      change: (world) =>
        week(
          world,
          { monday: '2027-02-08', tuesday: '2027-02-09', today: '2027-02-10' },
          { phone: '2026-08-20T11:14' },
        ),
      path: [
        { ask: 'changed' },
        { ask: 'doing' },
        { check: 'lockouts' },
        { check: 'computer-list' },
        { check: 'phone-log' },
        { check: 'phone' },
        { mark: 'phone', as: 'broken' },
      ],
      provenBy: [
        ['from-mail', 'phone-stuck'],
        ['phone-refused', 'phone-stuck'],
        ['from-mail', 'phone-refused'],
      ],
      doubts: {
        'from-mail':
          'Which computer do the lockouts come from? The domain controller wrote it down.',
        'phone-stuck':
          'Something signs in through the mail server with an old password. Whose is it?',
        'phone-refused': 'What has the mail server been turning away?',
      },
      notThese: {
        'open-session': roomFine,
        'saved-password': laptopFine,
        mistyping,
        guessing: {
          says: 'Her own phone has had the wrong password since Monday, and it tries every five minutes. That accounts for it.',
          facts: ['phone-stuck'],
        },
        'domain-old': domainHasIt,
      },
      solvedBy: [['update-phone', 'unlock']],
      notYet: [
        {
          after: 'unlock',
          says: 'Her account is open for now. Something still signs in through the mail server with an old password.',
        },
        {
          after: 'update-phone',
          says: 'Nothing is trying the old password any more. Her account is still locked, though.',
        },
        {
          after: 'reset',
          says: 'Whatever signs in through the mail server still has last week’s password. A new one doesn’t change that.',
        },
      ],
      writeUp: {
        cause:
          'Priya’s phone still had last week’s password for her mail. It tried again every few minutes, and after ten wrong tries the domain locked her account. The log named the mail server, because the phone signs in through it.',
        fix: 'Priya typed the new password on her phone, and I unlocked her account. It was still open that afternoon.',
        prevent:
          'Put the phone first on the list people get when they change a password. And write in our own notes that MAIL01 in a lockout means a phone, or something else that reads mail.',
        mention: [
          'Her phone still had an old password',
          'The log named the mail server because the phone signs in through it',
          'A note for next time about what that name can mean',
        ],
      },
    },
  ],

  lab: {
    title: 'Lock an account with a password you’ve forgotten',
    about:
      'You save a password in Windows and then change it. You watch Windows lock the account all by itself, and find out from the log where it came from. Then you unlock it once too early, on purpose.',
    minutes: 25,
    tried: false,
    needs: [
      'A Windows virtual machine that isn’t in a domain. It keeps accounts of its own, and locks them in the same way',
      'An administrator account on it',
      'A copy of the machine from before you start, in case you’d like to go back: Hyper-V calls it a checkpoint',
    ],
    setUp: [
      {
        do: 'Open Windows PowerShell as administrator. See how many wrong passwords lock an account now, and write it down. You’ll put it back at the end.',
        type: ['net accounts'],
        expect: 'A line that says Lockout threshold, with a number or Never.',
      },
      {
        do: 'Make it three, so this doesn’t take long. Then add an account to lock. It asks you for a password: choose one, and write it down.',
        type: ['net accounts /lockoutthreshold:3', 'net user learner * /add'],
        expect: 'The command completed successfully, both times.',
      },
      {
        do: 'Share a folder, so that there’s something to open over the network.',
        type: [
          'New-Item C:\\Lab -ItemType Directory',
          'New-SmbShare -Name Lab -Path C:\\Lab -ReadAccess Everyone',
        ],
        expect: 'The share is listed, with its path.',
      },
      {
        do: 'Save the password for that account, for the address 127.0.0.1. That’s this same computer, by a name that Windows treats as another one. It asks you for the password you chose.',
        type: ['cmdkey /add:127.0.0.1 /user:learner /pass', 'cmdkey /list:127.0.0.1'],
        expect:
          'The list shows 127.0.0.1 and learner. It doesn’t show the password, or how old it is.',
      },
    ],
    breakIt: [
      {
        do: 'Change the account’s password three times, to a different one each time. That’s what Priya’s week was like.',
        type: ['net user learner *', 'net user learner *', 'net user learner *'],
      },
      {
        do: 'Now open the shared folder a few times. Windows uses the password it saved, without asking you.',
        type: ['1..4 | ForEach-Object { Get-ChildItem \\\\127.0.0.1\\Lab }'],
        expect:
          'Errors in red, each time. PowerShell may say no more than that it can’t find the path. The next step shows what happened. Newer versions of Windows wait two seconds after each wrong password, so it can seem slow.',
      },
    ],
    findIt: [
      {
        do: 'Look at the account.',
        type: ['net user learner'],
        expect:
          'Account active says Locked. On a new Windows 11 it unlocks by itself after ten minutes, so don’t stop here for coffee.',
      },
      {
        do: 'Find the lockout in the log. Without a domain controller, the computer writes it in its own.',
        type: [
          "Get-WinEvent -FilterHashtable @{LogName='Security'; Id=4740} -MaxEvents 1 | Format-List TimeCreated, Message",
        ],
        expect: 'The account’s name, and this computer’s own name after Caller Computer Name.',
      },
      {
        do: 'Unlock it, and change nothing else. Then open the folder a few times more.',
        type: [
          'net user learner /active:yes',
          '1..4 | ForEach-Object { Get-ChildItem \\\\127.0.0.1\\Lab }',
          'net user learner',
        ],
        expect: 'It’s locked again.',
      },
    ],
    putItBack: [
      {
        do: 'Remove the saved password, unlock the account, and open the folder again.',
        type: [
          'cmdkey /delete:127.0.0.1',
          'net user learner /active:yes',
          '1..4 | ForEach-Object { Get-ChildItem \\\\127.0.0.1\\Lab }',
          'net user learner',
        ],
        expect:
          'No errors, because Windows now uses the account you’re signed in with. The folder is empty, so nothing is listed. Account active says Yes, and it stays that way.',
      },
      {
        do: 'Tidy up. In place of 10, type the number you wrote down. If it said Never, type 0.',
        type: [
          'Remove-SmbShare -Name Lab -Force',
          'Remove-Item C:\\Lab',
          'net user learner /delete',
          'net accounts /lockoutthreshold:10',
        ],
      },
    ],
  },

  sources: [
    {
      title: 'Event 4740: A user account was locked out',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/auditing/event-4740',
      checks:
        'What the event says, line by line, and that it names the computer the attempt came from',
    },
    {
      title: 'Maintaining and monitoring account lockout',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc773155(v=ws.10)',
      checks: 'Open sessions, saved passwords and programs that keep an old one, as common causes',
    },
    {
      title: 'How account lockout works',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2003/cc780271(v=ws.10)',
      checks: 'The last two passwords are refused, and don’t count towards a lockout',
    },
    {
      title: 'The source of my account lockouts are my domain controllers',
      url: 'https://learn.microsoft.com/en-us/archive/blogs/pie/the-source-of-my-account-lockouts-are-my-domain-controllers',
      checks: 'The name in the event can be a go-between, and not where it started',
    },
    {
      title: 'quser',
      url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/quser',
      checks: 'Who’s signed in on a computer, for how long, and which sessions are disconnected',
    },
    {
      title: 'cmdkey',
      url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/cmdkey',
      checks: 'Listing and removing the passwords that Windows has saved',
    },
    {
      title: 'Unlock-ADAccount',
      url: 'https://learn.microsoft.com/en-us/powershell/module/activedirectory/unlock-adaccount',
      checks: 'It lets the account sign in again, and leaves the password as it was',
    },
    {
      title: 'Account lockout threshold',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-10/security/threat-protection/security-policy-settings/account-lockout-threshold',
      checks: 'With 0, accounts never lock, and somebody can go on guessing',
    },
  ],
};
