import type { Command } from '../command';
import { psError } from '../powershell/errors';
import { list } from '../powershell/format';
import { answering, resolve } from '../vpn';

/** Opening a site without a browser. */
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
      const found = addresses
        .map((ip) => answering(world, machine, ip, port))
        .find((entry) => entry?.site === site);
      if (found && !has('UseBasicParsing')) {
        return {
          text: '',
          note: 'It would stop to warn you that code in the page might run. Add -UseBasicParsing to avoid that.',
        };
      }
      if (found) {
        return {
          text: list([{ StatusCode: '200', StatusDescription: 'OK' }]),
          observed: [{ topic: 'site.opened', on, site, ok: true }],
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
];
