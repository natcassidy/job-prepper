import type { Cause, RuledOut, Ticket } from '../engine/contract';
import { need } from '../engine/need';
import { centreCA } from '../world/centre';

/**
 * SPOILERS: this file holds the answers.
 *
 * From the web server, all three faults look the same: the database server replies, and its port
 * doesn't. Running the same test on the database server itself is what tells them apart.
 */

const SITE = 'lms.centre.test';
const DB_NAME = 'db01.centre.test';
const LMS = '10.20.4.32';
const DB = '10.20.4.40';
const DNS = '10.20.0.10';
const OTHER = 14330;

const test = (on: string) => ({
  do: 'run' as const,
  on,
  command: `Test-NetConnection ${DB} -Port 1433`,
});

const refused: RuledOut = {
  says: 'The site never got as far as giving its password. A refused one gets an answer, and this got none.',
  facts: ['never-asked', 'site-blocked'],
};
const switchedOff: RuledOut = {
  says: 'The database server answers a ping, so it’s on and on the network.',
  facts: ['server-awake'],
};
const wrongServer: RuledOut = {
  says: 'The name leads to 10.20.4.40, which is the database server.',
  facts: ['name-right'],
};

const front: Cause['answers'][string] = {
  says: 'The front page is fine. I can read the notices. It’s only when I sign in.',
  facts: ['front-page'],
};
const message: Cause['answers'][string] = {
  says: '“Sorry, you can’t sign in right now. The site can’t connect to the database.”',
  facts: ['says-database'],
};

export const ticket: Ticket = {
  id: 'login-error',
  number: 4,
  title: 'I get an error when I log in',
  group: 'reach',
  skills: ['Networks', 'Firewalls', 'Windows servers'],
  caller: { name: 'Marcus', role: 'Course coordinator' },
  again: 'The learning site opens, but it won’t let me sign in. Something about the database.',
  chainIntro: 'For anyone to sign in, the site’s web server has to use its database',

  steps: [
    {
      id: 'dns',
      label: 'Find the database',
      term: 'DNS',
      about:
        'The web server knows its database by name, like a host in a connection string. DNS turns that into an address.',
      checks: [
        {
          id: 'db-name',
          label: 'Look up the database’s name',
          action: { do: 'run', on: 'lms01', command: `Resolve-DnsName ${DB_NAME}` },
          why: 'It’s the web server that needs the database, so ask from there. What your own computer gets doesn’t matter here.',
        },
        {
          id: 'server-list',
          label: 'Open the server list',
          action: { do: 'look', at: 'server list' },
          why: 'It says which address each server should have, and which port the database uses.',
        },
      ],
    },
    {
      id: 'network',
      label: 'Reach the server',
      term: 'Network',
      about: 'The two servers have to be on, and able to send each other anything at all.',
      checks: [
        {
          id: 'ping-db',
          label: 'See if the database server replies',
          action: { do: 'run', on: 'lms01', command: `ping ${DB}` },
          why: 'A reply means the server is on and the network between the two works. It says nothing about the database itself, or about any one port.',
        },
      ],
    },
    {
      id: 'firewall',
      label: 'Get through',
      term: 'Firewall, port 1433',
      about:
        'SQL Server normally listens on port 1433. The database server’s firewall has to let the web server in on it.',
      checks: [
        {
          id: 'port-from-site',
          label: 'Test the port from the web server',
          action: test('lms01'),
          hint: 'The server replies. Does the database’s own port?',
          why: 'It’s what the site itself tries to do, without the site. If this fails, the site can’t reach its database on the port it’s set to use.',
        },
        {
          id: 'firewall-rules',
          label: 'Read the database server’s firewall rules',
          action: { do: 'look', at: 'db01/firewall' },
          why: 'Windows drops anything that no rule lets in. The list shows which computers may use which port.',
        },
        {
          id: 'change-list',
          label: 'Open the change list',
          action: { do: 'look', at: 'change list' },
          why: 'If it worked yesterday, something changed. The list gives you a lead to test, not an answer.',
        },
      ],
    },
    {
      id: 'service',
      label: 'Find someone listening',
      term: 'Database service',
      about:
        'A program on the server has to be listening on the port, or nothing answers. Here that’s SQL Server.',
      checks: [
        {
          id: 'port-on-db',
          label: 'Run the same test on the database server itself',
          action: test('db01'),
          hint: 'You’ve tested that port from one end. What does the other end say?',
          why: 'A firewall only looks at what comes from outside. So a test on the server itself leaves the firewall out of it: if it passes here and fails from the web server, something between them is stopping it. If it fails here too, nothing is listening on that port: the database may be stopped, or using another one.',
        },
        {
          id: 'db-service',
          label: 'Check the database service',
          action: {
            do: 'run',
            on: 'db01',
            command: 'Get-Service MSSQLSERVER | Format-List Name, Status, StartType',
          },
          why: 'MSSQLSERVER is SQL Server’s service name. Status is how it is now. StartType is what happens the next time the server starts.',
        },
        {
          id: 'db-log',
          label: 'Read what the database logged',
          action: {
            do: 'run',
            on: 'db01',
            command:
              "Get-WinEvent -FilterHashtable @{ProviderName='MSSQLSERVER'; Id=17147,17148,26022} -MaxEvents 4 | Format-List TimeCreated, Message",
          },
          why: 'SQL Server writes down each port it listens on as it starts. That’s how it is, whatever anyone thinks they set. The log is busy, so this asks only for three kinds of event: listening on a port, and the two that say it stopped.',
        },
      ],
    },
    {
      id: 'login',
      label: 'Be let in',
      term: 'Database login',
      about: 'The site signs in to the database with a name and password of its own.',
      checks: [
        {
          id: 'site-log',
          label: 'Read the site’s own log',
          action: { do: 'look', at: 'lms01/site log' },
          why: 'The caller sees a polite message. The log has the real one, and says whether the database answered at all.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'who',
      text: 'Is it only you, or other people too?',
    },
    {
      id: 'works',
      text: 'What still works?',
    },
    {
      id: 'message',
      text: 'What does the screen say?',
    },
    {
      id: 'when',
      text: 'When did it last work?',
    },
  ],

  facts: [
    {
      id: 'everyone',
      note: 'Nobody can sign in',
      means: 'So it isn’t one account or one computer. It’s something the site itself needs.',
    },
    {
      id: 'front-page',
      note: 'The site’s front page opens',
      means:
        'So the web server is up, and people can reach it. The trouble starts where the site needs its database.',
    },
    {
      id: 'says-database',
      note: 'The site says it can’t connect to its database',
      means: 'The site is working well enough to tell you. The database is a separate server.',
    },
    {
      id: 'worked-yesterday',
      note: 'Signing in worked yesterday',
      means: 'Something changed since then. Find out what, but test it before you blame it.',
    },
    {
      id: 'worked-friday',
      note: 'Signing in worked on Friday',
      means: 'Something changed over the weekend. Find out what, but test it before you blame it.',
    },

    {
      id: 'name-right',
      note: `The web server finds the database at ${DB}`,
      means: 'That’s the database server’s address, so the name is fine.',
      unlike: [
        'The web server can’t find the database’s name',
        'The database’s name leads to the web server',
      ],
      highlight: DB,
      when: [{ topic: 'dns.answer', on: 'lms01', name: DB_NAME, address: DB }],
      shows: { step: 'dns', state: 'working' },
    },
    {
      id: 'listed',
      note: 'The database should be on db01, port 1433',
      means: 'That’s what the site is set up to use.',
      unlike: ['The database should be on lms01, port 443'],
      highlight: 'port 1433',
      when: [{ topic: 'document.read', id: 'server list' }],
    },
    {
      id: 'server-awake',
      note: 'The database server replies to the web server',
      means:
        'It’s on, and the network between them works. Whether the database on it answers is a separate question.',
      unlike: [
        'The database server is switched off',
        'The database is working, because its server replies',
      ],
      highlight: ['Reply from 10.20.4.40', 'PingSucceeded          : True'],
      when: [{ topic: 'ping', on: 'lms01', ip: DB, ok: true }],
      shows: { step: 'network', state: 'working' },
    },
    {
      id: 'site-blocked',
      note: 'From the web server, port 1433 doesn’t answer',
      means:
        'This is what the site runs into. From here you can’t tell why: something could be blocking the way, or nothing could be listening.',
      highlight: 'False',
      when: [{ topic: 'tcp.test', on: 'lms01', ip: DB, port: 1433, ok: false }],
    },
    {
      id: 'site-through',
      note: 'From the web server, port 1433 answers',
      means: 'The site can get to its database now.',
      highlight: 'True',
      when: [{ topic: 'tcp.test', on: 'lms01', ip: DB, port: 1433, ok: true }],
      shows: { step: 'firewall', state: 'working' },
    },
    {
      id: 'local-works',
      note: 'On the database server itself, port 1433 answers',
      means:
        'So something is listening there. A test made on the server never meets its firewall, so this leaves the firewall out of it.',
      highlight: 'True',
      when: [{ topic: 'tcp.test', on: 'db01', ip: DB, port: 1433, ok: true }],
      shows: { step: 'service', state: 'working' },
    },
    {
      id: 'local-fails',
      note: 'Even on the database server itself, port 1433 doesn’t answer',
      means:
        'No firewall is in the way of this test. So nothing on the server is listening on 1433.',
      highlight: 'False',
      when: [{ topic: 'tcp.test', on: 'db01', ip: DB, port: 1433, ok: false }],
      shows: { step: 'service', state: 'broken' },
    },
    {
      id: 'stopped-between',
      note: 'The same test passes on one server and fails from the other',
      means:
        'The database is listening, and the web server can’t get to it. Something between the two is stopping it.',
      from: ['site-blocked', 'local-works'],
      shows: { step: 'firewall', state: 'broken' },
    },
    {
      id: 'no-rule',
      note: 'No firewall rule lets the web server in on port 1433',
      means: 'Windows drops anything that no rule lets in, and doesn’t reply.',
      highlight: 'Dropped, without a reply',
      when: [{ topic: 'firewall.read', on: 'db01', from: LMS, port: 1433, open: false }],
      shows: { step: 'firewall', state: 'broken' },
    },
    {
      id: 'rule-there',
      note: 'A firewall rule lets the web server in on port 1433',
      means: 'So the database server’s firewall isn’t what’s stopping it.',
      highlight: 'TCP port 1433, from 10.20.4.32',
      when: [{ topic: 'firewall.read', on: 'db01', from: LMS, port: 1433, open: true }],
      shows: { step: 'firewall', state: 'working' },
    },
    {
      id: 'service-running',
      note: 'The database service is running',
      means: 'It’s up. That doesn’t say which port it listens on, or who can get to it.',
      highlight: 'Running',
      when: [{ topic: 'service.read', on: 'db01', name: 'MSSQLSERVER', status: 'Running' }],
    },
    {
      id: 'service-stopped',
      note: 'The database service is stopped',
      means: 'Nothing can answer on its port until it runs.',
      highlight: 'Stopped',
      when: [{ topic: 'service.read', on: 'db01', name: 'MSSQLSERVER', status: 'Stopped' }],
      shows: { step: 'service', state: 'broken' },
    },
    {
      id: 'start-disabled',
      note: 'The database service is set never to start',
      means:
        'Disabled means Windows won’t start it with the server, and won’t let you start it by hand either.',
      highlight: 'Disabled',
      when: [{ topic: 'service.start', on: 'db01', name: 'MSSQLSERVER', type: 'Disabled' }],
    },
    {
      id: 'log-usual',
      note: 'When it last started, the database listened on port 1433',
      means: 'That’s the port the site uses, so its settings are right.',
      highlight: '1433]',
      when: [{ topic: 'database.logged', on: 'db01', port: 1433 }],
    },
    {
      id: 'log-other',
      note: `The database is listening on port ${OTHER}`,
      means:
        'It’s there, but not where the site looks for it. The site asks on 1433, and nobody is home.',
      highlight: `${OTHER}]`,
      when: [{ topic: 'database.logged', on: 'db01', port: OTHER }],
      shows: { step: 'service', state: 'broken' },
    },
    {
      id: 'other-answers',
      note: `On the database server, port ${OTHER} answers`,
      means: 'Something is listening there. If the log names the same port, it’s the database.',
      highlight: 'True',
      when: [{ topic: 'tcp.test', on: 'db01', ip: DB, port: OTHER, ok: true }],
    },
    {
      id: 'log-ended',
      note: 'Someone stopped the database last night, and it hasn’t logged a start since',
      means: 'Its last words are about being told to stop. After that there’s nothing.',
      highlight: "in response to a 'stop' request",
      when: [{ topic: 'database.ended', on: 'db01' }],
    },
    {
      id: 'never-asked',
      note: 'The site gets no answer from the database at all',
      means:
        'It never got as far as giving its name and password. If those were wrong, the log would say “Login failed”.',
      highlight: 'not found or was not accessible',
      when: [{ topic: 'site.log', on: 'lms01', ok: false }],
    },
    {
      id: 'logged-in',
      note: 'The site is logging in to its database',
      means: 'The database answers, and takes the site’s name and password.',
      highlight: 'logged in to it',
      when: [{ topic: 'site.log', on: 'lms01', ok: true }],
      shows: { step: 'login', state: 'working' },
    },
    {
      id: 'rules-replaced',
      note: 'The servers’ firewall rules were replaced last night',
      means: 'That could have dropped a rule somebody needed. Check whether it did.',
      highlight: 'firewall rules replaced',
      unlike: [
        'Only the web server’s firewall rules were replaced',
        'The firewall rules were replaced last week',
      ],
      when: [{ topic: 'document.read', id: 'change list', proves: 'rules' }],
    },
    {
      id: 'server-updated',
      note: 'The database server was updated and restarted last night',
      means: 'After a restart, everything on a server has to start again. Check whether it did.',
      highlight: 'restarted',
      unlike: [
        'The web server was updated last night, and the database wasn’t touched',
        'The database went on running while its server was updated',
      ],
      when: [{ topic: 'document.read', id: 'change list', proves: 'restart' }],
    },
    {
      id: 'maintenance',
      note: 'The database had maintenance on Saturday, and was kept private while it ran',
      means: 'Something was done to keep people out. Check whether all of it was put back.',
      highlight: 'Kept private',
      unlike: [
        'The maintenance on the database is still going on',
        'The maintenance was on the web server',
      ],
      when: [{ topic: 'document.read', id: 'change list', proves: 'maintenance' }],
    },
  ],

  decoys: [
    { id: 'login-refused', label: 'The site’s password for the database is wrong' },
    { id: 'server-off', label: 'The database server is switched off' },
    { id: 'wrong-address', label: 'The database’s name leads to the wrong server' },
  ],

  fixes: [
    {
      id: 'add-rule',
      label: 'Let the web server through the firewall, on that one port',
      actions: [
        {
          do: 'run',
          on: 'db01',
          command: `New-NetFirewallRule -DisplayName "Learning site to database" -Direction Inbound -Protocol TCP -LocalPort 1433 -RemoteAddress ${LMS} -Action Allow`,
        },
      ],
      risk: 'Very little. It lets in one server, on one port. Without -RemoteAddress it would let in every computer that can reach this one.',
      undo: 'Remove the rule with Remove-NetFirewallRule.',
      needs: {
        option: 'RemoteAddress',
        says: 'Your rule has no -RemoteAddress, so it lets in every computer that can reach this server. Only the web server needs to get in. Undo it, and add one that says so.',
      },
    },
    {
      id: 'start-service',
      label: 'Set the database service to start by itself, and start it',
      actions: [
        {
          do: 'run',
          on: 'db01',
          command: 'Set-Service -Name MSSQLSERVER -StartupType Automatic',
        },
        { do: 'run', on: 'db01', command: 'Start-Service -Name MSSQLSERVER' },
      ],
      risk: 'Someone may have stopped it on purpose. At work, you’d ask whoever did the last maintenance before you start it.',
      undo: 'Stop the service, and set its start type back to Disabled.',
    },
    {
      id: 'set-port',
      label: 'Set the database back to port 1433, and restart it',
      actions: [
        { do: 'set', thing: 'db01/database', control: 'port', to: '1433' },
        { do: 'run', on: 'db01', command: 'Restart-Service -Name MSSQLSERVER -Force' },
      ],
      risk: 'The restart cuts off anyone who’s using the database, and -Force stops whatever depends on it. At work, you’d agree on a time first. Here nobody can sign in, so there’s nobody to cut off.',
      undo: 'Set the port to what it was, and restart the service again.',
    },
    {
      id: 'restart-site',
      label: 'Restart the web server’s service',
      actions: [{ do: 'run', on: 'lms01', command: 'Restart-Service -Name W3SVC' }],
      risk: 'Every site on this server goes away for a few seconds, and people may have to sign in again.',
      undo: 'Nothing to undo.',
    },
    {
      id: 'firewall-off',
      label: 'Turn off the database server’s firewall',
      actions: [{ do: 'run', on: 'db01', command: 'Set-NetFirewallProfile -All -Enabled False' }],
      risk: 'It lets in every computer that can reach this server, on every port.',
      undo: 'Turn it back on: Set-NetFirewallProfile -All -Enabled True.',
      harm: 'It opens the whole server, with everyone’s records on it, to fix one port. And it’s easy to forget to turn it back on.',
    },
  ],

  healthy: {
    now: '2026-03-17T08:35',
    machines: {
      caller: {
        label: 'Marcus’s laptop',
        host: 'LT-MARCUS',
        ip: '10.20.8.70',
        dns: [DNS],
        trustedRoots: [centreCA],
      },
      other: {
        label: 'Dana’s laptop',
        host: 'LT-DANA',
        ip: '10.20.8.51',
        dns: [DNS],
        trustedRoots: [centreCA],
      },
      lms01: {
        label: 'Learning site server',
        host: 'LMS01',
        ip: LMS,
        dns: [DNS],
        joined: false,
        trustedRoots: [centreCA],
        services: { W3SVC: 'Running' },
      },
      db01: {
        label: 'Database server',
        host: 'DB01',
        ip: DB,
        dns: [DNS],
        trustedRoots: [centreCA],
        services: { MSSQLSERVER: 'Running' },
        database: { port: 1433, using: 1433, started: '2026-02-19T06:02:44' },
        firewall: {
          on: true,
          lets: [
            { name: 'File and Printer Sharing (Echo Request - ICMPv4-In)', about: 'pings' },
            { name: 'Remote Desktop - User Mode (TCP-In)', port: 3389, from: '10.20.8.5' },
            { name: 'Learning site to database', port: 1433, from: LMS },
          ],
        },
      },
    },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: {
          [SITE]: { addresses: [LMS], ttl: 3600 },
          [DB_NAME]: { addresses: [DB], ttl: 3600 },
        },
      },
    },
    listeners: [
      {
        ip: LMS,
        port: 443,
        label: 'Learning site',
        site: SITE,
        needs: { name: DB_NAME, port: 1433 },
      },
    ],
    documents: {
      'server list': {
        title: 'Server list',
        rows: [
          ['Learning site', `${SITE}, on lms01, ${LMS}`],
          ['Its database', `SQL Server, on db01, ${DB}, port 1433`],
        ],
      },
      'change list': { title: 'Change list', rows: [] },
    },
  },

  shift: {
    place: 'learning site',
    asks: 'who',
    chases: 'Marcus again. That’s two more people at my door who can’t sign in.',
  },

  goal: [
    {
      label: 'Sign in on Marcus’s laptop',
      why: 'That’s what failed. A port that answers isn’t the same as someone getting in.',
      action: { do: 'look', at: `caller/sign-in/${SITE}` },
      expect: { topic: 'site.signed-in', on: 'caller', site: SITE, ok: true },
    },
    {
      label: 'Sign in on Dana’s laptop',
      why: 'Nobody could get in, so see that it isn’t only Marcus who can now. Dana teaches here too.',
      action: { do: 'look', at: `other/sign-in/${SITE}` },
      expect: { topic: 'site.signed-in', on: 'other', site: SITE, ok: true },
    },
  ],

  causes: [
    {
      id: 'port-blocked',
      round: 'guided',
      label: 'A firewall is stopping the web server from getting to the database',
      breaks: 'firewall',
      says: 'The learning site opens, but when I sign in it says it can’t connect to the database. I’ve tried it twice.',
      thanks: 'I’m in. I’ll let the instructors know.',
      stuck: { many: 'everyone', by: 0, says: 'Nobody could sign in to the learning site.' },
      answers: {
        who: {
          says: 'Everyone. Two instructors have asked me already, and it’s the same on my phone.',
          facts: ['everyone'],
        },
        works: front,
        message,
        when: { says: 'Yesterday. I was in it until five.', facts: ['worked-yesterday'] },
      },
      change: (world) => {
        const db = need(world.machines?.db01, 'db01');
        const firewall = need(db.firewall, 'firewall');
        firewall.lets = firewall.lets.filter(({ port }) => port !== 1433);
        need(world.documents?.['change list'], 'change list').rows = [
          [
            'Monday 16 March, 21:00',
            'All servers: firewall rules replaced with the new standard set',
          ],
          ['Thursday 12 March, 07:30', 'Room 9: new keyboards'],
        ];
        need(world.documents?.['change list'], 'change list').proves = 'rules';
      },
      path: [
        { check: 'db-name' },
        { mark: 'dns', as: 'working' },
        { check: 'ping-db' },
        { mark: 'network', as: 'working' },
        { check: 'port-from-site' },
        { check: 'port-on-db' },
        { mark: 'service', as: 'working' },
        { check: 'firewall-rules' },
        { mark: 'firewall', as: 'broken' },
      ],
      provenBy: [['stopped-between'], ['local-works', 'site-blocked'], ['no-rule', 'site-blocked']],
      doubts: {
        'stopped-between': 'Is the database listening at all, or is something in the way?',
        'local-works': 'Is the database listening at all, or is something in the way?',
        'site-blocked': 'What happens when the web server itself tries that port?',
        'no-rule': 'Would the firewall let the web server in?',
      },
      notThese: {
        'service-off': {
          says: 'On the database server itself the port answers, so the service is up and listening.',
          facts: ['local-works'],
        },
        'other-port': {
          says: 'On the database server itself 1433 answers, so that is the port it’s using.',
          facts: ['local-works'],
        },
        'login-refused': refused,
        'server-off': switchedOff,
        'wrong-address': wrongServer,
      },
      solvedBy: [['add-rule']],
      writeUp: {
        cause:
          'Last night the servers’ firewall rules were replaced with a standard set. The new set had no rule to let the learning site’s web server reach the database on port 1433, so nobody could sign in.',
        fix: 'Added a rule on db01 that lets in lms01, and only lms01, on TCP port 1433. Signed in on two computers to be sure.',
        prevent:
          'Add this rule to the standard set, or the next change drops it again. After any firewall change, test each port that one server needs on another, from the server that needs it.',
        mention: [
          'The same test passed on the database server and failed from the web server',
          'The new rule lets in one server, on one port',
          'The standard set needs the rule too',
        ],
      },
    },
    {
      id: 'service-off',
      round: 'hints',
      label: 'The database service isn’t running',
      breaks: 'service',
      says: 'I can open the learning site, but I can’t sign in. It’s the database message again.',
      thanks: 'That’s it, I’m in. Thank you.',
      stuck: { many: 'everyone', by: 0, says: 'Nobody could sign in to the learning site.' },
      answers: {
        who: {
          says: 'Everybody, I think. Dana’s next to me and she gets the same.',
          facts: ['everyone'],
        },
        works: front,
        message,
        when: { says: 'It was fine yesterday afternoon.', facts: ['worked-yesterday'] },
      },
      change: (world) => {
        world.now = '2026-04-15T08:20';
        const db = need(world.machines?.db01, 'db01');
        db.services = { MSSQLSERVER: 'Stopped' };
        db.startup = { MSSQLSERVER: 'Disabled' };
        need(db.database, 'database').stopped = '2026-04-14T22:02:51';
        need(world.documents?.['change list'], 'change list').rows = [
          [
            'Tuesday 14 April, 22:00',
            'db01: Windows updates. Database stopped first, server restarted at 22:41',
          ],
          ['Friday 10 April, 16:00', 'Print queue for Room 12 renamed'],
        ];
        need(world.documents?.['change list'], 'change list').proves = 'restart';
      },
      path: [
        { check: 'ping-db' },
        { mark: 'network', as: 'working' },
        { check: 'port-from-site' },
        { check: 'port-on-db' },
        { check: 'db-service' },
        { mark: 'service', as: 'broken' },
      ],
      provenBy: [['service-stopped']],
      doubts: { 'service-stopped': 'Is anything on that server there to answer?' },
      notThese: {
        'port-blocked': {
          says: 'The port doesn’t answer on the database server itself, where the firewall plays no part.',
          facts: ['local-fails'],
        },
        'other-port': {
          says: 'It isn’t listening on any port. The service is stopped.',
          facts: ['service-stopped'],
        },
        'login-refused': refused,
        'server-off': switchedOff,
        'wrong-address': wrongServer,
      },
      solvedBy: [['start-service']],
      notYet: [
        {
          after: 'set-port',
          says: 'It was set to 1433 already, and it’s still not running. Something is keeping the service from starting.',
        },
      ],
      writeUp: {
        cause:
          'The database service was stopped and disabled before last night’s updates. Nobody set it back, so when the server restarted the database stayed off.',
        fix: 'Set MSSQLSERVER to start automatically, started it, and signed in on two computers.',
        prevent:
          'Put “start types back as they were” on the maintenance checklist, and end every update by signing in to what runs on that server. An alert when a key service stops would have found this before anyone called.',
        mention: [
          'The port failed on the database server itself, so it wasn’t the firewall',
          'Starting it wasn’t enough. It was set never to start',
          'A step at the end of maintenance that would catch it',
        ],
      },
    },
    {
      id: 'other-port',
      round: 'solo',
      label: 'The database is listening on a different port',
      breaks: 'service',
      says: 'Good morning. The learning site opens, but nobody can sign in. It says something about the database.',
      thanks: 'We’re in. I’ll tell everyone they can start.',
      stuck: { many: 'everyone', by: 0, says: 'Nobody could sign in to the learning site.' },
      answers: {
        who: { says: 'Nobody can get in. The whole staff room is waiting.', facts: ['everyone'] },
        works: front,
        message,
        when: {
          says: 'Friday. I don’t think anyone tried over the weekend.',
          facts: ['worked-friday'],
        },
      },
      change: (world) => {
        world.now = '2026-05-11T08:15';
        const db = need(world.machines?.db01, 'db01');
        db.database = { port: OTHER, using: OTHER, started: '2026-05-09T15:06:20' };
        need(world.documents?.['change list'], 'change list').rows = [
          [
            'Saturday 9 May, 13:00',
            'db01: database maintenance. Kept private while it ran. Finished 15:10',
          ],
          ['Tuesday 5 May, 17:30', 'Projector lamp replaced in Room 4'],
        ];
        need(world.documents?.['change list'], 'change list').proves = 'maintenance';
      },
      path: [
        { check: 'ping-db' },
        { mark: 'network', as: 'working' },
        { check: 'port-from-site' },
        { check: 'port-on-db' },
        { check: 'db-service' },
        { check: 'db-log' },
        { mark: 'service', as: 'broken' },
      ],
      provenBy: [['log-other']],
      doubts: {
        'log-other':
          'The service might be running and still not be where the site looks. What does it say itself?',
      },
      notThese: {
        'port-blocked': {
          says: 'The port doesn’t answer on the database server itself, where the firewall plays no part.',
          facts: ['local-fails'],
        },
        'service-off': {
          says: 'The service is running. It’s up, and still nothing answers on 1433.',
          facts: ['service-running'],
        },
        'login-refused': refused,
        'server-off': switchedOff,
        'wrong-address': wrongServer,
      },
      solvedBy: [['set-port']],
      writeUp: {
        cause:
          'For Saturday’s maintenance the database was moved to port 14330 so that nobody could use it. It was never moved back, so the site was asking on 1433 and nothing was there.',
        fix: 'Set the TCP port back to 1433 and restarted the service, which takes the site down for a moment. Signed in on two computers.',
        prevent:
          'Keep people out by stopping the site, not by changing the database. And end maintenance with a test of the port from the web server.',
        mention: [
          'The service was running, and still nothing answered on 1433',
          'The log names the port it’s really using',
          'The port changes only when the service restarts',
        ],
      },
    },
  ],

  lab: {
    title: 'One symptom, three causes',
    about:
      'You break a small web site in three ways that look the same from another computer. Then you tell them apart by running one test from both ends.',
    minutes: 30,
    tried: false,
    needs: [
      'A Windows Server virtual machine, to run the site',
      'A second Windows virtual machine on the same network, to be the visitor',
      'An administrator account on the server',
    ],
    setUp: [
      {
        on: 'The server',
        do: 'Open Windows PowerShell as administrator. Add the web server role, then find the server’s address. Below, type that address wherever it says SERVER.',
        type: [
          'Install-WindowsFeature Web-Server -IncludeManagementTools',
          'Get-NetIPAddress -AddressFamily IPv4 | Format-Table InterfaceAlias, IPAddress',
        ],
        expect: 'Success says True. The role starts a small site on port 80.',
      },
      {
        on: 'Both',
        do: 'Run the same test on the server itself, and on the visitor. This is the one you’ll use all the way through.',
        type: ['Test-NetConnection SERVER -Port 80'],
        expect: 'TcpTestSucceeded is True on both.',
      },
    ],
    breakIt: [
      {
        do: 'There are three faults here. Do one of them, then all of “Find it”, then its line in “Put it back”. Then come back for the next.',
      },
      {
        on: 'The server',
        do: 'First: turn off the firewall rule that lets visitors in. The first command finds it. Use the name it gives you if yours is different.',
        type: [
          'Get-NetFirewallRule -DisplayName "World Wide Web*" | Format-Table DisplayName, Enabled',
          'Disable-NetFirewallRule -DisplayName "World Wide Web Services (HTTP Traffic-In)"',
        ],
      },
      {
        on: 'The server',
        do: 'Second: stop the web service, and set it never to start.',
        type: ['Set-Service -Name W3SVC -StartupType Disabled', 'Stop-Service -Name W3SVC'],
        expect:
          'Restart the server if you like. The service stays off, and Start-Service W3SVC gives an error.',
      },
      {
        on: 'The server',
        do: 'Third: move the site to another port, and leave everything else alone.',
        type: [
          'Set-WebBinding -Name "Default Web Site" -BindingInformation "*:80:" -PropertyName Port -Value 8080',
        ],
      },
    ],
    findIt: [
      {
        on: 'The visitor',
        do: 'Run the test, and look at more than the last line.',
        type: ['Test-NetConnection SERVER -Port 80'],
        expect:
          'TcpTestSucceeded is False, after a wait. It’s the same for all three, so this end can’t tell you which one it is. PingSucceeded may be False as well, even when nothing is broken: Windows ignores pings unless a rule lets them in.',
      },
      {
        on: 'The server',
        do: 'Run the same test here.',
        type: ['Test-NetConnection SERVER -Port 80'],
        expect:
          'True for the first fault. The firewall doesn’t stop what a computer sends to itself. False for the other two, because nothing is listening on port 80.',
      },
      {
        on: 'The server',
        do: 'If it was False, see whether the service is running, and which port the site is on.',
        type: [
          'Get-Service W3SVC | Format-List Name, Status, StartType',
          'Get-WebBinding -Name "Default Web Site"',
        ],
        expect:
          'Stopped and Disabled for the second fault. For the third the service is running, and the binding says 8080.',
      },
    ],
    putItBack: [
      {
        on: 'The server',
        do: 'After the first fault.',
        type: ['Enable-NetFirewallRule -DisplayName "World Wide Web Services (HTTP Traffic-In)"'],
      },
      {
        on: 'The server',
        do: 'After the second.',
        type: ['Set-Service -Name W3SVC -StartupType Automatic', 'Start-Service -Name W3SVC'],
      },
      {
        on: 'The server',
        do: 'After the third.',
        type: [
          'Set-WebBinding -Name "Default Web Site" -BindingInformation "*:8080:" -PropertyName Port -Value 80',
        ],
      },
      {
        on: 'The visitor',
        do: 'Each time, finish by running the test that failed.',
        type: ['Test-NetConnection SERVER -Port 80'],
        expect: 'TcpTestSucceeded is True.',
      },
      {
        on: 'The server',
        do: 'When you’ve finished with all three, take the web server role off again. Restart the server if it asks you to.',
        type: ['Uninstall-WindowsFeature Web-Server -IncludeManagementTools'],
      },
    ],
  },

  sources: [
    {
      title: 'Resolve connectivity errors in SQL Server',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/sql/database-engine/connect/consistent-sql-network-connectivity-issue',
      checks: 'Testing the port with Test-NetConnection, and finding the port in use in the log',
    },
    {
      title: 'Determine if a firewall is blocking SQL Server, Microsoft SQL networking wiki',
      url: 'https://github.com/microsoft/CSS_SQL_Networking_Tools/wiki/Determine-if-a-Firewall-is-Blocking-SQL-Server',
      checks: 'A firewall doesn’t block a test made on the server itself',
    },
    {
      title: 'Disable stealth mode in Windows',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/windows-server/networking/disable-stealth-mode',
      checks: 'A port nobody is listening on gives no reply, like one that’s blocked',
    },
    {
      title: 'Configure SQL Server to listen on a specific TCP port',
      url: 'https://learn.microsoft.com/en-us/sql/database-engine/configure-windows/configure-a-server-to-listen-on-a-specific-tcp-port',
      checks: 'Where the port is set, and the default of 1433',
    },
    {
      title: 'Database engine events and errors',
      url: 'https://learn.microsoft.com/en-us/sql/relational-databases/errors-events/database-engine-events-and-errors-26000-to-27999',
      checks: 'The words and numbers of what SQL Server logs',
    },
    {
      title: 'New-NetFirewallRule',
      url: 'https://learn.microsoft.com/en-us/powershell/module/netsecurity/new-netfirewallrule',
      checks: 'A rule for one port and one address',
    },
    {
      title: 'Set-WebBinding',
      url: 'https://learn.microsoft.com/en-us/powershell/module/webadministration/set-webbinding',
      checks: 'The command that moves the lab’s site to another port',
    },
    {
      title: 'Set-Service',
      url: 'https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.management/set-service',
      checks: 'Start types, and what Disabled means',
    },
  ],
};
