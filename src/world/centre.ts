import type { Certificate } from '../engine/contract';

/**
 * What every ticket knows about the centre. The people and the rest of the machines are listed in
 * docs/tickets/README.md. None of it is real.
 */

/** Vouches for every certificate the centre issues. Joined computers trust it. */
export const centreCA: Certificate = {
  subject: 'CN=Centre CA, DC=centre, DC=test',
  names: [],
  issuer: 'CN=Centre CA, DC=centre, DC=test',
  notBefore: '2023-05-02T10:12:40',
  notAfter: '2033-05-02T10:22:38',
  thumbprint: '2F8A61C7D94E03B5F1A07C3E586DB92440E7FA16',
};

/**
 * Issues certificates for web sites, so that the one everybody trusts can stay locked away. Joined
 * computers get this one from the domain too. Anything else has to be sent it.
 */
export const issuingCA: Certificate = {
  subject: 'CN=Centre Issuing CA, DC=centre, DC=test',
  names: [],
  issuer: centreCA.subject,
  notBefore: '2025-06-23T13:36:09',
  notAfter: '2030-06-23T13:46:09',
  thumbprint: 'B80D5E2A94F7C16302ED6B18A5C47F930D21E6BC',
};
