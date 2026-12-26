import type { Ticket } from '../engine/contract';
import { need } from '../engine/need';
import { centreCA } from '../world/centre';

/**
 * SPOILERS: this file holds the answers.
 *
 * The first ticket, and the model for how much detail one needs. The world draws every command's
 * output from `healthy` and `change`, so no output text is stored here.
 */

const NAME = 'lms.centre.test';
const OLD = '10.20.4.15';
const NEW = '10.20.4.32';
const DNS = '10.20.0.10';

export const ticket: Ticket = {
  id: 'site-wont-open',
  number: 1,
  title: 'The learning site won’t open',
  group: 'reach',
  skills: ['DNS', 'Networks'],
  caller: { name: 'Dana', role: 'Instructor' },
  again: 'It’s the learning site. It won’t open for me, and I need it this morning.',
  chainIntro: 'For Dana to open the site, each of these has to work',

  steps: [
    {
      id: 'network',
      label: 'Get online',
      term: 'Network',
      about: 'The PC needs a working connection before anything else matters.',
      checks: [
        {
          id: 'other-site',
          label: 'Open a different site',
          action: { do: 'look', at: 'caller/browser/any-other-site' },
          why: 'It’s quick, and it can settle this step by itself. If other sites open, the PC is online.',
        },
        {
          id: 'browser-error',
          label: 'Read the browser’s error',
          action: { do: 'look', at: `caller/browser/${NAME}` },
          why: 'The wording tells you how far the browser got. “Took too long to respond” means it had an address to try. “Check if there is a typo” means it never got one.',
        },
      ],
    },
    {
      id: 'dns',
      label: 'Find the address',
      term: 'DNS',
      about:
        'DNS turns a site’s name into its server’s address, like service discovery with a cache.',
      checks: [
        {
          id: 'lookup',
          label: 'Look up the name',
          action: { do: 'run', on: 'caller', command: `Resolve-DnsName ${NAME}` },
          hint: 'What address does this computer get for the site?',
          why: 'This asks the way Windows apps ask: saved answers first, then the PC’s own list, then the DNS server. Browsers usually get the same answer, but they can keep answers of their own too.',
        },
        {
          id: 'ask-server',
          label: 'Ask the DNS server directly',
          action: { do: 'run', on: 'caller', command: `nslookup ${NAME} ${DNS}` },
          hint: 'Compare what this computer gets with what the DNS server itself says.',
          why: 'This skips everything the PC knows by itself. If the server gives a different answer from the one this PC got, the problem is on the PC. If they give the same one, look at the server.',
        },
        {
          id: 'lookup-other',
          label: 'Look it up on a second computer',
          action: { do: 'run', on: 'other', command: `Resolve-DnsName ${NAME}` },
          why: 'Comparing two computers is the fastest way to tell a shared problem from a local one.',
        },
        {
          id: 'server-list',
          label: 'Open the server list',
          action: { do: 'look', at: 'server list' },
          why: 'You can’t call an address wrong until you know the right one.',
        },
        {
          id: 'own-list',
          label: 'Read the PC’s own address list',
          action: {
            do: 'run',
            on: 'caller',
            command: 'Get-Content C:\\Windows\\System32\\drivers\\etc\\hosts -Tail 4',
          },
          why: 'Windows trusts this file before it asks a DNS server, and nobody remembers editing it. It opens with a page of comments, so -Tail 4 reads only the last lines.',
        },
        {
          id: 'dns-servers',
          label: 'See which DNS server the PC asks',
          action: { do: 'run', on: 'caller', command: 'ipconfig /all' },
          why: 'An internal name only exists on the internal DNS server. A PC that asks somewhere else will never find it.',
        },
      ],
    },
    {
      id: 'firewall',
      label: 'Get through',
      term: 'Firewall',
      about: 'A firewall can drop traffic to one address or port while everything else works.',
      checks: [
        {
          id: 'new-address',
          label: 'Try the new address',
          action: { do: 'run', on: 'caller', command: `Test-NetConnection ${NEW} -Port 443` },
          why: 'Using the address skips DNS. If this succeeds, the way to the new server is open.',
        },
        {
          id: 'old-address',
          label: 'Try the old address',
          action: { do: 'run', on: 'caller', command: `Test-NetConnection ${OLD} -Port 443` },
          hint: 'What happens to anyone who’s sent to the old address?',
          why: 'This tells you what happens to anyone who is still sent there.',
        },
      ],
    },
    {
      id: 'certificate',
      label: 'Trust the site',
      term: 'Certificate',
      about:
        'The browser checks the site’s certificate before it shows anything. A bad one gives a warning page, not an endless wait.',
      checks: [
        {
          id: 'site-certificate',
          label: 'Check the site’s certificate',
          action: {
            do: 'run',
            on: 'lms01',
            command:
              'Get-ChildItem Cert:\\LocalMachine\\My | Format-List DnsNameList, Issuer, NotAfter',
          },
          why: 'A certificate needs the right name, an end date in the future and an issuer the PC trusts.',
        },
      ],
    },
    {
      id: 'server',
      label: 'Get an answer',
      term: 'Web server',
      about: 'The web service has to be running on the server, or there is nothing to answer.',
      checks: [
        {
          id: 'web-service',
          label: 'Check the web service',
          action: { do: 'run', on: 'lms01', command: 'Get-Service W3SVC' },
          why: 'W3SVC is the Windows web server, IIS. If it’s stopped, no site on this server can answer.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'who',
      text: 'Is it only you, or other people too?',
      why: 'One person points to their computer or account. One room points to what that room shares. Everyone points to something they all use, such as a server.',
    },
    {
      id: 'when',
      text: 'When did it last work?',
      why: 'If it used to work, something changed since then. Knowing when tells you which changes to look at.',
    },
    {
      id: 'message',
      text: 'What does the screen say?',
      why: 'The exact words tell you how far the computer got before it gave up.',
    },
    {
      id: 'changed',
      text: 'Has anything changed on your computer?',
      why: 'People don’t always think to mention a change. Ask, then check it yourself.',
    },
  ],

  facts: [
    {
      id: 'everyone',
      note: 'Every instructor has the problem',
      means:
        'When everyone is affected, look at what they share: a server, a DNS record, a network link.',
    },
    {
      id: 'only-dana',
      note: 'Only Dana has the problem',
      means:
        'When one person is affected, look at their computer or account first. The shared parts are probably fine.',
    },
    {
      id: 'one-room',
      note: 'Only the PCs in Room 12 have the problem',
      means:
        'When one room is affected, look at what those PCs share and the rest of the building doesn’t.',
    },
    {
      id: 'since-friday',
      note: 'It last worked on Friday',
      means:
        'Something changed between Friday and this morning. What changed is a lead, not yet a cause.',
    },
    {
      id: 'was-tester',
      note: 'Marcus set something up on this laptop for testing',
      means: 'Test set-ups often leave something behind.',
    },
    {
      id: 'room-refreshed',
      note: 'Room 12’s PCs were set up again last week',
      means: 'New set-up on exactly the PCs that fail is worth following.',
    },

    {
      id: 'online',
      note: 'Other sites open normally',
      means: 'The PC is online, so the trouble is further along.',
      when: [{ topic: 'site.opened', on: 'caller', site: 'any-other-site', ok: true }],
      shows: { step: 'network', state: 'working' },
    },
    {
      id: 'timed-out',
      note: 'The browser has an address, but nothing answers there',
      means:
        'It found an address and got no reply from it. Either the address is wrong or the server isn’t answering.',
      highlight: 'took too long to respond',
      when: [{ topic: 'site.opened', on: 'caller', site: NAME, error: 'timed out' }],
    },
    {
      id: 'no-address',
      note: 'The browser can’t find an address for the site',
      means: 'It never got as far as a server. The name lookup itself is failing.',
      highlight: 'DNS_PROBE_FINISHED_NXDOMAIN',
      when: [{ topic: 'site.opened', on: 'caller', site: NAME, error: 'no address' }],
      shows: { step: 'dns', state: 'broken' },
    },

    {
      id: 'answer-old',
      note: `On this PC the name points to ${OLD}`,
      means:
        'That’s where the browser is going. Now find out whether it’s the right place. A saved answer is kept for the number of seconds under TTL.',
      highlight: OLD,
      when: [{ topic: 'dns.answer', on: 'caller', via: 'windows', name: NAME, address: OLD }],
    },
    {
      id: 'answer-new',
      note: `On this PC the name points to ${NEW}`,
      means: 'That’s the server’s current address.',
      highlight: NEW,
      when: [{ topic: 'dns.answer', on: 'caller', via: 'windows', name: NAME, address: NEW }],
      shows: { step: 'dns', state: 'working' },
    },
    {
      id: 'answer-none',
      note: 'This PC can’t find the name at all',
      means: 'Whoever this PC asks has never heard of the site.',
      highlight: 'DNS name does not exist',
      when: [{ topic: 'dns.answer', on: 'caller', via: 'windows', name: NAME, address: 'none' }],
      shows: { step: 'dns', state: 'broken' },
    },
    {
      id: 'moved',
      note: `The site moved to ${NEW} on Friday night`,
      means: 'Anything still using the old address will fail from now on.',
      highlight: NEW,
      when: [{ topic: 'document.read', id: 'server list' }],
    },
    {
      id: 'sent-to-old',
      note: 'This PC is being sent to the old server',
      means: 'The name works, but its answer is out of date. This is the broken step.',
      from: ['answer-old', 'moved'],
      shows: { step: 'dns', state: 'broken' },
    },
    {
      id: 'server-old',
      note: `The centre’s own DNS server gives out ${OLD}`,
      means: 'So the answer comes from the shared record, and everyone who asks gets the same one.',
      highlight: OLD,
      when: [{ topic: 'dns.answer', via: DNS, name: NAME, address: OLD }],
    },
    {
      id: 'server-right',
      note: `The centre’s own DNS server gives out ${NEW}`,
      means:
        'That’s the new server, so the shared record is fine. If this PC gets something else, the difference is on the PC.',
      highlight: NEW,
      when: [{ topic: 'dns.answer', via: DNS, name: NAME, address: NEW }],
    },
    {
      id: 'other-right',
      note: `A second computer gets ${NEW}`,
      means: 'Same name, different answer. So the difference is on the PC that fails.',
      highlight: NEW,
      when: [{ topic: 'dns.answer', on: 'other', via: 'windows', name: NAME, address: NEW }],
    },
    {
      id: 'other-old',
      note: `A second computer gets ${OLD} too`,
      means: 'Two computers, one wrong answer. Look at whatever they both ask.',
      highlight: OLD,
      when: [{ topic: 'dns.answer', on: 'other', via: 'windows', name: NAME, address: OLD }],
    },
    {
      id: 'other-none',
      note: 'A second computer can’t find the name either',
      means: 'Two computers, one fault. Look at what they share.',
      highlight: 'DNS name does not exist',
      when: [{ topic: 'dns.answer', on: 'other', via: 'windows', name: NAME, address: 'none' }],
      shows: { step: 'dns', state: 'broken' },
    },
    {
      id: 'own-entry',
      note: `This laptop has its own entry for the site: ${OLD}`,
      means:
        'The line is in the hosts file, which is a PC’s own address list. Windows uses it and never asks the DNS server.',
      highlight: OLD,
      when: [{ topic: 'hosts.read', on: 'caller', entries: 1 }],
      shows: { step: 'dns', state: 'broken' },
    },
    {
      id: 'saved-old',
      note: `This PC has ${OLD} saved for the site`,
      means: 'Windows uses a saved answer until it expires, without asking anyone.',
      highlight: OLD,
      when: [{ topic: 'dns.saved', on: 'caller', name: NAME, address: OLD }],
    },
    {
      id: 'no-own-entry',
      note: 'The PC has no entry of its own for the site',
      means: 'So its answer comes from a saved answer or from a DNS server.',
      when: [{ topic: 'hosts.read', on: 'caller', entries: 0 }],
    },
    {
      id: 'asks-outside',
      note: 'This PC asks 8.8.8.8, a public DNS server',
      means:
        'Public servers know the internet. They don’t know names that exist only inside the centre.',
      highlight: '8.8.8.8',
      when: [{ topic: 'dns.servers', on: 'caller', first: '8.8.8.8' }],
      shows: { step: 'dns', state: 'broken' },
    },
    {
      id: 'asks-inside',
      note: 'This PC asks the centre’s own DNS server',
      means: 'It’s asking the right place, so look at the answer it gets.',
      highlight: DNS,
      when: [{ topic: 'dns.servers', on: 'caller', first: DNS }],
    },

    {
      id: 'new-open',
      note: 'The new server answers on port 443',
      means: 'The way to the new server is open, so the firewall isn’t the problem.',
      highlight: 'True',
      when: [{ topic: 'tcp.test', ip: NEW, port: 443, ok: true }],
      shows: { step: 'firewall', state: 'working' },
    },
    {
      id: 'old-silent',
      note: 'Nothing answers at the old address',
      means:
        'It could be switched off or blocked. Either way, anyone sent there will wait and then fail.',
      highlight: 'False',
      when: [{ topic: 'tcp.test', ip: OLD, port: 443, ok: false }],
    },
    {
      id: 'cert-good',
      note: 'The site’s certificate is in date and covers the right name',
      means: 'Nothing here would make a browser refuse the site.',
      highlight: '2026-11-14',
      when: [{ topic: 'cert.read', name: NAME, inDate: true }],
      shows: { step: 'certificate', state: 'working' },
    },
    {
      id: 'web-running',
      note: 'The web service is running',
      means:
        'The web server is up. One site on it can still be stopped, so opening the site is the real test.',
      highlight: 'Running',
      when: [{ topic: 'service.read', name: 'W3SVC', status: 'Running' }],
      shows: { step: 'server', state: 'working' },
    },
  ],

  decoys: [
    { id: 'firewall-blocks', label: 'The firewall blocks the new server' },
    { id: 'site-down', label: 'The web server is down' },
    { id: 'bad-certificate', label: 'The site’s certificate has expired' },
  ],

  fixes: [
    {
      id: 'update-record',
      label: 'Point the DNS record at the new server',
      actions: [
        {
          do: 'run',
          on: 'dns01',
          command:
            'Remove-DnsServerResourceRecord -ZoneName centre.test -Name lms -RRType A -Force',
        },
        {
          do: 'run',
          on: 'dns01',
          command: `Add-DnsServerResourceRecordA -ZoneName centre.test -Name lms -IPv4Address ${NEW}`,
        },
      ],
      risk: 'This removes every address the name has, and nobody can find the site until the new one is added. Check the new address first.',
      undo: `Remove the new record, then add one with ${OLD}.`,
    },
    {
      id: 'clear-saved',
      label: 'Clear this PC’s saved DNS answers',
      actions: [{ do: 'run', on: 'caller', command: 'ipconfig /flushdns' }],
      risk: 'Very little. The next few lookups take slightly longer. Windows may ask you to open PowerShell as administrator.',
      undo: 'Nothing to undo. Answers are saved again as they are used.',
    },
    {
      id: 'remove-own-entry',
      label: 'Remove the laptop’s own entry for the site',
      actions: [{ do: 'set', thing: 'caller hosts file', control: NAME, to: 'removed' }],
      risk: 'Someone may have added it on purpose, so keep a copy of the line and tell them.',
      undo: 'Put the line back.',
    },
    {
      id: 'reset-dns',
      label: 'Set these computers back to the centre’s DNS server',
      actions: ['caller', 'other'].map((on) => ({
        do: 'run' as const,
        on,
        command: 'Set-DnsClientServerAddress -InterfaceAlias Ethernet -ResetServerAddresses',
      })),
      risk: 'A PC can have a fixed DNS server for a reason, so find out who set it. Every computer with the same setting needs this, and it has to be run as administrator.',
      undo: 'Set the previous address again.',
    },
    {
      id: 'add-own-entry',
      label: 'Add the new address to this PC’s own list',
      actions: [{ do: 'set', thing: 'caller hosts file', control: NAME, to: NEW }],
      risk: 'It only helps this one PC.',
      undo: 'Remove the line.',
      harm: 'It hides the real fault, and it will break this PC again the next time the site moves.',
    },
  ],

  healthy: {
    now: '2026-03-09T08:40',
    machines: {
      caller: {
        label: 'Dana’s laptop',
        host: 'LT-DANA',
        ip: '10.20.8.51',
        dns: [DNS],
        trustedRoots: [centreCA],
      },
      other: {
        label: 'Priya’s laptop',
        host: 'LT-PRIYA',
        ip: '10.20.8.64',
        dns: [DNS],
        trustedRoots: [centreCA],
      },
      dns01: { label: 'DNS server', host: 'DNS01', ip: DNS, dns: [DNS], trustedRoots: [centreCA] },
      lms01: {
        label: 'Learning site server',
        host: 'LMS01',
        ip: NEW,
        dns: [DNS],
        trustedRoots: [centreCA],
        services: { W3SVC: 'Running' },
        certificates: [
          {
            subject: `CN=${NAME}`,
            names: [NAME],
            issuer: centreCA.subject,
            notAfter: '2026-11-14T23:59:59',
            thumbprint: '7C1E5A90B2D34F6688A1C0E93B57D2F41A6E8D05',
          },
        ],
      },
    },
    dnsServers: {
      [DNS]: { label: 'dns01.centre.test', records: { [NAME]: { addresses: [NEW], ttl: 3600 } } },
      '8.8.8.8': { label: 'dns.google', records: {} },
    },
    listeners: [{ ip: NEW, port: 443, label: 'Learning site', site: NAME }],
    documents: {
      'server list': {
        title: 'Server list',
        rows: [
          ['Learning site', `${NAME}, ${NEW}. Moved Friday 6 March, 21:30. Was ${OLD}.`],
          ['DNS server', `dns01.centre.test, ${DNS}`],
        ],
      },
    },
  },

  shift: {
    place: 'learning site',
    asks: 'who',
    chases: 'Dana again. I’ve got a quiz on that site this morning, so I’d love to have it soon.',
    late: 'Dana again. That was the time for my quiz, so I’ve moved it to the end of the class.',
  },

  goal: [
    {
      label: 'Open the site where it failed',
      why: 'The caller said it didn’t work here, so see it work here.',
      action: { do: 'look', at: `caller/browser/${NAME}` },
      expect: { topic: 'site.opened', on: 'caller', site: NAME, ok: true },
    },
    {
      label: 'Open the site on a second computer',
      why: 'Other people use it too. A change that helps one person mustn’t leave out the rest, or break it for them.',
      action: { do: 'look', at: `other/browser/${NAME}` },
      expect: { topic: 'site.opened', on: 'other', site: NAME, ok: true },
    },
  ],

  causes: [
    {
      id: 'old-record',
      round: 'guided',
      label: 'The DNS record still has the old address',
      breaks: 'dns',
      says: 'The learning site just spins. It was fine on Friday.',
      thanks: 'It’s open! I’ll tell the staff room.',
      stuck: { many: 'everyone', by: 0, says: 'Nobody could open the learning site.' },
      answers: {
        who: { says: 'Everyone. I’ve had people at my door all morning.', facts: ['everyone'] },
        when: {
          says: 'Friday afternoon. I marked quizzes before I left.',
          facts: ['since-friday'],
        },
        message: {
          says: '“This site can’t be reached. It took too long to respond.”',
          facts: ['timed-out'],
        },
        changed: { says: 'Not on mine, no.' },
      },
      change: (world) => {
        need(world.dnsServers?.[DNS], DNS).records[NAME] = { addresses: [OLD], ttl: 3600 };
        need(world.machines?.caller, 'caller').dnsCache = { [NAME]: { address: OLD, ttl: 2911 } };
      },
      path: [
        { ask: 'who' },
        { ask: 'when' },
        { ask: 'message' },
        { check: 'other-site' },
        { mark: 'network', as: 'working' },
        { check: 'lookup' },
        { check: 'server-list' },
        { check: 'ask-server' },
        { mark: 'dns', as: 'broken' },
        { check: 'new-address' },
        { mark: 'firewall', as: 'working' },
      ],
      provenBy: [
        ['server-old', 'moved'],
        ['server-old', 'new-open', 'old-silent'],
      ],
      doubts: {
        'server-old': 'Where does that address come from: this PC, or the server everyone asks?',
        moved: 'How do you know that address is the wrong one?',
        'new-open': 'How do you know that address is the wrong one?',
        'old-silent': 'How do you know that address is the wrong one?',
      },
      notThese: {
        'stale-own-entry': {
          says: 'Everyone has the problem, and the DNS server itself gives out that address. One laptop’s list couldn’t do that.',
          facts: ['everyone', 'server-old', 'other-old'],
        },
        'outside-dns': {
          says: 'This PC asks the centre’s own server and gets an answer. The answer is just out of date.',
          facts: ['sent-to-old', 'asks-inside', 'answer-old'],
        },
        'firewall-blocks': {
          says: 'The new server answers on port 443, so nothing is blocking the way to it.',
          facts: ['new-open'],
        },
        'site-down': {
          says: 'The new server answers. People just aren’t being sent to it.',
          facts: ['new-open', 'web-running'],
        },
        'bad-certificate': {
          says: 'A bad certificate gives a warning straight away. This browser is still waiting for a server.',
          facts: ['timed-out', 'cert-good'],
        },
      },
      solvedBy: [['update-record', 'clear-saved']],
      notYet: [
        {
          after: 'update-record',
          says: 'The record is right now, so anyone who looks the name up gets the new address. Dana’s laptop looked it up earlier, so it still has the old answer saved and uses that until it expires.',
        },
        {
          after: 'clear-saved',
          says: 'Dana’s laptop asked again and got the same answer as before. Whatever hands out that answer still has the old address.',
        },
      ],
      writeUp: {
        cause:
          'The site moved to a new server on Friday night, but its DNS record still had the old address, so everyone was sent to a server that no longer answers.',
        fix: 'Pointed the DNS record at 10.20.4.32, then cleared the saved answer on Dana’s laptop. Other PCs get the new address when their saved answer runs out, within an hour.',
        prevent:
          'Put the DNS change on the server-move checklist. Shorten the record’s lifetime (TTL) the day before a move, so saved answers expire quickly.',
        mention: [
          'The record still had the old address',
          'PCs keep saved answers until they expire',
          'A change to how the next move is done',
        ],
      },
    },
    {
      id: 'stale-own-entry',
      round: 'hints',
      label: 'The laptop has its own out-of-date entry for the site',
      breaks: 'dns',
      says: 'I can’t get into the learning site. Everyone else seems to be working away happily.',
      thanks: 'There it is. Thank you, I’ve got marking to do.',
      stuck: { many: 'one', by: 30, says: 'Only Dana couldn’t open the learning site.' },
      answers: {
        who: { says: 'Just me. Priya’s in it right now, next to me.', facts: ['only-dana'] },
        when: { says: 'Friday. I had no trouble on Friday.', facts: ['since-friday'] },
        message: {
          says: '“This site can’t be reached. It took too long to respond.”',
          facts: ['timed-out'],
        },
        changed: {
          says: 'Nothing lately. Marcus did set something up on it when I helped test the site, before it launched.',
          facts: ['was-tester'],
        },
      },
      change: (world) => {
        need(world.machines?.caller, 'caller').hosts = { [NAME]: OLD };
      },
      path: [
        { ask: 'who' },
        { ask: 'changed' },
        { check: 'other-site' },
        { mark: 'network', as: 'working' },
        { check: 'lookup' },
        { check: 'ask-server' },
        { check: 'lookup-other' },
        { check: 'own-list' },
        { mark: 'dns', as: 'broken' },
      ],
      provenBy: [
        ['own-entry', 'server-right'],
        ['own-entry', 'other-right'],
        ['own-entry', 'moved'],
      ],
      doubts: {
        'own-entry': 'Where does this laptop get its answer from?',
        'server-right': 'How do you know that entry is out of date?',
        'other-right': 'How do you know that entry is out of date?',
        moved: 'How do you know that entry is out of date?',
      },
      notThese: {
        'old-record': {
          says: 'The DNS server gives out the right address, and Priya gets it. The shared record is fine.',
          facts: ['server-right', 'other-right'],
        },
        'outside-dns': {
          says: 'This laptop does get an address. A server that didn’t know the site would give none.',
          facts: ['answer-old', 'asks-inside'],
        },
        'firewall-blocks': {
          says: 'Priya is on the same network and gets in, so the way to the server is open.',
          facts: ['only-dana', 'new-open'],
        },
        'site-down': {
          says: 'Priya is using the site right now.',
          facts: ['only-dana', 'web-running'],
        },
        'bad-certificate': {
          says: 'A bad certificate gives a warning straight away. This browser is still waiting for a server.',
          facts: ['timed-out', 'cert-good'],
        },
      },
      solvedBy: [['remove-own-entry']],
      writeUp: {
        cause:
          'Dana’s laptop had its own entry for the site in the hosts file, left from testing. Windows used it instead of asking DNS, so it kept going to the old server after the move.',
        fix: 'Removed the entry, kept a copy of the line, and told Marcus.',
        prevent:
          'Give testers a separate test name instead of editing their hosts file, or note the entry so it’s removed at launch.',
        mention: [
          'The entry was on one laptop only',
          'Windows uses the hosts file before DNS',
          'How to stop test settings being left behind',
        ],
      },
    },
    {
      id: 'outside-dns',
      round: 'solo',
      label: 'These PCs ask a DNS server that doesn’t know the site',
      breaks: 'dns',
      says: 'I’m in Room 12 and the learning site won’t come up on the teaching PC.',
      thanks: 'It’s up on the big screen now. Just in time.',
      stuck: {
        many: 'some',
        by: 30,
        says: 'One room’s PCs couldn’t open the learning site, and Dana had a quiz on it in half an hour.',
      },
      answers: {
        who: { says: 'It’s the PCs in this room. It works on my own laptop.', facts: ['one-room'] },
        when: { says: 'I haven’t taught in here since last month. It was fine then.' },
        message: {
          says: '“This site can’t be reached. Check if there is a typo.” There isn’t. It’s the same bookmark I always use.',
          facts: ['no-address'],
        },
        changed: {
          says: 'Somebody was in here setting the PCs up again last week.',
          facts: ['room-refreshed'],
        },
      },
      change: (world) => {
        Object.assign(need(world.machines?.caller, 'caller'), {
          label: 'Room 12 teaching PC',
          host: 'RM12-TEACH',
          ip: '10.20.12.5',
          dnsSet: ['8.8.8.8'],
        });
        Object.assign(need(world.machines?.other, 'other'), {
          label: 'Room 12 student PC',
          host: 'RM12-PC01',
          ip: '10.20.12.20',
          dnsSet: ['8.8.8.8'],
        });
      },
      path: [
        { ask: 'who' },
        { ask: 'message' },
        { ask: 'changed' },
        { check: 'other-site' },
        { mark: 'network', as: 'working' },
        { check: 'lookup' },
        { check: 'ask-server' },
        { check: 'dns-servers' },
        { mark: 'dns', as: 'broken' },
      ],
      provenBy: [
        ['asks-outside', 'server-right'],
        ['asks-outside', 'answer-none'],
        ['asks-outside', 'no-address'],
      ],
      doubts: {
        'asks-outside': 'Which DNS server are these PCs asking?',
        'server-right': 'How do you know that server is the wrong one to ask?',
        'answer-none': 'How do you know that server is the wrong one to ask?',
        'no-address': 'How do you know that server is the wrong one to ask?',
      },
      notThese: {
        'old-record': {
          says: 'The DNS server gives out the right address when you ask it. These PCs aren’t asking it.',
          facts: ['server-right'],
        },
        'stale-own-entry': {
          says: 'A leftover entry would give a wrong address. These PCs get no address at all.',
          facts: ['answer-none', 'no-address', 'no-own-entry'],
        },
        'firewall-blocks': {
          says: 'The browser never gets an address, so it never reaches the firewall.',
          facts: ['no-address', 'answer-none'],
        },
        'site-down': { says: 'It opens on Dana’s own laptop.', facts: ['one-room', 'web-running'] },
        'bad-certificate': {
          says: 'A bad certificate gives a warning straight away. This browser never found a server to ask.',
          facts: ['no-address', 'cert-good'],
        },
      },
      solvedBy: [['reset-dns']],
      writeUp: {
        cause:
          'When Room 12’s PCs were set up again, they were given a public DNS server by hand. It knows the internet but not names that exist only inside the centre.',
        fix: 'Set every PC in Room 12 back to getting its DNS server automatically, and confirmed the site opens.',
        prevent:
          'Fix the set-up steps or image that added the public server, and check one internal name before handing a room back.',
        mention: [
          'Internet sites worked but internal names didn’t',
          'Every PC in the room needs the change',
          'The set-up steps need fixing too',
        ],
      },
    },
  ],

  lab: {
    title: 'Leave a saved answer behind',
    about:
      'You move a site by changing its DNS record, and see for yourself that a PC goes on using the old answer until it runs out.',
    minutes: 30,
    tried: false,
    needs: [
      'A Windows Server virtual machine, to be the DNS server',
      'A second Windows virtual machine on the same network, to be the PC',
      'An administrator account on both. Know how to reach the server without its name, because the PC’s DNS changes',
    ],
    setUp: [
      {
        on: 'The server',
        do: 'Open Windows PowerShell as administrator, here and on the PC. Add the DNS role, then find the server’s address. Run the second command on the PC as well. Below, type those addresses wherever it says SERVER or PC.',
        type: [
          'Install-WindowsFeature DNS -IncludeManagementTools',
          'Get-NetIPAddress -AddressFamily IPv4 | Format-Table InterfaceAlias, IPAddress',
        ],
        expect: 'Success says True.',
      },
      {
        on: 'The server',
        do: 'Make a zone, and a record that points at the PC. The answer may be kept for 15 minutes, which is how long you have for “Find it”.',
        type: [
          'Add-DnsServerPrimaryZone -Name centre.test -ZoneFile centre.test.dns',
          'Add-DnsServerResourceRecordA -ZoneName centre.test -Name lms -IPv4Address PC -TimeToLive 00:15:00',
        ],
        expect:
          'Get-DnsServerResourceRecord -ZoneName centre.test -Name lms shows the PC’s address.',
      },
      {
        on: 'The PC',
        do: 'Ask the server for names. Check what the network connection is called first. It’s often Ethernet.',
        type: [
          'Get-DnsClientServerAddress -AddressFamily IPv4',
          'Set-DnsClientServerAddress -InterfaceAlias Ethernet -ServerAddresses SERVER',
        ],
        expect:
          'ipconfig /all lists the server under DNS Servers, and nothing else. If there’s an address with colons in it too, that’s a second DNS server over IPv6, and Windows may ask that one instead. The next step deals with it.',
      },
      {
        on: 'The PC',
        do: 'Only if it listed a second one: turn IPv6 off on this connection until you’re done.',
        type: ['Disable-NetAdapterBinding -Name Ethernet -ComponentID ms_tcpip6'],
        expect: 'ipconfig /all lists the server and nothing else.',
      },
    ],
    breakIt: [
      {
        on: 'The PC',
        do: 'Look the name up once, so the PC saves the answer.',
        type: ['Resolve-DnsName lms.centre.test'],
        expect: 'The PC’s own address, with a TTL of 900 or a little less.',
      },
      {
        on: 'The server',
        do: 'Now “move” the site: change the record to an address that nothing uses.',
        type: [
          'Remove-DnsServerResourceRecord -ZoneName centre.test -Name lms -RRType A -Force',
          'Add-DnsServerResourceRecordA -ZoneName centre.test -Name lms -IPv4Address 203.0.113.99 -TimeToLive 00:15:00',
        ],
      },
    ],
    findIt: [
      {
        on: 'The PC',
        do: 'Ask both ways, straight after one another.',
        type: ['Resolve-DnsName lms.centre.test', 'nslookup lms.centre.test'],
        expect:
          'Two different answers. Resolve-DnsName gives the saved one, as Windows apps do. nslookup asks the server.',
      },
      {
        on: 'The PC',
        do: 'Watch the saved answer count down.',
        type: ['Get-DnsClientCache -Entry lms.centre.test'],
        expect:
          'TimeToLive is lower each time you run it. At zero the entry goes, and the PC asks again.',
      },
      {
        on: 'The PC',
        do: 'Don’t wait for it. Clear the saved answers and ask again.',
        type: ['ipconfig /flushdns', 'Resolve-DnsName lms.centre.test'],
        expect: '203.0.113.99, the same as nslookup.',
      },
    ],
    putItBack: [
      {
        on: 'The PC',
        do: 'Get the DNS server from the network again. The second command is only for if you turned IPv6 off.',
        type: [
          'Set-DnsClientServerAddress -InterfaceAlias Ethernet -ResetServerAddresses',
          'Enable-NetAdapterBinding -Name Ethernet -ComponentID ms_tcpip6',
          'ipconfig /flushdns',
        ],
        expect: 'Ordinary websites open.',
      },
      {
        on: 'The server',
        do: 'Delete the zone, or the virtual machine.',
        type: ['Remove-DnsServerZone -Name centre.test -Force'],
      },
    ],
  },

  sources: [
    {
      title: 'Resolve-DnsName',
      url: 'https://learn.microsoft.com/en-us/powershell/module/dnsclient/resolve-dnsname',
      checks: 'Options and output columns',
    },
    {
      title: 'Troubleshoot DNS client resolution issues',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-client/networking/troubleshoot-dns-client-resolution-issues',
      checks: 'Order of lookup, hosts file behaviour, exact output',
    },
    {
      title: 'Resolve-DnsName vs. nslookup in Windows',
      url: 'https://techcommunity.microsoft.com/blog/networkingblog/resolve-dnsname-vs-nslookup-in-windows/4483858',
      checks: 'Why the two can disagree',
    },
    {
      title: 'Test-NetConnection',
      url: 'https://learn.microsoft.com/en-us/powershell/module/nettcpip/test-netconnection',
      checks: 'Port tests and output fields',
    },
  ],
};
