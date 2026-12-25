import { Lab } from './lab/Lab';
import { Notebook } from './notebook/Notebook';
import { parseRoute, type Route, useHash } from './route';
import { ErrorBoundary } from './shell/ErrorBoundary';
import { Header } from './shell/Header';
import styles from './shell/shell.module.css';
import { Unknown } from './shell/Unknown';
import { Ticket } from './ticket/Ticket';
import { Today } from './today/Today';

function screen(route: Route) {
  switch (route.page) {
    case 'today':
      return <Today />;
    case 'notebook':
      return <Notebook />;
    case 'ticket':
      return <Ticket ticket={route.ticket} />;
    case 'lab':
      return <Lab ticket={route.ticket} lab={route.lab} />;
    case 'unknown':
      return <Unknown />;
  }
}

export function App() {
  const hash = useHash();
  const route = parseRoute(hash);

  return (
    <>
      <Header page={route.page} />
      <main className={styles.main}>
        {/* The key means that going somewhere else always clears an error. */}
        <ErrorBoundary key={hash}>{screen(route)}</ErrorBoundary>
      </main>
    </>
  );
}
