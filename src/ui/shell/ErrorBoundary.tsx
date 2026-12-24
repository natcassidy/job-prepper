import { Component, type ReactNode } from 'react';
import { Page } from '../parts/Page';
import parts from '../parts/parts.module.css';
import { parseRoute } from '../route';

type Props = { children: ReactNode };
type State = { error: { message: string } | null };

/** Shows a way back when a screen breaks. React itself writes the full error to the console. */
export class ErrorBoundary extends Component<Props, State> {
  override state: State = { error: null };

  static getDerivedStateFromError(error: unknown): State {
    return { error: { message: error instanceof Error ? error.message : String(error) } };
  }

  override render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    // A link to Today does nothing when Today is what broke, so offer only what works.
    const onToday = parseRoute(window.location.hash).page === 'today';

    return (
      <Page title="This screen stopped working">
        <p className={parts.reading}>
          That’s a fault in the app, not something you did.{' '}
          {onToday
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
