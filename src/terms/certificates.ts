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
      'Whoever signed a certificate and vouches for what’s in it, also called a certificate authority or CA. Many workplaces run their own, and only their own computers believe it.',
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
];
