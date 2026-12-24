import { Notebook } from './notebook/Notebook';
import { parseRoute, useHash } from './route';
import { ErrorBoundary } from './shell/ErrorBoundary';
import { Header } from './shell/Header';
import styles from './shell/shell.module.css';
import { Unknown } from './shell/Unknown';
import { Today } from './today/Today';

const screens = { today: Today, notebook: Notebook, unknown: Unknown };

export function App() {
  const hash = useHash();
  const { page } = parseRoute(hash);
  const Screen = screens[page];

  return (
    <>
      <Header page={page} />
      <main className={styles.main}>
        {/* The key means that going somewhere else always clears an error. */}
        <ErrorBoundary key={hash}>
          <Screen />
        </ErrorBoundary>
      </main>
    </>
  );
}
