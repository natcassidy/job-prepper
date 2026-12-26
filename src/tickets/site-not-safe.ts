import type { RuledOut, Ticket } from '../engine/contract';
import { need } from '../engine/need';
import { centreCA, issuingCA } from '../world/centre';

/**
 * SPOILERS: this file holds the answers.
 *
 * The browser runs the tests from ticket 2 and names the one that failed. The world works out the
 * code from the certificates, so a code can't disagree with what the certificate says.
 */

const SITE = 'lms.centre.test';
const LMS = '10.20.4.32';
const DNS = '10.20.0.10';
const EMAIL = 'welcome email';
const ISSUING = issuingCA.subject;
const ROOT = centreCA.subject;

const old = {
  subject: `CN=${SITE}`,
  names: [SITE],
  issuer: ISSUING,
  notBefore: '2025-07-14T17:20:31',
  notAfter: '2026-07-14T17:20:31',
  thumbprint: '6C1F0B7E93A25D48E0B6F4127CD5389A41E7D05B',
};
const renewed = {
  ...old,
  notBefore: '2026-07-10T10:05:12',
  notAfter: '2027-07-10T10:05:12',
  thumbprint: 'D43A8F5512C96E07B1F2380DA7E46C9B05D3817F',
};

const install = (on: string) => ({
  do: 'run' as const,
  on,
  command:
    'Import-Certificate -FilePath C:\\Temp\\CentreIssuingCA.cer -CertStoreLocation Cert:\\LocalMachine\\CA',
});

const rightName: RuledOut = {
  says: 'The link has the site’s full name in it, and the certificate is made out to that name.',
  facts: ['name-right'],
};
const inDate: RuledOut = {
  says: 'The certificate the site shows is in date. So an old one isn’t the problem.',
  facts: ['in-date', 'full-name-works'],
};
const nothingMissing: RuledOut = {
  says: 'The laptop can follow the certificate all the way back to Centre CA, so a gap isn’t what caused this warning.',
  facts: ['path-whole', 'full-name-works'],
};
const trusted: RuledOut = {
  says: 'Centre CA is on the laptop’s list of issuers it trusts.',
  facts: ['root-there', 'top-trusted'],
};
const clockRight: RuledOut = {
  says: 'The laptop has the right date and time.',
  facts: ['clock-right'],
};

export const ticket: Ticket = {
  id: 'site-not-safe',
  number: 7,
  title: 'It says the site isn’t safe',
  group: 'sign-in',
  skills: ['Certificates', 'Windows servers'],
  caller: { name: 'Marcus', role: 'Course coordinator' },
  again: 'It’s that warning again, on the learning site. Do I carry on, or do I wait?',
  chainIntro: 'For a browser to trust the site, each of these has to hold',

  steps: [
    {
      id: 'reach',
      label: 'Get to the server',
      term: 'Connection',
      about:
        'The browser finds the site’s address and connects to its server. Only then does the server show a certificate, and the browser tests it.',
      checks: [
        {
          id: 'open-link',
          label: 'Open the link in the welcome email',
          action: { do: 'look', at: `caller/link/${EMAIL}` },
          hint: 'What does the browser itself say?',
          why: 'Do what the caller does, on the caller’s computer. The heading is the same for most certificate problems. The code, and the text about the server, say which one.',
        },
        {
          id: 'server-list',
          label: 'Open the server list',
          action: { do: 'look', at: 'server list' },
          why: 'It has the site’s real address, and says how its server is looked after.',
        },
        {
          id: 'change-list',
          label: 'Read the change list',
          action: { do: 'look', at: 'change list' },
          why: 'A site that was fine and now isn’t has usually been changed, or has reached a date. The list is a lead, not proof.',
        },
      ],
    },
    {
      id: 'root',
      label: 'Come from someone trusted',
      term: 'Trusted root',
      about:
        'The computer keeps a short list of issuers it believes. Every certificate has to lead back to one of them.',
      checks: [
        {
          id: 'certificate',
          label: 'Open the certificate the site shows',
          action: { do: 'look', at: `caller/certificate/${EMAIL}` },
          hint: 'What is the site using to prove who it is?',
          why: 'It has all the browser tested: a name, two dates and an issuer. This is Windows’ own view of it. In a real browser, select “Not secure” beside the address, then the certificate. To see it like this, export it from Details and open the file.',
        },
        {
          id: 'roots',
          label: 'See which issuers the laptop trusts',
          action: {
            do: 'run',
            on: 'caller',
            command: 'Get-ChildItem Cert:\\LocalMachine\\Root | Format-Table Subject',
          },
          why: 'Centre CA vouches for everything the centre issues. If a laptop has never been given it, it believes none of the centre’s sites.',
        },
      ],
    },
    {
      id: 'between',
      label: 'Have nothing missing in between',
      term: 'Intermediate certificate',
      about:
        'Centre CA doesn’t sign the site’s certificate itself. It signs for Centre Issuing CA, and that one signs for sites, so the browser needs the certificate in the middle to join the two.',
      checks: [
        {
          id: 'server-between',
          label: 'See which in-between certificates the server has',
          action: {
            do: 'run',
            on: 'lms01',
            command: 'Get-ChildItem Cert:\\LocalMachine\\CA | Format-List Subject, Issuer',
          },
          hint: 'Who has to hand the browser the certificate in the middle?',
          why: 'A server should send the ones in between along with its own. Windows takes them from this list, called Intermediate Certification Authorities, so it can’t send what isn’t there.',
        },
        {
          id: 'dana',
          label: 'Open the site on Dana’s laptop',
          action: { do: 'look', at: `other/browser/${SITE}` },
          hint: 'Does every computer get the warning?',
          why: 'It’s one of the centre’s laptops, set up like all the others. If it gets the warning too, look at the site. If it doesn’t, look at what’s different.',
        },
        {
          id: 'dana-between',
          label: 'See which ones Dana’s laptop has',
          action: {
            do: 'run',
            on: 'other',
            command: 'Get-ChildItem Cert:\\LocalMachine\\CA | Format-List Subject, Issuer',
          },
          why: 'A computer that already has the one in the middle doesn’t need to be sent it. That’s how a site can work on one laptop and fail on the next.',
        },
      ],
    },
    {
      id: 'name',
      label: 'Have the right name',
      term: 'Name',
      about:
        'The certificate lists the names it’s good for. The name in the address bar has to match one of them, even when both names lead to the same server.',
      checks: [
        {
          id: 'full-name',
          label: 'Type the site’s full address instead',
          action: { do: 'look', at: `caller/browser/${SITE}` },
          hint: 'Does the link itself have anything to do with it?',
          why: 'It’s the same laptop and the same server, by its full name. If this opens and the link doesn’t, the address in the link is what’s different.',
        },
      ],
    },
    {
      id: 'date',
      label: 'Be in date',
      term: 'Dates',
      about:
        'A certificate has a first day and a last day. The browser compares them with today’s date, which it mostly takes from the computer’s clock.',
      checks: [
        {
          id: 'server-certificates',
          label: 'List the certificates on the web server',
          action: {
            do: 'run',
            on: 'lms01',
            command:
              'Get-ChildItem Cert:\\LocalMachine\\My | Format-List DnsNameList, NotAfter, Thumbprint',
          },
          hint: 'What does the server have, apart from the one it shows?',
          why: 'A server can hold several certificates and show only one of them. The list shows what it has. It doesn’t say which one the site uses.',
        },
        {
          id: 'binding',
          label: 'See which certificate the site is set to use',
          action: { do: 'run', on: 'lms01', command: 'netsh http show sslcert' },
          hint: 'Which one was the site told to use?',
          why: 'Each site on port 443 is tied to one certificate, by its thumbprint. That’s called a binding. The hash here is that certificate’s thumbprint. The first four characters are enough to tell two apart, and capitals don’t matter.',
        },
        {
          id: 'clock',
          label: 'Check the laptop’s clock',
          action: { do: 'run', on: 'caller', command: 'Get-Date' },
          why: 'A clock that’s badly wrong can make a good certificate look out of date. Browsers often notice and say so. It’s quick to rule out.',
        },
      ],
    },
  ],

  questions: [
    {
      id: 'waited',
      text: 'Please don’t go past the warning yet. Have you already?',
      why: 'It’s the only thing that would stop a fake copy of the site from getting someone’s password. Nobody should go past it until you know why it’s there.',
    },
    {
      id: 'who',
      text: 'Is it only you, or other people too?',
      why: 'If it’s everyone, look at the site. If it’s some people, find out what they have in common.',
    },
    {
      id: 'how',
      text: 'How do you get to the site?',
      why: 'A link, a bookmark and a typed address can all be slightly different. The browser tests the exact one that was used.',
    },
    {
      id: 'when',
      text: 'When did it start?',
      why: 'It gives you a date to look for, in the change list and on the certificate.',
    },
    {
      id: 'laptop',
      text: 'Is it one of the centre’s laptops?',
      why: 'The centre’s computers are given things without anyone noticing. Other people’s only have what someone put on them.',
    },
  ],

  facts: [
    {
      id: 'stopped',
      note: 'Marcus hasn’t gone past the warning',
      means:
        'Good. If this were a fake copy of the site, the next thing he typed would have been his password.',
    },
    {
      id: 'everyone',
      note: 'Everyone gets the warning',
      means: 'So it isn’t one laptop or one link. Look at the site itself.',
    },
    {
      id: 'some',
      note: 'Some people get the warning, and others don’t',
      means:
        'The site works for someone, so find what’s different: how they get there, or the computer they use.',
    },
    {
      id: 'uses-link',
      note: 'Marcus uses the link in the welcome email',
      means: 'Then test that link, not the address you’d type yourself. They may not be the same.',
    },
    {
      id: 'new-link',
      note: 'The welcome email went out yesterday, for the first time this year',
      means: 'So nobody has used that link for a while.',
    },
    {
      id: 'fine-yesterday',
      note: 'The site was fine yesterday afternoon',
      means: 'Something is different since then, even if nobody touched anything.',
    },
    {
      id: 'since-weekend',
      note: 'The warnings started after the weekend',
      means: 'Find out what was done on Saturday or Sunday.',
    },
    {
      id: 'centre-laptop',
      note: 'Marcus is on one of the centre’s laptops',
      means: 'It has whatever the centre gives its own computers.',
    },
    {
      id: 'own-laptop',
      note: 'Marcus is on his own laptop, not one of the centre’s',
      means: 'It only has what someone put on it. The centre’s own laptops may have more.',
    },

    {
      id: 'answered',
      note: 'The server answers, and shows the browser a certificate',
      means:
        'So the address was found and the network works. A warning about a certificate can only come after that.',
      when: [{ topic: 'site.opened', on: 'caller', answered: true }],
      shows: { step: 'reach', state: 'working' },
    },
    {
      id: 'code-name',
      note: 'The browser stops at COMMON_NAME_INVALID',
      means:
        'It’s the name test that failed. The line above the code says it in full: the certificate is for a different name from the one in the address.',
      highlight: 'COMMON_NAME_INVALID',
      when: [{ topic: 'site.opened', on: 'caller', error: 'COMMON_NAME_INVALID' }],
      shows: { step: 'name', state: 'broken' },
    },
    {
      id: 'code-date',
      note: 'The browser stops at DATE_INVALID',
      means:
        'It’s the date test that failed. The issuer and the name passed, because the browser reports those first.',
      highlight: 'DATE_INVALID',
      when: [{ topic: 'site.opened', on: 'caller', error: 'DATE_INVALID' }],
      shows: { step: 'date', state: 'broken' },
    },
    {
      id: 'code-authority',
      note: 'The browser stops at AUTHORITY_INVALID',
      means:
        'It couldn’t get from this certificate back to an issuer the laptop trusts. Either the last one isn’t trusted, or something is missing on the way there.',
      highlight: 'AUTHORITY_INVALID',
      when: [{ topic: 'site.opened', on: 'caller', error: 'AUTHORITY_INVALID' }],
    },
    {
      id: 'full-name-works',
      note: `Typed as ${SITE}, the site opens with no warning`,
      means: 'So by that name the certificate passes every test, on this laptop.',
      highlight: 'The page opens',
      when: [{ topic: 'site.opened', on: 'caller', site: SITE, typed: true, ok: true }],
    },
    {
      id: 'only-the-name',
      note: 'The same laptop trusts the site by its full name, and not by the name in the link',
      means: 'It’s one server with one certificate. Only the address is different.',
      from: ['code-name', 'full-name-works'],
      shows: { step: 'name', state: 'broken' },
    },
    {
      id: 'dana-fine',
      note: 'The site opens with no warning on Dana’s laptop',
      means:
        '“It works on mine” proves something about that laptop. It doesn’t prove that the site is set up properly.',
      highlight: 'The page opens',
      when: [{ topic: 'site.opened', on: 'other', site: SITE, ok: true }],
    },
    {
      id: 'dana-too',
      note: 'Dana’s laptop gets the same warning',
      means: 'So it isn’t Marcus’s laptop. It’s the site.',
      highlight: 'DATE_INVALID',
      when: [{ topic: 'site.opened', on: 'other', error: 'DATE_INVALID' }],
    },

    {
      id: 'name-right',
      note: `The certificate is made out to ${SITE}, the name in the link`,
      means: 'The name test passes.',
      when: [{ topic: 'cert.shown', on: 'caller', name: true }],
      shows: { step: 'name', state: 'working' },
    },
    {
      id: 'name-wrong',
      note: `The certificate is made out to ${SITE}. The link only says lms`,
      means:
        'Inside the centre both names lead to the same server. The browser doesn’t care where a name leads. It wants the one in the address bar to be on the certificate.',
      highlight: SITE,
      when: [{ topic: 'cert.shown', on: 'caller', name: false }],
      shows: { step: 'name', state: 'broken' },
    },
    {
      id: 'in-date',
      note: 'The certificate the site shows is in date',
      means: 'The date test passes.',
      when: [{ topic: 'cert.shown', on: 'caller', dates: true }],
      shows: { step: 'date', state: 'working' },
    },
    {
      id: 'ran-out',
      note: 'The certificate the site shows ran out yesterday',
      means:
        'It was good until the 14th, and today is the 15th. That’s all it takes: nobody has to change anything.',
      highlight: '2026-07-14',
      when: [{ topic: 'cert.shown', on: 'caller', dates: false }],
      shows: { step: 'date', state: 'broken' },
    },
    {
      id: 'top-trusted',
      note: 'The certificate leads to Centre CA, and the laptop trusts that',
      means:
        'The issuer at the top is one this laptop believes, so the first half of that test passes.',
      highlight: 'on the list of issuers it trusts',
      when: [{ topic: 'cert.shown', on: 'caller', issuer: true }],
      shows: { step: 'root', state: 'working' },
    },
    {
      id: 'path-whole',
      note: 'The laptop found every certificate between the site’s and Centre CA',
      means: 'Nothing is missing on the way, on this laptop. It may have had some of them already.',
      highlight: 'It leads back to Centre CA',
      when: [{ topic: 'cert.shown', on: 'caller', issuer: true }],
      shows: { step: 'between', state: 'working' },
    },
    {
      id: 'issuer-lost',
      note: 'The laptop can’t find who issued the site’s certificate',
      means:
        'The certificate says Centre Issuing CA signed it. The laptop has no certificate for that one, so it can’t see who vouches for it.',
      highlight: 'could not be found',
      when: [{ topic: 'cert.shown', on: 'caller', issuer: false }],
      shows: { step: 'between', state: 'broken' },
    },

    {
      id: 'root-there',
      note: 'The laptop trusts Centre CA, the issuer at the top',
      means: 'So the laptop believes anything that leads back to it.',
      highlight: ROOT,
      when: [
        {
          topic: 'cert.listed',
          on: 'caller',
          store: 'LocalMachine\\Root',
          issuer: ROOT,
          there: true,
        },
      ],
      shows: { step: 'root', state: 'working' },
    },
    {
      id: 'server-in-date',
      note: 'The web server has a certificate for the site that’s in date',
      means: 'So there is a good one. Whether the site uses it is a separate question.',
      when: [{ topic: 'cert.read', on: 'lms01', name: SITE, inDate: true }],
    },
    {
      id: 'unused',
      note: 'The site shows a certificate that ran out, while a good one sits on the server',
      means:
        'Someone renewed it. Putting a new certificate on a server doesn’t make a site use it, unless that’s been set up to happen.',
      from: ['ran-out', 'server-in-date'],
      shows: { step: 'date', state: 'broken' },
    },
    {
      id: 'uses-old',
      note: 'The site is set to use the certificate that ran out',
      means:
        'The hash is the thumbprint of the one that ended on the 14th. The site goes on using it until someone picks another.',
      highlight: old.thumbprint.toLowerCase(),
      when: [{ topic: 'site.binding', on: 'lms01', inDate: false }],
      shows: { step: 'date', state: 'broken' },
    },
    {
      id: 'uses-good',
      note: 'The site is set to use the certificate that’s in date',
      means: 'The hash is that certificate’s thumbprint, so the site and the server agree.',
      when: [{ topic: 'site.binding', on: 'lms01', inDate: true }],
      shows: { step: 'date', state: 'working' },
    },
    {
      id: 'clock-right',
      note: 'The laptop has the right date and time',
      means: 'So it isn’t misjudging the dates.',
      when: [{ topic: 'clock.read', on: 'caller', right: true }],
    },
    {
      id: 'server-has',
      note: 'The web server has Centre Issuing CA’s certificate',
      means: 'So it can send it along with its own, as a server should.',
      highlight: ISSUING,
      when: [
        {
          topic: 'cert.listed',
          on: 'lms01',
          store: 'LocalMachine\\CA',
          issuer: ISSUING,
          there: true,
        },
      ],
      shows: { step: 'between', state: 'working' },
    },
    {
      id: 'server-lacks',
      note: 'The web server doesn’t have Centre Issuing CA’s certificate',
      means:
        'So it can’t send it. Some browsers fetch a missing one from a web address in the certificate, but the centre’s certificates don’t give one. Without it there’s no way from the site to Centre CA.',
      when: [
        {
          topic: 'cert.listed',
          on: 'lms01',
          store: 'LocalMachine\\CA',
          issuer: ISSUING,
          there: false,
        },
      ],
      shows: { step: 'between', state: 'broken' },
    },
    {
      id: 'laptop-lacks',
      note: 'The laptop doesn’t have Centre Issuing CA’s certificate',
      means:
        'That’s normal for a computer that isn’t in the centre’s domain. It has to be sent one, so look at whoever should send it.',
      when: [
        {
          topic: 'cert.listed',
          on: 'caller',
          store: 'LocalMachine\\CA',
          issuer: ISSUING,
          there: false,
        },
      ],
    },
    {
      id: 'dana-has',
      note: 'Dana’s laptop has Centre Issuing CA’s certificate already',
      means:
        'The centre’s domain hands it to its own computers. So they can fill a gap that nobody else can, and never notice there was one.',
      highlight: ISSUING,
      when: [
        {
          topic: 'cert.listed',
          on: 'other',
          store: 'LocalMachine\\CA',
          issuer: ISSUING,
          there: true,
        },
      ],
    },

    {
      id: 'full-address',
      note: `The site’s address is ${SITE}`,
      means: 'That’s the name to compare everything else with.',
      highlight: SITE,
      when: [{ topic: 'document.read', id: 'server list' }],
    },
    {
      id: 'email-rewritten',
      note: 'The welcome email was put back into use yesterday',
      means: 'It’s last year’s. What was good enough then may not be now.',
      highlight: 'Last year’s',
      when: [{ topic: 'document.read', id: 'change list', proves: 'email' }],
    },
    {
      id: 'renewed',
      note: 'The site’s certificate was renewed on Friday',
      means: 'Renewed means there’s a new one. Check that it’s the one people get.',
      highlight: 'Installed on lms01',
      when: [{ topic: 'document.read', id: 'change list', proves: 'renewed' }],
    },
    {
      id: 'moved',
      note: 'The learning site was moved to a new server on Saturday',
      means: 'Everything the old server had needs to be on the new one. Check what was copied.',
      highlight: 'moved to a new server',
      when: [{ topic: 'document.read', id: 'change list', proves: 'moved' }],
    },
  ],

  decoys: [
    { id: 'never-renewed', label: 'The site’s certificate ran out, and nobody got a new one' },
    { id: 'no-root', label: 'The laptop doesn’t trust the centre’s own issuer' },
    { id: 'clock', label: 'The laptop’s clock is wrong' },
  ],

  fixes: [
    {
      id: 'fix-link',
      label: 'Put the site’s full address in the welcome email, and send it again',
      actions: [{ do: 'set', thing: `link/${EMAIL}`, control: 'address', to: SITE }],
      risk: 'Very little. People who saved the old link still have it, so tell them it’s changed.',
      undo: 'Put the old link back.',
    },
    {
      id: 'use-newest',
      label: 'Set the site to use the newest certificate on its server',
      actions: [{ do: 'set', thing: 'lms01/site', control: 'certificate', to: 'latest' }],
      risk: 'Everyone gets the certificate you choose, so check its name and dates before you save. People who are on the site may have to load the page again.',
      undo: 'Choose the other certificate again, in the same place.',
    },
    {
      id: 'give-server',
      label: 'Put the in-between certificate on the web server',
      actions: [install('lms01')],
      risk: 'Very little: it adds one public certificate. The server may go on sending the old set for a while. If it does, choose the site’s certificate again in IIS Manager, or restart the server when nobody needs it.',
      undo: 'Remove Centre Issuing CA from the same list.',
    },
    {
      id: 'give-laptop',
      label: 'Put the in-between certificate on Marcus’s laptop',
      actions: [install('caller')],
      risk: 'It does no harm, but it only helps one laptop. The next person still gets the warning.',
      undo: 'Remove Centre Issuing CA from the same list.',
    },
    {
      id: 'another-new',
      label: 'Get another new certificate for the site',
      actions: [{ do: 'set', thing: 'lms01/certificates', control: 'request', to: SITE }],
      risk: 'It leaves one more certificate on the server for the next person to wonder about.',
      undo: 'Remove the new certificate, and have its issuer withdraw it.',
    },
    {
      id: 'click-through',
      label: 'Tell people to select Advanced, and carry on',
      actions: [
        {
          do: 'set',
          thing: `link/${EMAIL}`,
          control: 'advice',
          to: 'If you see a warning, select Advanced, then Proceed.',
        },
      ],
      risk: 'The warning is still there, and so is whatever caused it.',
      undo: 'Take the advice out, and tell everyone who read it.',
      harm: 'It teaches people to ignore the one warning that would catch a fake copy of the site. Then they type their password into it.',
    },
  ],

  healthy: {
    now: '2026-06-02T09:10',
    machines: {
      caller: {
        label: 'Marcus’s laptop',
        host: 'LT-MARCUS',
        ip: '10.20.8.70',
        dns: [DNS],
        trustedRoots: [centreCA],
        intermediates: [issuingCA],
      },
      other: {
        label: 'Dana’s laptop',
        host: 'LT-DANA',
        ip: '10.20.8.51',
        dns: [DNS],
        trustedRoots: [centreCA],
        intermediates: [issuingCA],
      },
      elena: {
        label: 'Elena’s own laptop',
        host: 'ELENA-HOME',
        ip: '10.20.8.93',
        dns: [DNS],
        joined: false,
        trustedRoots: [centreCA],
      },
      lms01: {
        label: 'Learning site server',
        host: 'LMS01',
        ip: LMS,
        dns: [DNS],
        joined: false,
        trustedRoots: [centreCA],
        intermediates: [issuingCA],
        services: { W3SVC: 'Running' },
        certificates: [old],
        webCertificate: old.thumbprint,
      },
    },
    dnsServers: {
      [DNS]: {
        label: 'dns01.centre.test',
        records: { [SITE]: { addresses: [LMS], ttl: 3600 } },
      },
    },
    listeners: [{ ip: LMS, port: 443, label: 'Learning site', site: SITE }],
    links: { [EMAIL]: { label: 'The welcome email', host: SITE } },
    documents: {
      'server list': {
        title: 'Server list',
        rows: [
          ['Learning site', `https://${SITE}, on lms01, ${LMS}`],
          [
            'Looked after',
            'By hand. It hasn’t joined the centre’s Windows domain, so nothing is put on it for you',
          ],
        ],
      },
      'change list': { title: 'Change list', rows: [] },
    },
  },

  shift: {
    place: 'learning site',
    asks: 'who',
    chases:
      'It’s Marcus. I’ve told people not to click past it, so they’re waiting for me to say when.',
  },

  goal: [
    {
      label: 'Open the link on Marcus’s laptop',
      why: 'That’s what he does, and it’s what failed.',
      action: { do: 'look', at: `caller/link/${EMAIL}` },
      expect: { topic: 'site.opened', on: 'caller', link: EMAIL, ok: true },
    },
    {
      label: 'Open the link on Elena’s own laptop',
      why: 'Elena got the warning too. Her laptop trusts Centre CA, but it isn’t in the centre’s domain.',
      action: { do: 'look', at: `elena/link/${EMAIL}` },
      expect: { topic: 'site.opened', on: 'elena', link: EMAIL, ok: true },
    },
  ],

  causes: [
    {
      id: 'short-name',
      round: 'guided',
      label: 'The link uses a name that isn’t on the site’s certificate',
      breaks: 'name',
      says: 'The browser says the learning site isn’t safe. Should I just click through?',
      thanks: 'That opens straight away. I’ll send everyone the new link.',
      stuck: {
        many: 'some',
        by: 0,
        says: 'Anyone who used the link in the welcome email got the warning. People with a bookmark didn’t.',
      },
      answers: {
        waited: { says: 'No, I stopped there and called you.', facts: ['stopped'] },
        who: {
          says: 'Elena gets it too. Dana says hers is fine, but she has it bookmarked.',
          facts: ['some'],
        },
        how: {
          says: 'I click the link in our welcome email. It’s the one we send to new people.',
          facts: ['uses-link'],
        },
        when: {
          says: 'Yesterday, when I sent the welcome email out. It’s the first time this year.',
          facts: ['new-link'],
        },
        laptop: { says: 'Yes, my usual one.', facts: ['centre-laptop'] },
      },
      change: (world) => {
        need(world.links?.[EMAIL], EMAIL).host = 'lms';
        const list = need(world.documents?.['change list'], 'change list');
        list.rows = [
          ['Monday 1 June', 'Welcome email sent to new instructors. Last year’s, with new dates'],
          ['Thursday 28 May', 'Room 7: projector bulb replaced'],
        ];
        list.proves = 'email';
      },
      path: [
        { ask: 'waited' },
        { ask: 'how' },
        { check: 'open-link' },
        { mark: 'reach', as: 'working' },
        { check: 'certificate' },
        { mark: 'root', as: 'working' },
        { mark: 'between', as: 'working' },
        { mark: 'name', as: 'broken' },
        { check: 'full-name' },
      ],
      provenBy: [['only-the-name'], ['name-wrong']],
      doubts: {
        'only-the-name': 'Does the site fail by every name, or only by the one in the link?',
        'name-wrong': 'Which name is the certificate made out to, and which one does the link use?',
      },
      notThese: {
        'old-certificate': inDate,
        'missing-between': nothingMissing,
        'never-renewed': inDate,
        'no-root': { ...trusted, facts: ['root-there', 'top-trusted', 'full-name-works'] },
        clock: clockRight,
      },
      solvedBy: [['fix-link']],
      writeUp: {
        cause: `The welcome email linked to https://lms/. The certificate is made out to ${SITE}, so browsers couldn’t tell that it was the same site, and warned people.`,
        fix: `Changed the link to https://${SITE}, sent the email again, and opened it on two laptops.`,
        prevent:
          'Give the site’s full address in one place that everyone copies from, and click each link in an email before it goes out. If people will keep typing lms, ask for both names on the next certificate.',
        mention: [
          'The code, COMMON_NAME_INVALID, named the test that failed',
          'The site was fine by its full name',
          'Nobody should click past a warning like this until someone knows why it’s there',
        ],
      },
    },
    {
      id: 'old-certificate',
      round: 'hints',
      label: 'The site is still using its old certificate',
      breaks: 'date',
      says: 'Good morning. The learning site says it isn’t safe. Is it all right to click past that?',
      thanks: 'No warning any more. I’m glad I asked first.',
      stuck: { many: 'everyone', by: 0, says: 'Everyone got the warning on the learning site.' },
      answers: {
        waited: {
          says: 'No. I got as far as Advanced, and then I thought I’d better ask.',
          facts: ['stopped'],
        },
        who: {
          says: 'Everyone in the staff room, and Elena on her own laptop.',
          facts: ['everyone'],
        },
        how: {
          says: 'From the link in the welcome email, as always.',
          facts: ['uses-link'],
        },
        when: {
          says: 'This morning. I was on it yesterday afternoon and it was fine.',
          facts: ['fine-yesterday'],
        },
        laptop: { says: 'Yes, my usual one.', facts: ['centre-laptop'] },
      },
      change: (world) => {
        world.now = '2026-07-15T08:35';
        need(world.machines?.lms01, 'lms01').certificates = [old, renewed];
        const list = need(world.documents?.['change list'], 'change list');
        list.rows = [
          [
            'Friday 10 July, 10:20',
            'Learning site: certificate renewed ahead of time. Installed on lms01',
          ],
          ['Wednesday 8 July', 'New toner in the staff room printer'],
        ];
        list.proves = 'renewed';
      },
      path: [
        { ask: 'who' },
        { ask: 'when' },
        { check: 'open-link' },
        { mark: 'reach', as: 'working' },
        { check: 'certificate' },
        { mark: 'name', as: 'working' },
        { check: 'server-certificates' },
        { check: 'binding' },
        { mark: 'date', as: 'broken' },
      ],
      provenBy: [['unused'], ['uses-old', 'server-in-date']],
      doubts: {
        unused: 'Is there a newer certificate anywhere?',
        'uses-old': 'Which certificate was the site told to use?',
        'server-in-date': 'Is there a newer certificate on the server?',
      },
      notThese: {
        'short-name': rightName,
        'missing-between': { ...nothingMissing, facts: ['path-whole'] },
        'never-renewed': {
          says: 'There’s a new one, in date, on the web server already.',
          facts: ['server-in-date'],
        },
        'no-root': { ...trusted, facts: ['root-there', 'top-trusted'] },
        clock: {
          ...clockRight,
          says: 'The laptop has the right date and time, and other people get the same warning.',
          facts: ['clock-right'],
        },
      },
      solvedBy: [['use-newest']],
      notYet: [
        {
          after: 'another-new',
          says: 'Now there are two new certificates on the server, and the site still shows the old one.',
        },
      ],
      writeUp: {
        cause:
          'The site’s certificate was renewed on Friday and installed on the server, but nobody told the site to use it. It went on showing the old one, which ran out yesterday.',
        fix: 'Chose the new certificate in the site’s binding, and opened the site on two laptops.',
        prevent:
          'A renewal isn’t finished until the site shows the new certificate. Put “open the site and read the end date” as the last line of the renewal steps, and watch the date that visitors get, not the one in the file.',
        mention: [
          'The new certificate was on the server, and unused',
          'Renewing it again wouldn’t have helped',
          'Checking what the site shows is part of renewing it',
        ],
      },
    },
    {
      id: 'missing-between',
      round: 'solo',
      label: 'The server doesn’t send the certificate that links the site’s to Centre CA',
      breaks: 'between',
      says: 'I’ve got that page saying the learning site isn’t safe. Can I ignore it, or not?',
      thanks: 'It’s gone. I’ll tell the others to try again.',
      stuck: {
        many: 'some',
        by: 0,
        says: 'Anyone on a computer of their own got the warning. The centre’s laptops didn’t.',
      },
      answers: {
        waited: { says: 'Not yet. I wasn’t sure, so I’m asking.', facts: ['stopped'] },
        who: {
          says: 'Elena’s got it too. Dana hasn’t, so I thought it was just us.',
          facts: ['some'],
        },
        how: {
          says: 'The link in the welcome email. It’s always worked before.',
          facts: ['uses-link'],
        },
        when: { says: 'This morning. It was fine on Friday.', facts: ['since-weekend'] },
        laptop: {
          says: 'No, it’s my own. The other one’s being repaired. Sam set this one up for the centre’s sites last term.',
          facts: ['own-laptop'],
        },
      },
      change: (world) => {
        world.now = '2026-09-14T08:25';
        const caller = need(world.machines?.caller, 'caller');
        Object.assign(caller, {
          label: 'Marcus’s own laptop',
          host: 'MARCUS-PC',
          joined: false,
          intermediates: [],
        });
        Object.assign(need(world.machines?.lms01, 'lms01'), {
          certificates: [renewed],
          webCertificate: renewed.thumbprint,
          intermediates: [],
        });
        const list = need(world.documents?.['change list'], 'change list');
        list.rows = [
          [
            'Saturday 12 September',
            'Learning site: moved to a new server, same name and address. Site and its certificate copied across. Opens fine on Sam’s laptop',
          ],
          ['Thursday 10 September', 'Library: two new keyboards'],
        ];
        list.proves = 'moved';
      },
      path: [
        { ask: 'who' },
        { ask: 'laptop' },
        { check: 'open-link' },
        { mark: 'reach', as: 'working' },
        { check: 'certificate' },
        { check: 'roots' },
        { mark: 'root', as: 'working' },
        { check: 'dana' },
        { check: 'server-between' },
        { mark: 'between', as: 'broken' },
      ],
      provenBy: [['server-lacks']],
      doubts: {
        'server-lacks':
          'The laptop needs the certificate in the middle. Whose job is it to send it, and do they have it?',
      },
      notThese: {
        'short-name': rightName,
        'old-certificate': { ...inDate, facts: ['in-date', 'dana-fine'] },
        'never-renewed': { ...inDate, facts: ['in-date', 'dana-fine'] },
        'no-root': {
          says: 'Centre CA is on this laptop’s list. It’s the one between Centre CA and the site that’s missing.',
          facts: ['root-there'],
        },
        clock: clockRight,
      },
      solvedBy: [['give-server']],
      notYet: [
        {
          after: 'give-laptop',
          says: 'This laptop has the certificate in the middle now. Elena’s doesn’t, and the server still isn’t sending it.',
        },
      ],
      writeUp: {
        cause:
          'When the learning site moved to a new server, only its own certificate was copied. The new server didn’t have Centre Issuing CA’s certificate, so it couldn’t send it. The centre’s laptops have it already. Other people’s don’t, so they couldn’t trust the site.',
        fix: 'Installed Centre Issuing CA’s certificate on lms01, in the Intermediate list. Opened the site on two laptops that aren’t the centre’s.',
        prevent:
          'When you move a site or renew its certificate, bring the ones in between as well. Then test from a laptop that trusts Centre CA and isn’t in the domain, because the centre’s own computers can hide the gap.',
        mention: [
          'It worked on the centre’s laptops because they had the missing certificate',
          'Fixing the server fixes everyone, and fixing a laptop fixes one',
          'The next test has to be on a laptop that isn’t in the domain',
        ],
      },
    },
  ],

  lab: {
    title: 'Read the code, then find the certificate',
    about:
      'You give one small web site two certificates, and see a real browser name the test that failed. Then you do the part people forget: telling the site which certificate to use.',
    minutes: 30,
    tried: false,
    needs: [
      'A Windows Server virtual machine with a desktop, so that you can use Microsoft Edge on it',
      'An administrator account on it',
    ],
    setUp: [
      {
        do: 'Open Windows PowerShell as administrator, and keep that window open to the end. Add the web server role.',
        type: ['Install-WindowsFeature Web-Server -IncludeManagementTools'],
        expect: 'Success says True.',
      },
      {
        do: 'Give this server two names that only it knows, by adding two lines to its hosts file.',
        type: [
          'Add-Content C:\\Windows\\System32\\drivers\\etc\\hosts "`r`n127.0.0.1 site.lab.test`r`n127.0.0.1 other.lab.test"',
          'ping site.lab.test',
        ],
        expect: 'ping gets replies from 127.0.0.1.',
      },
      {
        do: 'Make two certificates for site.lab.test. One runs out in 15 minutes. That’s the old one.',
        type: [
          '$old = New-SelfSignedCertificate -DnsName site.lab.test -NotAfter (Get-Date).AddMinutes(15) -CertStoreLocation Cert:\\LocalMachine\\My',
          '$new = New-SelfSignedCertificate -DnsName site.lab.test -CertStoreLocation Cert:\\LocalMachine\\My',
        ],
      },
      {
        do: 'Nobody vouches for these but themselves, so tell this server to trust both.',
        type: [
          'New-Item C:\\Temp -ItemType Directory -Force',
          'Export-Certificate -Cert $old -FilePath C:\\Temp\\old.cer',
          'Export-Certificate -Cert $new -FilePath C:\\Temp\\new.cer',
          'Import-Certificate -FilePath C:\\Temp\\old.cer -CertStoreLocation Cert:\\LocalMachine\\Root',
          'Import-Certificate -FilePath C:\\Temp\\new.cer -CertStoreLocation Cert:\\LocalMachine\\Root',
        ],
      },
      {
        do: 'Let the site use HTTPS, with the old certificate. Then open https://site.lab.test in Microsoft Edge.',
        type: [
          'New-WebBinding -Name "Default Web Site" -Protocol https -Port 443',
          '(Get-WebBinding -Name "Default Web Site" -Port 443 -Protocol "https").AddSslCertificate($old.Thumbprint, "my")',
        ],
        expect: 'The IIS welcome page opens, with no warning.',
      },
    ],
    breakIt: [
      {
        do: 'First, the name. Open https://other.lab.test in Edge. It’s the same server and the same certificate.',
        expect: 'A warning, with NET::ERR_CERT_COMMON_NAME_INVALID on it.',
      },
      {
        do: 'Second, the dates. Wait until the 15 minutes are up. Close every Edge window, and open https://site.lab.test again.',
        expect: 'A warning, with NET::ERR_CERT_DATE_INVALID on it.',
      },
    ],
    findIt: [
      {
        do: 'List the certificates this server has for the site.',
        type: [
          'Get-ChildItem Cert:\\LocalMachine\\My | Format-List DnsNameList, NotAfter, Thumbprint',
        ],
        expect: 'Two for site.lab.test. One has run out, and the other is good for a year.',
      },
      {
        do: 'See which one the site uses.',
        type: ['netsh http show sslcert'],
        expect:
          'For 0.0.0.0:443, Certificate Hash is the thumbprint of the one that ran out. The new one is on the server, and nobody is using it.',
      },
    ],
    putItBack: [
      {
        do: 'Open Internet Information Services (IIS) Manager. Under Sites, select Default Web Site, then Bindings. Select https, then Edit. Under SSL certificate, choose the new one: View shows its dates. Select OK.',
        expect:
          'Close every Edge window and open https://site.lab.test again. The page opens with no warning, and netsh http show sslcert shows the other hash.',
      },
      {
        do: 'Clean up: take away the binding, then both certificates from both lists, with their private keys, and the two files.',
        type: [
          'Remove-WebBinding -Name "Default Web Site" -Protocol https -Port 443',
          '$both = $old.Thumbprint, $new.Thumbprint',
          'Get-ChildItem Cert:\\LocalMachine\\My | Where-Object Thumbprint -In $both | Remove-Item -DeleteKey',
          'Get-ChildItem Cert:\\LocalMachine\\Root | Where-Object Thumbprint -In $both | Remove-Item',
          'Remove-Item C:\\Temp\\old.cer, C:\\Temp\\new.cer',
          'netsh http show sslcert',
        ],
        expect:
          'The last command no longer lists 0.0.0.0:443. If it still does, take it away too: netsh http delete sslcert ipport=0.0.0.0:443',
      },
      {
        do: 'Open Notepad as administrator, open C:\\Windows\\System32\\drivers\\etc\\hosts, and delete the two lines you added.',
      },
      {
        do: 'Take the web server role off again. Restart the server if it asks you to.',
        type: ['Uninstall-WindowsFeature Web-Server -IncludeManagementTools'],
      },
    ],
  },

  sources: [
    {
      title: 'Chromium: certificate error strings and their order',
      url: 'https://chromium.googlesource.com/chromium/src/+/main/net/cert/cert_status_flags.cc',
      checks: 'The codes, the words on the warning page, and which problem is reported first',
    },
    {
      title: 'How to set up SSL on IIS',
      url: 'https://learn.microsoft.com/en-us/iis/manage/configuring-security/how-to-set-up-ssl-on-iis',
      checks: 'The three things a browser verifies, and where a site’s certificate is chosen',
    },
    {
      title: 'netsh http',
      url: 'https://learn.microsoft.com/en-us/windows-server/administration/windows-commands/netsh-http',
      checks: 'The command that shows which certificate a port uses',
    },
    {
      title: 'SCH_CRED_PUBLIC_CERTCHAIN (Schannel)',
      url: 'https://learn.microsoft.com/en-us/windows/win32/api/schannel/ns-schannel-sch_cred_public_certchain',
      checks: 'Windows sends the certificates in between that it finds in its own store',
    },
    {
      title: 'Configure intermediate certificates on a computer running IIS',
      url: 'https://learn.microsoft.com/en-us/troubleshoot/developer/webapps/iis/www-authentication-authorization/configure-intermediate-certificates',
      checks: 'Where the server keeps them, and what visitors see when one is missing',
    },
    {
      title: 'RFC 8446, TLS 1.3, section 4.4.2',
      url: 'https://datatracker.ietf.org/doc/html/rfc8446#section-4.4.2',
      checks:
        'A server sends its certificate and the ones that vouch for it, and may leave out the root',
    },
    {
      title: 'Import-Certificate',
      url: 'https://learn.microsoft.com/en-us/powershell/module/pki/import-certificate',
      checks: 'Adding a certificate from a file to a store',
    },
    {
      title: 'New-WebBinding',
      url: 'https://learn.microsoft.com/en-us/powershell/module/webadministration/new-webbinding',
      checks: 'The lab’s commands for giving a site a certificate',
    },
  ],
};
