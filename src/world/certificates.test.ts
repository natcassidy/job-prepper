import { describe, expect, it } from 'vitest';
import type { Certificate, World } from '../engine/contract';
import { centreCA, issuingCA } from './centre';
import { perform } from './perform';

const SITE = 'lms.centre.test';
const good: Certificate = {
  subject: `CN=${SITE}`,
  names: [SITE],
  issuer: issuingCA.subject,
  notBefore: '2026-01-01T00:00:00',
  notAfter: '2027-01-01T00:00:00',
  thumbprint: 'AA11',
};
const old: Certificate = { ...good, notAfter: '2026-03-01T12:00:00', thumbprint: 'BB22' };

const make = (change?: (world: World) => void): World => {
  const laptop = { label: 'Laptop', host: 'LT', ip: '10.20.8.70', dns: ['10.20.0.10'] };
  const world: World = {
    now: '2026-03-03T09:00',
    machines: {
      caller: { ...laptop, trustedRoots: [centreCA] },
      joined: { ...laptop, trustedRoots: [centreCA], intermediates: [issuingCA] },
      stranger: laptop,
      lms01: {
        label: 'Server',
        host: 'LMS01',
        ip: '10.20.4.32',
        dns: ['10.20.0.10'],
        certificates: [old, good],
        webCertificate: good.thumbprint,
        intermediates: [issuingCA],
      },
    },
    dnsServers: {
      '10.20.0.10': { label: 'dns', records: { [SITE]: { addresses: ['10.20.4.32'], ttl: 60 } } },
    },
    listeners: [{ ip: '10.20.4.32', port: 443, label: 'Learning site', site: SITE }],
    links: { email: { label: 'The email', host: 'lms' } },
  };
  change?.(world);
  return world;
};
const server = (world: World) => {
  const found = world.machines?.lms01;
  if (!found) throw new Error('no server');
  return found;
};
const open = (world: World, at: string) => {
  const { show } = perform(world, { do: 'look', at });
  return show.as === 'browser' ? (show.code ?? 'opens') : show.as;
};
const code = (name: string) => `NET::ERR_CERT_${name}`;

describe('what a browser says about a certificate', () => {
  it('opens the site when every test passes', () => {
    expect(open(make(), `caller/browser/${SITE}`)).toBe('opens');
  });

  it('wants the name in the address, though a short one leads to the same server', () => {
    expect(open(make(), 'caller/link/email')).toBe(code('COMMON_NAME_INVALID'));
    expect(open(make(), 'caller/browser/lms')).toBe(code('COMMON_NAME_INVALID'));
  });

  it('counts the days since a certificate ran out', () => {
    const says = (now: string) => {
      const world = make((draft) => {
        draft.now = now;
        server(draft).webCertificate = old.thumbprint;
      });
      const { show } = perform(world, { do: 'look', at: `caller/browser/${SITE}` });
      return show.as === 'browser' ? show.lines.join(' ') : '';
    };
    expect(says('2026-03-01T18:00')).toContain('expired in the last day');
    expect(says('2026-03-03T09:00')).toContain('expired 2 days ago');
    expect(says('2026-03-03T09:00')).toContain('currently set to Tuesday, March 3, 2026');
  });

  it('needs the certificate in the middle from the server, unless the computer has it', () => {
    const gap = make((draft) => {
      server(draft).intermediates = [];
    });
    expect(open(gap, `caller/browser/${SITE}`)).toBe(code('AUTHORITY_INVALID'));
    expect(open(gap, `joined/browser/${SITE}`)).toBe('opens');
  });

  it('names the most serious problem first: the issuer, the name, then the dates', () => {
    const allWrong = make((draft) => {
      server(draft).webCertificate = old.thumbprint;
    });
    expect(open(allWrong, 'stranger/browser/lms')).toBe(code('AUTHORITY_INVALID'));
    expect(open(allWrong, 'caller/browser/lms')).toBe(code('COMMON_NAME_INVALID'));
    expect(open(allWrong, `caller/browser/${SITE}`)).toBe(code('DATE_INVALID'));
  });

  it('agrees with PowerShell, which doesn’t say which test failed', () => {
    const ask = (site: string) =>
      perform(make(), {
        do: 'run',
        on: 'caller',
        command: `Invoke-WebRequest https://${site} -UseBasicParsing`,
      }).show;
    expect(ask(SITE)).toMatchObject({ text: expect.stringContaining('200') });
    expect(ask('lms')).toMatchObject({ text: expect.stringContaining('trust relationship') });
  });
});

describe('changing what a server shows', () => {
  const run = (world: World, on: string, command: string) =>
    perform(world, { do: 'run', on, command });

  it('uses the newest certificate once it’s told to', () => {
    const before = make((draft) => {
      server(draft).webCertificate = old.thumbprint;
    });
    const hash = (world: World) => run(world, 'lms01', 'netsh http show sslcert').show;
    expect(hash(before)).toMatchObject({ text: expect.stringContaining('bb22') });
    const { world } = perform(before, {
      do: 'set',
      thing: 'lms01/site',
      control: 'certificate',
      to: 'latest',
    });
    expect(hash(world)).toMatchObject({ text: expect.stringContaining('aa11') });
    expect(open(world, `caller/browser/${SITE}`)).toBe('opens');
  });

  it('fixes one computer when the file goes on one, and everyone when it goes on the server', () => {
    const gap = make((draft) => {
      server(draft).intermediates = [];
    });
    const add = (on: string) =>
      run(
        gap,
        on,
        'Import-Certificate -FilePath C:\\Temp\\CentreIssuingCA.cer -CertStoreLocation Cert:\\LocalMachine\\CA',
      ).world;
    expect(open(add('caller'), `caller/browser/${SITE}`)).toBe('opens');
    expect(server(add('caller')).intermediates).toEqual([]);
    expect(open(add('lms01'), `caller/browser/${SITE}`)).toBe('opens');
  });

  it('shows the date and time the computer has', () => {
    expect(run(make(), 'caller', 'Get-Date').show).toMatchObject({
      text: expect.stringContaining('Tuesday, March 3, 2026 9:00:00 AM'),
    });
  });
});
