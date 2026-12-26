import { Component, type ReactNode } from 'react';
import { NotLoaded } from '../../tickets';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { parseRoute } from '../route';
import { tryAgain } from '../tickets';

type Props = { children: ReactNode };
type State = { error: { message: string; offline: boolean } | null };

/** Shows a way back when a screen breaks. React itself writes the full error to the console. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    const message = error instanceof Error ? error.message : String(error);
    return { error: { message, offline: error instanceof NotLoaded } };
  }

  override componentDidCatch(error: unknown) {
    if (error instanceof NotLoaded) tryAgain();
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    // A link to Today does nothing when Today is what broke, so offer only what works.
    const onToday = parseRoute(window.location.hash).page === 'today';

    return (
      <Page title={error.offline ? 'This couldn’t be fetched' : 'This screen stopped working'}>
        <p className={parts.reading}>
          {!error.offline && 'That’s a fault in the app, not something you did. '}
          {error.offline
            ? 'The connection may be down. Check it, then reload the page. Your progress is safe.'
            : onToday
              ? 'Reloading the page usually clears it.'
              : 'The rest of the app should still work. To try this screen again, reload the page.'}
        </p>
        <div className={parts.row}>
          {!onToday && (
            <a className={parts.mainButton} href="#today">
              Go to Today
            </a>
          )}
          <button
            type="button"
            className={onToday ? parts.mainButton : parts.button}
            onClick={() => window.location.reload()}
          >
            Reload the page
          </button>
        </div>
        <details className={parts.details}>
          <summary>What the app reported</summary>
          <p>{error.message}</p>
        </details>
      </Page>
    );
  }
}
