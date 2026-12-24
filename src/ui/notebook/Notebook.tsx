import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';

export function Notebook() {
  return (
    <Page title="Notebook">
      <p className={parts.reading}>
        Nothing here yet. Each ticket you close adds your write-up, the commands you ran and the
        terms you met, until this is a cheat sheet in your own words.
      </p>
      <a className={parts.mainButton} href="#today">
        Go to Today
      </a>
    </Page>
  );
}
