import { Suspense } from 'react';
import { Lab } from './lab/Lab';
import { useNetwork } from './network/load';
import { Notebook } from './notebook/Notebook';
import { parseRoute, type Route, useHash } from './route';
import { ErrorBoundary } from './shell/ErrorBoundary';
import { Header } from './shell/Header';
import styles from './shell/shell.module.css';
import { Unknown } from './shell/Unknown';
import { Call, Shift } from './shift/Shift';
import { Ticket } from './ticket/Ticket';
import { Today } from './today/Today';

function screen(route: Route) {
  switch (route.page) {
    case 'today':
      return <Today />;
    case 'notebook':
      return <Notebook />;
    case 'network':
      return <NetworkScreen id={route.id} />;
    case 'ticket':
      return <Ticket id={route.id} />;
    case 'lab':
      return <Lab id={route.id} />;
    case 'shift':
      return route.id ? <Call id={route.id} /> : <Shift />;
    case 'unknown':
      return <Unknown />;
  }
}

function NetworkScreen({ id }: { id: string | undefined }) {
  const { Network } = useNetwork();
  return <Network id={id} />;
}

/** Only seen on a slow connection: it waits a moment before it shows. */
function Opening() {
  return (
    <p role="status" className={styles.opening}>
      Opening…
    </p>
  );
}

export function App() {
  const hash = useHash();
  const route = parseRoute(hash);

  return (
    <>
      <Header page={route.page} />
      <main className={styles.main}>
        {/* The key means that going somewhere else always clears an error. */}
        <ErrorBoundary key={hash}>
          <Suspense fallback={<Opening />}>{screen(route)}</Suspense>
        </ErrorBoundary>
      </main>
    </>
  );
}
