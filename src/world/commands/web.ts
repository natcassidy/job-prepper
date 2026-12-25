import type { Command } from '../command';
import { clean } from '../names';
import { psError } from '../powershell/errors';
import { list } from '../powershell/format';
import { tests } from '../trust';
import { answering, resolve } from '../vpn';

/** Opening a site without a browser, and what the server behind it is set to use. */
export const commands: Command[] = [
  {
    name: 'Invoke-WebRequest',
    aliases: ['iwr', 'curl', 'wget'],
    summary: 'Ask a web site for a page, without a browser',
    example: 'Invoke-WebRequest https://lms.centre.test -UseBasicParsing',
    source:
      'https://learn.microsoft.com/powershell/module/microsoft.powershell.utility/invoke-webrequest',
    params: [
      { name: 'Uri', position: 0 },
      { name: 'Method' },
      { name: 'TimeoutSec' },
      { name: 'UseBasicParsing', isSwitch: true },
    ],
    errorId: 'Microsoft.PowerShell.Commands.InvokeWebRequestCommand',
    run: ({ world, on, machine, line, get, has }) => {
      const uri = get('Uri') ?? '';
      const [, scheme = 'http', site = ''] = /^(?:(https?):\/\/)?([^/:]+)/i.exec(uri) ?? [];
      if (!site) return { text: '', note: 'Give it an address, such as https://lms.centre.test.' };
      const { addresses } = resolve(world, machine, site);
      const port = scheme.toLowerCase() === 'https' ? 443 : 80;
      const at = addresses.find((ip) => answering(world, machine, ip, port)?.site === clean(site));
      const found = at && answering(world, machine, at, port);
      const passes = found && port === 443 && tests(world, machine, at, site);
      if (passes && !(passes.issuer && passes.name && passes.dates)) {
        return {
          text: psError({
            from: 'Invoke-WebRequest',
            message:
              'The underlying connection was closed: Could not establish trust relationship for the SSL/TLS secure channel.',
            line,
            about:
              'InvalidOperation: (System.Net.HttpWebRequest:HttpWebRequest) [Invoke-WebRequest], WebException',
            id: 'WebCmdletWebResponseException,Microsoft.PowerShell.Commands.InvokeWebRequestCommand',
          }),
          observed: [{ topic: 'site.opened', on, site: clean(site), ok: false, answered: true }],
          note: 'It says the certificate failed, and not which test. A browser gives you a code.',
        };
      }
      if (found && !has('UseBasicParsing')) {
        return {
          text: '',
          note: 'It would stop to warn you that code in the page might run. Add -UseBasicParsing to avoid that.',
        };
      }
      if (found) {
        return {
          text: list([{ StatusCode: '200', StatusDescription: 'OK' }]),
          observed: [{ topic: 'site.opened', on, site: clean(site), typed: true, ok: true }],
          note: 'The real output goes on to show the page itself.',
        };
      }
      const missing = addresses.length === 0;
      return {
        text: psError({
          from: 'Invoke-WebRequest',
          message: missing
            ? `The remote name could not be resolved: '${site}'`
            : 'Unable to connect to the remote server',
          line,
          about:
            'InvalidOperation: (System.Net.HttpWebRequest:HttpWebRequest) [Invoke-WebRequest], WebException',
          id: 'WebCmdletWebResponseException,Microsoft.PowerShell.Commands.InvokeWebRequestCommand',
        }),
        observed:
          port === 443
            ? [
                {
                  topic: 'site.opened',
                  on,
                  site,
                  ok: false,
                  error: missing ? 'no address' : 'timed out',
                },
              ]
            : [],
      };
    },
  },
  {
    name: 'netsh',
    summary: 'See which certificate a web server’s port is set to use',
    example: 'netsh http show sslcert',
    source: 'https://learn.microsoft.com/windows-server/administration/windows-commands/netsh-http',
    run: ({ on, world, machine, words }) => {
      if (!/^http show ssl(cert)?\b/i.test(words.join(' '))) {
        return { text: '', note: 'This console only has netsh http show sslcert.' };
      }
      const heading = ['', 'SSL Certificate bindings:', '-------------------------', ''];
      const used = machine.certificates?.find((each) => each.thumbprint === machine.webCertificate);
      if (!used) return { text: heading.join('\n'), note: 'No port here has a certificate.' };
      return {
        text: [
          ...heading,
          binding('IP:port', '0.0.0.0:443'),
          binding('Certificate Hash', used.thumbprint.toLowerCase()),
          binding('Application ID', '{4dc3e181-e14b-4a21-b022-59fc669b0914}'),
          binding('Certificate Store Name', 'My'),
          '',
        ].join('\n'),
        observed: [{ topic: 'site.binding', on, inDate: used.notAfter > world.now }],
        note: 'The real output goes on with settings this console leaves out.',
      };
    },
  },
];

const binding = (label: string, value: string) => `    ${label.padEnd(29)}: ${value}`;
