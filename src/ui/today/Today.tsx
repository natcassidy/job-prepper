import { Chain, type ChainStep } from '../parts/Chain';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';

// An everyday example, so it can't give away anything about a real ticket.
const lamp: ChainStep[] = [
  { name: 'Power at the wall', term: 'Outlet', status: 'working' },
  { name: 'Along the cord', term: 'Cord', status: 'working' },
  { name: 'Through the switch', term: 'Switch', status: 'broken' },
  { name: 'Light the room', term: 'Bulb', status: 'unknown' },
];

export function Today() {
  return (
    <Page title="Find the broken step">
      <p className={parts.reading}>
        Every ticket shows you the steps that have to work, and your job is to find the one that
        doesn’t, prove it and fix it.
      </p>
      <Chain caption="Say a lamp won’t light. Each of these has to work" steps={lamp} />
      <p className={parts.quiet}>
        The first ticket is still being built, so there’s nothing to start yet.
      </p>
    </Page>
  );
}
