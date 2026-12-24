import type { Certificate } from '../engine/contract';

/**
 * What every ticket knows about the centre. The people and the rest of the machines are listed in
 * docs/tickets/README.md. None of it is real.
 */

/** Issues the certificates for the centre's own servers. Joined computers trust it. */
export const centreCA: Certificate = {
  subject: 'CN=Centre CA, DC=centre, DC=test',
  names: [],
  issuer: 'CN=Centre CA, DC=centre, DC=test',
  notBefore: '2023-05-02T10:12:40',
  notAfter: '2033-05-02T10:22:38',
  thumbprint: '2F8A61C7D94E03B5F1A07C3E586DB92440E7FA16',
};
