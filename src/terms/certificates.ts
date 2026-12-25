import type { Term } from '.';

export const terms: Term[] = [
  {
    name: 'Certificate',
    words: ['certificate', 'certificates'],
    means:
      'A signed file that proves a server is who it says it is. A browser or a VPN checks it before sending anything private.',
  },
  {
    name: 'Issuer',
    words: ['issuer', 'issuers'],
    means:
      'Whoever signed a certificate and vouches for what’s in it, also called a certificate authority or CA. Many workplaces run their own, which only computers that have been told about it believe.',
  },
  {
    name: 'Trusted root',
    words: ['trusted root', 'trusted roots', 'trusted list', 'Trusted Root'],
    means:
      'An issuer that a computer believes without checking further. Windows keeps a list of them for the computer, and another for each person who uses it.',
  },
  {
    name: 'Thumbprint',
    words: ['thumbprint'],
    means:
      'A short code worked out from a certificate, and different for every one. Compare it to be sure you have the right certificate, as you would compare a file’s checksum.',
  },
  {
    name: 'Intermediate certificate',
    words: [
      'Intermediate',
      'intermediate certificate',
      'in-between certificate',
      'in-between certificates',
    ],
    means:
      'A certificate for an issuer in the middle: a trusted one vouches for it, and it vouches for web sites. The server should send it along with its own, like a dependency the browser may not have.',
  },
  {
    name: 'Binding',
    words: ['binding'],
    means:
      'A web server’s note of which site answers on which port, and which certificate it shows there. It names one certificate, and stays that way until someone changes it.',
  },
];
