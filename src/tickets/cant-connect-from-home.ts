import type { RuledOut, Ticket } from '../engine/contract';
import { need } from '../engine/need';
import { centreCA } from '../world/centre';
import { tryAndLog } from '../world/vpn';

/**
 * SPOILERS: this file holds the answers.
 *
 * A certificate has to pass three tests, and each round fails one. The world works out which
 * message and which code each fault gives, so neither is stored here.
 */

const VPN = 'vpn.centre.test';
const HOST = 'vpn01.centre.test';
const GATEWAY = '203.0.113.10';
const DNS = '10.20.0.10';
const LMS = 'lms.centre.test';
const LMS_IP = '10.20.4.32';
const ROOT = 'Cert:\\LocalMachine\\Root';

const portOpen: RuledOut = {
  says: 'The VPN server answers on port 443 from Elena’s house. Nothing on the way is blocking it.',
  facts: ['port-open'],
};
const accountFine: RuledOut = {
  says: 'Her account is on, and it isn’t locked. The laptop stops at the certificate, before it sends a password.',
  facts: ['account-ok'],
};
const serviceUp: RuledOut = {
  says: 'Something answered on port 443, and that’s the VPN service.',
  facts: ['port-open', 'service-running'],
};

export const ticket: Ticket = {
  id: 'cant-connect-from-home',
  number: 2,
  title: 'I can’t connect from home',
  group: 'reach',
  skills: ['VPN', 'Certificates', 'Windows servers'],
  caller: { name: 'Elena', role: 'Instructor, teaches from home' },
  again: 'It’s the VPN, I’m afraid. It won’t connect, and I’m teaching in forty minutes.',
  chainIntro: 'For Elena to work from home, each of these has to work',

  steps: [
    {
      id: 'online',
      label: 'Get online',
      term: 'Home internet',
      about:
        'Her laptop needs a working connection before anything else matters. At home that’s her own Wi-Fi, which isn’t yours to fix.',
      checks: [
        {
          id: 'other-site',
          label: 'Open a different site',
          action: { do: 'look', at: 'caller/browser/any-other-site' },
          why: 'If another site opens, the laptop, the Wi-Fi and her internet all work. That’s a whole step cleared in seconds.',
        },
        {
          id: 'other-vpn',
          label: 'Have Marcus try the VPN from his home',
          action: { do: 'look', at: 'other/vpn' },
          hint: 'Is it her laptop, or everyone’s?',
          why: 'He has a different laptop on a different network. If his fails too, look at what they share. If it works, look at what’s different about hers.',
        },
      ],
    },
    {
      id: 'dns',
      label: 'Find the VPN server',
      term: 'DNS',
      about:
        'The VPN server is the one at the centre that lets people in from outside. The laptop knows it by name, and looks the name up to get an address.',
      checks: [
        {
          id: 'lookup',
          label: 'Look up the VPN server’s name',
          action: { do: 'run', on: 'caller', command: `Resolve-DnsName ${VPN}` },
          why: 'Outside the centre, the laptop asks a public DNS server. The VPN name has to be known there, or nobody at home could find it.',
        },
        {
          id: 'settings',
          label: 'See which name the laptop connects to',
          action: {
            do: 'run',
            on: 'caller',
            command: 'Get-VpnConnection | Format-List Name, ServerAddress, TunnelType',
          },
          hint: 'Which name was the laptop told to use?',
          why: 'The name matters twice: for finding the server, and for checking that it’s the right one. A typing mistake here breaks both.',
        },
      ],
    },
    {
      id: 'port',
      label: 'Reach it',
      term: 'Port 443',
      about:
        'This VPN, called SSTP, runs over port 443 like any secure website. Home networks and hotels almost always let that through.',
      checks: [
        {
          id: 'port-test',
          label: 'Test port 443 on the VPN server',
          action: { do: 'run', on: 'caller', command: `Test-NetConnection ${VPN} -Port 443` },
          why: 'If the port answers from her laptop, no firewall is in the way and the server is there. You can stop thinking about the network.',
        },
        {
          id: 'service',
          label: 'Check the VPN service',
          action: { do: 'run', on: 'vpn01', command: 'Get-Service RemoteAccess' },
          why: 'RemoteAccess is the service behind Routing and Remote Access, the Windows VPN server. If it’s stopped, nobody gets in.',
        },
      ],
    },
    {
      id: 'certificate',
      label: 'Trust it',
      term: 'Certificate',
      about:
        'The server proves who it is with a certificate, and the laptop tests it first. Three tests matter most: it has to be made out to the name the laptop asked for, come from an issuer the laptop trusts, and be in date.',
      checks: [
        {
          id: 'connect',
          label: 'Try to connect, and read what it says',
          action: { do: 'look', at: 'caller/vpn' },
          why: 'Read all of it, however long it is. The wording says which test failed.',
        },
        {
          id: 'event-log',
          label: 'Read the event log',
          action: {
            do: 'run',
            on: 'caller',
            command:
              'Get-WinEvent -ProviderName RasClient -MaxEvents 1 | Format-List TimeCreated, Message',
          },
          hint: 'Where would Windows write down a failed connection, after the message is gone?',
          why: 'Windows logs every failed connection with a code. A code is exact, so you can look it up, and it’s still there after someone has closed the message.',
        },
        {
          id: 'certificate',
          label: 'Open the certificate the server shows',
          action: { do: 'look', at: `caller/certificate/${VPN}` },
          hint: 'What is the server using to prove who it is?',
          why: `It has everything those three tests need: a name, two dates and an issuer. On a real laptop, open https://${VPN} in a browser and select the icon beside the address. The page itself may be an error. You only want the certificate.`,
        },
        {
          id: 'roots',
          label: 'See which issuers the laptop trusts',
          action: {
            do: 'run',
            on: 'caller',
            command: `Get-ChildItem ${ROOT} | Format-Table Subject`,
          },
          hint: 'How does a laptop decide which issuers to believe?',
          why: 'Windows keeps a list called Trusted Root Certification Authorities. An issuer that isn’t on it means nothing to this computer, however good the certificate is.',
        },
        {
          id: 'change-list',
          label: 'Read the change list',
          action: { do: 'look', at: 'change list' },
          why: 'What changed lately is a lead. It isn’t proof, and “we’ve just replaced that” isn’t proof that it works.',
        },
      ],
    },
    {
      id: 'sign-in',
      label: 'Sign in',
      term: 'Account',
      about: 'Once the laptop trusts the server, it sends Elena’s name and password. Never before.',
      checks: [
        {
          id: 'account',
          label: 'Check Elena’s account',
          action: {
            do: 'run',
            on: 'dc01',
            command:
              'Get-ADUser elena -Properties LockedOut | Format-List Name, Enabled, LockedOut',
          },
          why: 'An account that’s locked or turned off stops one person and nobody else. It’s quick to rule out.',
        },
      ],
    },
    {
      id: 'inside',
      label: 'Reach the centre',
      term: 'Inside network',
      about: 'When she’s connected, the centre’s own sites and files open as if she were there.',
      checks: [
        {
          id: 'inside-site',
          label: 'Open the learning site at the centre',
          action: { do: 'look', at: `desk/browser/${LMS}` },
          why: 'If it opens for people at the centre, what she needs is there. Only her way in is broken.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'who',
      text: 'Is it only you, or other people working from home too?',
    },
    {
      id: 'when',
      text: 'When did it last connect?',
    },
    {
      id: 'message',
      text: 'What does it say when it fails?',
    },
    {
      id: 'changed',
      text: 'Is anything different about your laptop?',
    },
  ],

  facts: [
    {
      id: 'everyone-remote',
      note: 'Marcus can’t connect from home either',
      means: 'Two homes and two laptops, so look at what they share: the VPN server.',
    },
    {
      id: 'only-elena',
      note: 'Only Elena is stuck. Marcus connected this morning',
      means: 'The server works for someone, so look at what’s different about her laptop.',
    },
    {
      id: 'worked-yesterday',
      note: 'It worked yesterday afternoon',
      means: 'Something is different since then, even if nobody touched anything.',
    },
    {
      id: 'new-laptop',
      note: 'Elena’s laptop came yesterday, and isn’t fully set up yet',
      means: 'A new laptop has only what someone gave it. Ask what the old one had.',
    },
    {
      id: 'vpn-work',
      note: 'Sam did some work on the VPN server last week',
      means: 'That’s worth reading about. What changed is a lead, not yet a cause.',
    },

    {
      id: 'online',
      note: 'Other sites open on her laptop',
      means: 'Her laptop, her Wi-Fi and her internet all work. The trouble is further along.',
      unlike: ['Nothing opens on her laptop, so her internet is down'],
      when: [{ topic: 'site.opened', on: 'caller', site: 'any-other-site', ok: true }],
      shows: { step: 'online', state: 'working' },
    },
    {
      id: 'other-fails',
      note: 'The VPN fails on Marcus’s laptop too',
      means: 'It isn’t her laptop or her internet. Look at the server they both connect to.',
      highlight: 'Can’t connect',
      when: [{ topic: 'vpn.tried', on: 'other', ok: false }],
    },
    {
      id: 'other-works',
      note: 'The VPN works on Marcus’s laptop',
      means: 'The server lets him in, so its certificate is good enough for his laptop.',
      highlight: 'Connected',
      when: [{ topic: 'vpn.tried', on: 'other', ok: true }],
    },

    {
      id: 'name-found',
      note: `Her laptop finds the VPN server at ${GATEWAY}`,
      means: 'That’s the right address, so the name works.',
      unlike: ['Her laptop can’t find the VPN server’s address'],
      highlight: GATEWAY,
      when: [{ topic: 'dns.answer', on: 'caller', via: 'windows', name: VPN, address: GATEWAY }],
      shows: { step: 'dns', state: 'working' },
    },
    {
      id: 'host-found',
      note: `${HOST} leads to the same address`,
      means: 'It’s one server with two names. A certificate still has to match the one people use.',
      highlight: GATEWAY,
      when: [{ topic: 'dns.answer', on: 'caller', via: 'windows', name: HOST, address: GATEWAY }],
    },
    {
      id: 'connects-to',
      note: `Her laptop connects to ${VPN}`,
      means: 'So that’s the name the server’s certificate has to be made out to.',
      unlike: ['Her laptop connects to vpn01.centre.test', 'Her laptop is connected already'],
      highlight: VPN,
      when: [{ topic: 'vpn.settings', on: 'caller', server: VPN }],
    },

    {
      id: 'port-open',
      note: 'The VPN server answers on port 443',
      means:
        'Her home network lets it through, and something is listening at the other end. The firewall isn’t the problem.',
      unlike: ['Something blocks port 443 on the way to the VPN server'],
      highlight: 'True',
      when: [{ topic: 'tcp.test', on: 'caller', ip: GATEWAY, port: 443, ok: true }],
      shows: { step: 'port', state: 'working' },
    },
    {
      id: 'service-running',
      note: 'The VPN service is running',
      means: 'It’s there to answer. That doesn’t tell you whether laptops trust it.',
      unlike: ['The VPN service has stopped'],
      highlight: 'Running',
      when: [{ topic: 'service.read', on: 'vpn01', name: 'RemoteAccess', status: 'Running' }],
    },

    {
      id: 'says-certificate',
      note: 'The VPN’s message mentions a certificate',
      means:
        'That’s where it stops. Several things can be wrong with a certificate, and the message says which. Have her try again, and read all of it.',
    },
    {
      id: 'says-expired',
      note: 'Windows says a certificate isn’t within its validity period',
      means:
        'It’s the date test that failed. By the laptop’s clock, today isn’t between the certificate’s two dates.',
      highlight: 'not within its validity period',
      when: [{ topic: 'vpn.tried', on: 'caller', ok: false, why: 'expired' }],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'logged-expired',
      note: 'The event log’s code, -2146762495, means the certificate has run out, or isn’t valid yet',
      means:
        'That’s 0x800B0101 written as an ordinary number. Search for either one and you’ll find what it means.',
      highlight: '-2146762495',
      when: [{ topic: 'vpn.logged', on: 'caller', why: 'expired' }],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'says-untrusted',
      note: 'Windows says the certificate leads back to an issuer it doesn’t trust',
      means:
        'It’s the issuer test that failed. Windows follows a certificate back to the issuer it all started from, and calls that one the root.',
      highlight: 'not trusted by the trust provider',
      when: [{ topic: 'vpn.tried', on: 'caller', ok: false, why: 'untrusted' }],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'logged-untrusted',
      note: 'The event log’s code, -2146762487, means an issuer this computer doesn’t trust',
      means:
        'That’s 0x800B0109 written as an ordinary number. Search for either one and you’ll find what it means.',
      highlight: '-2146762487',
      when: [{ topic: 'vpn.logged', on: 'caller', why: 'untrusted' }],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'says-wrong-name',
      note: 'Windows says the certificate’s name doesn’t match',
      means:
        'It’s the name test that failed. The certificate is made out to some other name than the one the laptop asked for.',
      highlight: 'does not match the passed value',
      when: [{ topic: 'vpn.tried', on: 'caller', ok: false, why: 'wrong name' }],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'logged-wrong-name',
      note: 'The event log’s code, -2146762481, means a certificate made out to another name',
      means:
        'That’s 0x800B010F written as an ordinary number. Search for either one and you’ll find what it means.',
      highlight: '-2146762481',
      when: [{ topic: 'vpn.logged', on: 'caller', why: 'wrong name' }],
      shows: { step: 'certificate', state: 'broken' },
    },

    {
      id: 'cert-right-name',
      note: `The certificate is made out to ${VPN}`,
      means: 'First test, the name: it passes. That’s the name the laptop asked for.',
      when: [
        { topic: 'cert.shown', on: 'caller', name: true },
        { topic: 'cert.read', on: 'vpn01', name: VPN },
      ],
    },
    {
      id: 'cert-wrong-name',
      note: `The certificate is made out to ${HOST}, but people connect to ${VPN}`,
      means:
        'First test, the name: it fails. Both names lead to the same server, but the laptop only accepts the one it asked for. Windows’ own certificate window says nothing about it, because it isn’t told which name that was.',
      highlight: HOST,
      when: [
        { topic: 'cert.shown', on: 'caller', name: false },
        { topic: 'cert.read', on: 'vpn01', name: HOST },
      ],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'cert-known-issuer',
      note: 'The laptop trusts whoever issued the certificate',
      means: 'Second test, the issuer: it passes. The centre’s own issuer is on her laptop’s list.',
      when: [{ topic: 'cert.shown', on: 'caller', issuer: true }],
    },
    {
      id: 'cert-unknown-issuer',
      note: 'The laptop doesn’t trust whoever issued the certificate',
      means:
        'Second test, the issuer: it fails. That’s what Windows means by not enough information. The certificate may be perfectly good, but this laptop has never heard of who signed it.',
      highlight: 'It isn’t on the list',
      when: [{ topic: 'cert.shown', on: 'caller', issuer: false }],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'cert-in-date',
      note: 'The server’s certificate is in date',
      means: 'Third test, the dates: it passes. That says nothing about the other two.',
      when: [
        { topic: 'cert.shown', on: 'caller', dates: true },
        { topic: 'cert.read', on: 'vpn01', inDate: true },
      ],
    },
    {
      id: 'cert-expired',
      note: 'The server’s certificate ran out yesterday',
      means:
        'Third test, the dates: it fails. It ran out on the 9th, and today is the 10th. A wrong clock on one laptop wouldn’t stop Marcus’s as well.',
      highlight: '2026-03-09',
      when: [
        { topic: 'cert.shown', on: 'caller', dates: false },
        { topic: 'cert.read', on: 'vpn01', inDate: false },
      ],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'roots-there',
      note: 'The centre’s own issuer is on her laptop’s trusted list',
      means: 'So the laptop accepts certificates that the centre issues to its servers.',
      highlight: 'CN=Centre CA',
      when: [{ topic: 'cert.listed', on: 'caller', store: 'LocalMachine\\Root', there: true }],
    },
    {
      id: 'roots-missing',
      note: 'The centre’s own issuer isn’t on her laptop’s trusted list',
      means:
        'Nothing the centre issues will be believed here. Laptops normally get it when they join the domain.',
      when: [{ topic: 'cert.listed', on: 'caller', store: 'LocalMachine\\Root', there: false }],
      shows: { step: 'certificate', state: 'broken' },
    },
    {
      id: 'not-joined',
      note: 'Her laptop hasn’t joined the centre’s domain',
      means:
        'Joining is how a laptop gets the centre’s settings, including whose certificates to trust.',
      when: [{ topic: 'computer.domain', on: 'caller', joined: false }],
    },

    {
      id: 'nothing-changed',
      note: 'Nobody has changed the VPN server lately',
      means: 'Some things break because nobody touched them. They run out by themselves.',
      unlike: ['The VPN server was replaced on Friday'],
      when: [{ topic: 'document.read', id: 'change list', proves: 'quiet' }],
    },
    {
      id: 'sent-early',
      note: 'The replacement laptop was sent out before its setup was finished',
      means: 'Whatever the last setup steps would have given it is missing.',
      highlight: 'Still to do',
      unlike: ['The laptop was completely set up before it was sent'],
      when: [{ topic: 'document.read', id: 'change list', proves: 'laptop' }],
    },
    {
      id: 'just-renewed',
      note: 'The server’s certificate was replaced last week',
      means:
        'So the date should be fine. It’s tempting to stop there, but a new certificate has to pass every test, like any other.',
      highlight: 'new certificate',
      unlike: ['The VPN server hasn’t changed since April'],
      when: [{ topic: 'document.read', id: 'change list', proves: 'renewed' }],
    },

    {
      id: 'account-ok',
      note: 'Elena’s account is on, and it isn’t locked',
      means: 'Nothing is stopping her account. Her password hasn’t even been sent yet.',
      unlike: ['Elena’s account is locked', 'Elena’s account is switched off'],
      highlight: 'False',
      when: [{ topic: 'account.read', who: 'elena', ok: true }],
      shows: { step: 'sign-in', state: 'working' },
    },
    {
      id: 'inside-works',
      note: 'The learning site opens for people at the centre',
      means: 'What she needs is up. She just can’t get to it.',
      unlike: ['The learning site is down for everyone'],
      when: [{ topic: 'site.opened', on: 'desk', site: LMS, ok: true }],
      shows: { step: 'inside', state: 'working' },
    },
  ],

  decoys: [
    { id: 'home-blocks', label: 'Elena’s home network blocks the VPN' },
    { id: 'account-locked', label: 'Elena’s account is locked' },
    { id: 'service-stopped', label: 'The VPN service has stopped' },
  ],

  fixes: [
    {
      id: 'new-certificate',
      label: `Put in a new certificate made out to ${VPN}`,
      actions: [
        { do: 'set', thing: 'vpn01/certificates', control: 'request', to: VPN },
        { do: 'set', thing: 'vpn01/rras', control: 'certificate', to: VPN },
        { do: 'run', on: 'vpn01', command: 'Restart-Service RemoteAccess' },
      ],
      risk: 'The restart cuts off everyone who’s connected, so warn them first. On Windows Server 2025 it has been known to hang, so be ready to restart the whole server. Keep the old certificate until you’ve seen the new one work.',
      undo: 'Choose the old certificate again, and restart the service.',
    },
    {
      id: 'trust-issuer',
      label: 'Add the centre’s issuer to the laptop’s trusted list',
      actions: [
        {
          do: 'run',
          on: 'caller',
          command: `Import-Certificate -FilePath C:\\Temp\\CentreCA.cer -CertStoreLocation ${ROOT}`,
        },
      ],
      risk: 'The laptop will believe anything this issuer signs. Copy the file over yourself, and compare its thumbprint with a computer at the centre before you add it. You need to run this as administrator.',
      undo: 'Delete it from Trusted Root Certification Authorities.',
    },
    {
      id: 'trust-issuer-user',
      label: 'Add the centre’s issuer to Elena’s personal trusted list',
      actions: [
        {
          do: 'run',
          on: 'caller',
          command:
            'Import-Certificate -FilePath C:\\Temp\\CentreCA.cer -CertStoreLocation Cert:\\CurrentUser\\Root',
        },
      ],
      risk: 'It covers only what runs as Elena, not what Windows does for itself.',
      undo: 'Delete it from her own trusted list.',
    },
    {
      id: 'restart-service',
      label: 'Restart the VPN service',
      actions: [{ do: 'run', on: 'vpn01', command: 'Restart-Service RemoteAccess' }],
      risk: 'It cuts off everyone who’s connected. On Windows Server 2025 it has been known to hang, so be ready to restart the whole server.',
      undo: 'Nothing to undo. People have to connect again.',
    },
    {
      id: 'use-host-name',
      label: `Point Elena’s VPN connection at ${HOST}`,
      actions: [
        {
          do: 'run',
          on: 'caller',
          command: `Set-VpnConnection -Name "Centre VPN" -ServerAddress ${HOST}`,
        },
      ],
      risk: 'It changes one laptop. Everyone else’s stays as it is.',
      undo: `Set it back to ${VPN}.`,
      harm: 'It helps one laptop and nobody else, and it breaks again when the server is replaced. The certificate should match the name people use.',
    },
    {
      id: 'clock-back',
      label: 'Set the laptop’s clock back two days',
      actions: [{ do: 'set', thing: 'caller/clock', control: 'days back', to: '2' }],
      risk: 'Files, mail and logs on this laptop get the wrong date.',
      undo: 'Turn “Set time automatically” back on.',
      harm: 'It fools one laptop and fixes nothing. A wrong clock causes trouble of its own too: by default, signing in to the centre’s systems fails when a clock is more than five minutes out.',
    },
  ],

  healthy: {
    now: '2026-03-10T09:20',
    machines: {
      caller: {
        label: 'Elena’s laptop',
        host: 'LT-ELENA',
        ip: '192.168.1.23',
        dns: ['192.168.1.1'],
        away: true,
        user: 'elena',
        vpn: { name: 'Centre VPN', server: VPN },
        trustedRoots: [centreCA],
      },
      other: {
        label: 'Marcus’s laptop',
        host: 'LT-MARCUS',
        ip: '192.168.0.14',
        dns: ['192.168.0.1'],
        away: true,
        user: 'marcus',
        vpn: { name: 'Centre VPN', server: VPN },
        trustedRoots: [centreCA],
      },
      vpn01: {
        label: 'VPN server',
        host: 'VPN01',
        ip: GATEWAY,
        dns: [DNS],
        services: { RemoteAccess: 'Running' },
        trustedRoots: [centreCA],
        certificates: [
          {
            subject: `CN=${VPN}`,
            names: [VPN],
            issuer: centreCA.subject,
            notBefore: '2025-06-16T18:22:07',
            notAfter: '2027-06-16T18:22:07',
            thumbprint: 'A41D7E02C95B3F6810D2E8B7741C0F935AE6B21D',
          },
        ],
        vpnService: {
          chosen: 'A41D7E02C95B3F6810D2E8B7741C0F935AE6B21D',
          using: 'A41D7E02C95B3F6810D2E8B7741C0F935AE6B21D',
        },
      },
      dc01: {
        label: 'Domain controller',
        host: 'DC01',
        ip: '10.20.0.11',
        dns: [DNS],
        trustedRoots: [centreCA],
        accounts: {
          elena: { name: 'Elena', enabled: true, locked: false },
          marcus: { name: 'Marcus', enabled: true, locked: false },
        },
      },
      desk: {
        label: 'Dana’s laptop, at the centre',
        host: 'LT-DANA',
        ip: '10.20.8.51',
        dns: [DNS],
        trustedRoots: [centreCA],
      },
    },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: {
          [LMS]: { addresses: [LMS_IP], ttl: 3600 },
          [VPN]: { addresses: [GATEWAY], ttl: 3600 },
          [HOST]: { addresses: [GATEWAY], ttl: 3600 },
        },
      },
      '192.168.1.1': { label: 'UnKnown', records: {} },
      '192.168.0.1': { label: 'UnKnown', records: {} },
    },
    listeners: [
      { ip: GATEWAY, port: 443, label: 'VPN server' },
      { ip: LMS_IP, port: 443, label: 'Learning site', site: LMS },
    ],
    documents: {
      'change list': {
        title: 'Change list',
        proves: 'quiet',
        rows: [
          ['Friday 6 March', 'Learning site moved to a new server. Marcus'],
          ['Tuesday 3 March', 'Printer in Room 9 replaced. Sam'],
          ['VPN server', 'No changes since it was set up'],
        ],
      },
    },
  },

  shift: {
    place: 'vpn',
    asks: 'who',
    chases:
      'It’s only Elena. I’m sorry to chase. If it’s going to be a while, I’ll phone my students and tell them.',
    late: 'It’s Elena. My class has started without me. I’ve told them I’ll be there as soon as I can.',
  },

  goal: [
    {
      label: 'Connect the VPN on Elena’s laptop',
      why: 'That’s where it failed, so that’s where it has to work.',
      action: { do: 'look', at: 'caller/vpn' },
      expect: { topic: 'vpn.tried', on: 'caller', ok: true },
    },
    {
      label: 'Open the learning site on her laptop',
      why: 'Connecting is only the way in. She has a class to teach, so see that she can get to it.',
      action: { do: 'look', at: `caller/browser/${LMS}` },
      expect: { topic: 'site.opened', on: 'caller', site: LMS, ok: true },
    },
    {
      label: 'Connect the VPN on Marcus’s laptop',
      why: 'He uses the same server. A change that helps one person mustn’t break it for the rest.',
      action: { do: 'look', at: 'other/vpn' },
      expect: { topic: 'vpn.tried', on: 'other', ok: true },
    },
  ],

  causes: [
    {
      id: 'expired',
      round: 'guided',
      label: 'The VPN server’s certificate has expired',
      breaks: 'certificate',
      says: 'I’m sorry to bother you. The VPN won’t connect, and I’ve got a class at ten.',
      thanks: 'I’m in, and Marcus says he is too. Thank you, I’ll go and set up.',
      stuck: {
        many: 'some',
        by: 40,
        says: 'Nobody could connect from home, and Elena had a class in 40 minutes.',
      },
      answers: {
        who: {
          says: 'Marcus, our coordinator, is working from home as well, and he can’t get on either. I thought it was my internet.',
          facts: ['everyone-remote'],
        },
        when: {
          says: 'Yesterday. I was on until about four, and it was fine.',
          facts: ['worked-yesterday'],
        },
        message: {
          says: 'It’s rather long. Something about a certificate. I’m afraid I closed it.',
          facts: ['says-certificate'],
        },
        changed: { says: 'No, it’s the same one I’ve had all year.' },
      },
      change: (world) => {
        const [certificate] = need(world.machines?.vpn01, 'vpn01').certificates ?? [];
        Object.assign(need(certificate, 'its certificate'), {
          notBefore: '2024-03-09T18:22:07',
          notAfter: '2026-03-09T18:22:07',
        });
        tryAndLog(world, 'other', '2026-03-10T08:47:12');
        tryAndLog(world, 'caller', '2026-03-10T09:11:36');
      },
      path: [
        { check: 'other-site' },
        { mark: 'online', as: 'working' },
        { check: 'lookup' },
        { mark: 'dns', as: 'working' },
        { check: 'port-test' },
        { mark: 'port', as: 'working' },
        { check: 'event-log' },
        { check: 'certificate' },
        { mark: 'certificate', as: 'broken' },
      ],
      provenBy: [['cert-expired']],
      doubts: { 'cert-expired': 'What dates are on the certificate itself?' },
      notThese: {
        'untrusted-issuer': {
          says: 'The laptop does trust the issuer. It’s on the list.',
          facts: ['cert-known-issuer', 'roots-there'],
        },
        'wrong-name': {
          says: `The certificate is made out to ${VPN}, and that’s the name the laptop asks for.`,
          facts: ['cert-right-name'],
        },
        'home-blocks': portOpen,
        'account-locked': accountFine,
        'service-stopped': serviceUp,
      },
      solvedBy: [['new-certificate']],
      notYet: [
        {
          after: 'restart-service',
          says: 'The service came back with the same certificate, so nothing is different for the laptop.',
        },
      ],
      writeUp: {
        cause: `The VPN server’s certificate ran out yesterday evening, so every laptop outside the centre refused to connect to ${VPN}.`,
        fix: 'Requested a new certificate for the same name, chose it in Routing and Remote Access and restarted the VPN service. Elena and Marcus both got in.',
        prevent:
          'Set an alert for 30 days before any server certificate runs out, sent to the team and not to one person.',
        mention: [
          'The certificate was out of date',
          'The VPN service had to be told to use the new one',
          'A warning before the next one runs out',
        ],
      },
    },
    {
      id: 'untrusted-issuer',
      round: 'hints',
      label: 'Elena’s laptop doesn’t trust the certificate’s issuer',
      breaks: 'certificate',
      says: 'Sorry, it’s me again. I can’t get the VPN to connect, and I’m teaching at ten.',
      thanks: 'It’s connected. I’ll bring the laptop in on Thursday, so you can finish it off.',
      stuck: {
        many: 'some',
        by: 40,
        says: 'Elena couldn’t connect, and had a class in 40 minutes.',
      },
      answers: {
        who: {
          says: 'Just me, I think. Marcus, our coordinator, is working from home too, and he got on first thing.',
          facts: ['only-elena'],
        },
        when: {
          says: 'Not yet, on this one. My old laptop connected every day until it gave up last week.',
        },
        message: {
          says: 'It’s about a certificate, and a chain. I’m afraid that means nothing to me, so I closed it.',
          facts: ['says-certificate'],
        },
        changed: {
          says: 'It’s a whole new laptop. It came yesterday, and I set the VPN up myself from the instructions. Sam says there’s more to do on it when I’m next in.',
          facts: ['new-laptop'],
        },
      },
      change: (world) => {
        world.now = '2026-04-14T09:20';
        const [certificate] = need(world.machines?.vpn01, 'vpn01').certificates ?? [];
        Object.assign(need(certificate, 'its certificate'), {
          notBefore: '2026-03-10T09:31:44',
          notAfter: '2028-03-10T09:31:44',
        });
        Object.assign(need(world.machines?.caller, 'caller'), {
          label: 'Elena’s new laptop',
          host: 'LAPTOP-7QF2KD1',
          joined: false,
          trustedRoots: [],
        });
        Object.assign(need(world.documents?.['change list'], 'the change list'), {
          proves: 'laptop',
          rows: [
            ['Monday 13 April', 'Replacement laptop sent to Elena’s home. Sam'],
            ['Still to do on it', 'Join it to the domain, when she’s next at the centre'],
            ['Thursday 9 April', 'Printer in Room 9 replaced. Sam'],
            ['Tuesday 10 March', 'New certificate on the VPN server. Good until March 2028. Sam'],
          ],
        });
        tryAndLog(world, 'caller', '2026-04-14T09:11:36');
      },
      path: [
        { check: 'port-test' },
        { mark: 'port', as: 'working' },
        { check: 'certificate' },
        { check: 'roots' },
        { mark: 'certificate', as: 'broken' },
      ],
      provenBy: [
        ['cert-unknown-issuer'],
        ['roots-missing', 'says-untrusted'],
        ['roots-missing', 'logged-untrusted'],
        ['roots-missing', 'other-works'],
        ['roots-missing', 'only-elena'],
      ],
      doubts: {
        'cert-unknown-issuer': 'Which of the three tests does the certificate fail here?',
        'roots-missing': 'Who does this laptop trust to issue certificates?',
        'says-untrusted': 'What did the laptop object to when it tried to connect?',
        'logged-untrusted': 'What did the laptop object to when it tried to connect?',
        'other-works': 'How do you know the server’s certificate itself is good?',
        'only-elena': 'How do you know the server’s certificate itself is good?',
      },
      notThese: {
        expired: {
          says: 'The certificate is in date. It’s good until 2028.',
          facts: ['cert-in-date'],
        },
        'wrong-name': {
          says: `The certificate is made out to ${VPN}, and that’s the name the laptop asks for.`,
          facts: ['cert-right-name'],
        },
        'home-blocks': portOpen,
        'account-locked': accountFine,
        'service-stopped': serviceUp,
      },
      solvedBy: [['trust-issuer']],
      notYet: [
        {
          after: 'trust-issuer-user',
          says: 'It’s on her personal list now. The VPN is run by Windows itself, not by Elena, so it reads the computer’s list.',
        },
      ],
      writeUp: {
        cause:
          'Elena’s replacement laptop was sent out before it was fully set up. It hadn’t joined the domain, so it had never been given the centre’s own issuer and didn’t trust the VPN server’s certificate.',
        fix: 'Added the centre’s issuer to the computer’s Trusted Root list. She connected and opened the learning site. The laptop still has to join the domain, so that’s booked for Thursday.',
        prevent:
          'Add two lines to the laptop checklist, to do before one is sent out: join it to the domain, and connect the VPN once from outside.',
        mention: [
          'The certificate was fine. The laptop didn’t know its issuer',
          'It went on the computer’s list, not Elena’s own',
          'The laptop’s setup still has to be finished',
        ],
      },
    },
    {
      id: 'wrong-name',
      round: 'solo',
      label: 'The VPN server’s certificate is made out to a different name',
      breaks: 'certificate',
      says: 'I’m so sorry, it’s the VPN. It won’t connect, and my class is at ten.',
      thanks: 'That’s got it. I can see my course, and there’s time for a coffee.',
      stuck: {
        many: 'some',
        by: 40,
        says: 'Nobody could connect from home, and Elena had a class in 40 minutes.',
      },
      answers: {
        who: {
          says: 'Marcus, our coordinator, says his won’t connect either. It must be going around.',
          facts: ['everyone-remote'],
        },
        when: {
          says: 'Last Tuesday. I’ve been teaching at the centre since then, so I haven’t needed it.',
        },
        message: {
          says: 'Something about the certificate, and a value that was passed. I don’t think I passed it anything.',
          facts: ['says-certificate'],
        },
        changed: {
          says: 'Nothing on mine. Sam did say something about working on the VPN server last week.',
          facts: ['vpn-work'],
        },
      },
      change: (world) => {
        world.now = '2026-05-12T09:20';
        const server = need(world.machines?.vpn01, 'vpn01');
        const thumbprint = '5C09E7B3D1F24A86B07E91C3D8524FA60B7D3E98';
        server.certificates = [
          {
            subject: `CN=${HOST}`,
            names: [HOST],
            issuer: centreCA.subject,
            notBefore: '2026-05-06T17:35:20',
            notAfter: '2028-05-06T17:35:20',
            thumbprint,
          },
        ];
        server.vpnService = { chosen: thumbprint, using: thumbprint };
        Object.assign(need(world.documents?.['change list'], 'the change list'), {
          proves: 'renewed',
          rows: [
            ['Thursday 7 May', 'New lamp in the Room 4 projector. Marcus'],
            [
              'Wednesday 6 May',
              'VPN server rebuilt on Windows Server 2025, with a new certificate. Good until May 2028. Sam',
            ],
            ['Monday 13 April', 'Replacement laptop sent to Elena’s home. Sam'],
          ],
        });
        tryAndLog(world, 'other', '2026-05-12T08:47:12');
        tryAndLog(world, 'caller', '2026-05-12T09:11:36');
      },
      path: [
        { check: 'port-test' },
        { mark: 'port', as: 'working' },
        { check: 'certificate' },
        { mark: 'certificate', as: 'broken' },
      ],
      provenBy: [['cert-wrong-name']],
      doubts: {
        'cert-wrong-name': 'Which name is on the certificate, and which one do people use?',
      },
      notThese: {
        expired: {
          says: 'It was replaced last week, and it’s good until 2028. A date is only one of the things that can be wrong with a certificate.',
          facts: ['cert-in-date', 'just-renewed'],
        },
        'untrusted-issuer': {
          says: 'The laptop does trust the issuer. It’s on the list.',
          facts: ['cert-known-issuer', 'roots-there'],
        },
        'home-blocks': portOpen,
        'account-locked': accountFine,
        'service-stopped': serviceUp,
      },
      solvedBy: [['new-certificate']],
      writeUp: {
        cause: `When the VPN server was rebuilt last Wednesday, its new certificate was made out to the server’s own name, ${HOST}. People connect to ${VPN}, so their laptops refused it.`,
        fix: `Requested another certificate, made out to ${VPN}, chose it in Routing and Remote Access and restarted the service. Elena and Marcus both got in.`,
        prevent:
          'Write the exact name into the steps for replacing a certificate, and finish them with one connection from outside the centre.',
        mention: [
          'The name on the certificate wasn’t the name people use',
          'A new certificate still has to pass every test',
          'Testing from outside after a new certificate',
        ],
      },
    },
  ],

  lab: {
    title: 'Make a certificate fail each test',
    about:
      'You issue certificates of your own, give each one to a web server and watch the browser refuse it for a different reason. It leaves the VPN out, because setting one up takes longer than the lesson does. The tests are the same.',
    minutes: 40,
    tried: false,
    needs: [
      'One Windows Server virtual machine that you can throw away. The lab makes it trust an issuer you invent, so don’t use a computer you care about',
      'An administrator account on it',
    ],
    setUp: [
      {
        do: 'Open Windows PowerShell as administrator, and use that window throughout. Install the web server.',
        type: ['Install-WindowsFeature Web-Server -IncludeManagementTools'],
        expect: 'Success says True. http://localhost shows the IIS welcome page.',
      },
      {
        do: 'Make the names point at this server, by adding a line to its own address list.',
        type: [
          'Add-Content C:\\Windows\\System32\\drivers\\etc\\hosts "`n127.0.0.1 vpn.centre.test vpn01.centre.test"',
          'ping vpn.centre.test',
        ],
        expect: 'The replies come from 127.0.0.1.',
      },
      {
        do: 'Make an issuer, and save its public half to a file. CA=true marks it as one, so it’s allowed to sign others. Keep this window open, because later steps use $ca.',
        type: [
          "$ca = New-SelfSignedCertificate -Type Custom -Subject 'CN=Lab CA' -KeyUsage CertSign, CRLSign, DigitalSignature -TextExtension @('2.5.29.19={text}CA=true') -CertStoreLocation Cert:\\LocalMachine\\My",
          'Export-Certificate -Cert $ca -FilePath C:\\LabCA.cer',
        ],
        expect: 'The file C:\\LabCA.cer exists. You haven’t trusted it yet, and that’s on purpose.',
      },
      {
        do: 'Have it issue a good certificate, and one made out to the wrong name.',
        type: [
          "$good = New-SelfSignedCertificate -DnsName vpn.centre.test -FriendlyName 'Lab good' -Signer $ca -CertStoreLocation Cert:\\LocalMachine\\My",
          "$wrong = New-SelfSignedCertificate -DnsName vpn01.centre.test -FriendlyName 'Lab wrong name' -Signer $ca -CertStoreLocation Cert:\\LocalMachine\\My",
          'Get-ChildItem Cert:\\LocalMachine\\My | Format-List FriendlyName, DnsNameList, NotAfter',
        ],
        expect: 'The last command lists both, and the issuer.',
      },
    ],
    breakIt: [
      {
        do: 'The issuer test. Open IIS Manager, which runs the web server. On the left, open the server, then Sites, and select Default Web Site. On the right, under Actions, choose Bindings, then Add. Choose the type https, the port 443 and the certificate “Lab good”. Leave Host name empty. Then open https://vpn.centre.test in Edge.',
        type: ['inetmgr'],
        expect:
          'A warning page with NET::ERR_CERT_AUTHORITY_INVALID. Don’t choose to go on anyway, here or below. Edge may remember, and stop warning you.',
      },
      {
        do: 'Now trust the issuer. Then close every Edge window and open the page again.',
        type: [
          'Import-Certificate -FilePath C:\\LabCA.cer -CertStoreLocation Cert:\\LocalMachine\\Root',
        ],
        expect: 'The page opens with no warning. The certificate hasn’t changed. The computer has.',
      },
      {
        do: 'The name test. In Bindings, select the https line, then Edit, and choose “Lab wrong name”. Close every Edge window again, because an open one can keep its old connection, and open the page.',
        expect:
          'A warning page with NET::ERR_CERT_COMMON_NAME_INVALID. Then open https://vpn01.centre.test, and the same certificate is fine.',
      },
      {
        do: 'The date test. Issue a certificate that lasts five minutes, then edit the binding, choose “Lab short” and open https://vpn.centre.test straight away.',
        type: [
          "$short = New-SelfSignedCertificate -DnsName vpn.centre.test -FriendlyName 'Lab short' -Signer $ca -NotAfter (Get-Date).AddMinutes(5) -CertStoreLocation Cert:\\LocalMachine\\My",
        ],
        expect: 'The page opens with no warning.',
      },
      {
        do: 'Leave everything alone for five minutes. Then close every Edge window and open the page again.',
        expect:
          'A warning page with NET::ERR_CERT_DATE_INVALID. Nobody touched the server, and it broke anyway.',
      },
    ],
    findIt: [
      {
        do: 'Open the computer’s certificates, then Personal, then Certificates. There are four, and the Friendly Name column on the right tells them apart. Double-click each one, and read the General tab.',
        type: ['certlm.msc'],
        expect:
          'The one that ran out says so at the top. The one with the wrong name looks perfect: this window doesn’t know which name people type, so it can’t warn you.',
      },
      {
        do: 'Turn the VPN’s codes into words. The event log writes the same codes as ordinary numbers.',
        type: [
          'certutil -error 0x800B0101',
          'certutil -error 0x800B0109',
          'certutil -error 0x800B010F',
        ],
        expect: 'Each prints the code both ways, its name and its message. Match each to a test.',
      },
    ],
    putItBack: [
      {
        do: 'In IIS Manager, remove the https binding. Delete C:\\LabCA.cer. Then open the address list from the same PowerShell window, delete the line you added and save it.',
        type: ['notepad C:\\Windows\\System32\\drivers\\etc\\hosts'],
      },
      {
        do: 'Delete everything “Lab CA” issued, from each place it can be: trusted roots, intermediate issuers and the computer’s own certificates. Or delete the virtual machine, which is quicker and surer.',
        type: [
          "Get-ChildItem Cert:\\LocalMachine\\Root, Cert:\\LocalMachine\\CA, Cert:\\LocalMachine\\My | Where-Object Issuer -eq 'CN=Lab CA' | Remove-Item",
        ],
        expect: 'Run it again without the last part, | Remove-Item, and it finds nothing.',
      },
    ],
  },

  sources: [
    {
      title: 'How to debug SSTP specific connection failures, Microsoft RRAS team',
      url: 'https://learn.microsoft.com/en-us/archive/blogs/rrasblog/how-to-debug-sstp-specific-connection-failures',
      checks: 'What each of the three codes means, and which certificate stores matter',
    },
    {
      title: 'COM error codes, security and setup',
      url: 'https://learn.microsoft.com/en-us/windows/win32/com/com-error-codes-4',
      checks: 'The exact words for each code',
    },
    {
      title: 'How SSTP based VPN connection works',
      url: 'https://learn.microsoft.com/en-us/archive/blogs/rrasblog/how-sstp-based-vpn-connection-works',
      checks: 'The certificate is checked before anyone signs in',
    },
    {
      title: 'Event ID 20227, RAS connection establishment',
      url: 'https://learn.microsoft.com/en-us/previous-versions/windows/it-pro/windows-server-2008-r2-and-2008/cc733854(v=ws.10)',
      checks: 'Where a failed connection is logged, and how it reads',
    },
    {
      title: 'Always On VPN SSTP certificate renewal, Richard Hicks',
      url: 'https://directaccess.richardhicks.com/2022/02/10/always-on-vpn-sstp-certificate-renewal',
      checks: 'Choosing the new certificate, and restarting the service',
    },
    {
      title: 'Set-VpnConnection',
      url: 'https://learn.microsoft.com/en-us/powershell/module/vpnclient/set-vpnconnection',
      checks: 'Changing the server a connection uses',
    },
  ],
};
