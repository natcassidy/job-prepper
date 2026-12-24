import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';

export function Unknown() {
  return (
    <Page title="There’s nothing at this address">
      <p className={parts.reading}>The link may be old, or have a typo in it.</p>
      <a className={parts.mainButton} href="#today">
        Go to Today
      </a>
    </Page>
  );
}
