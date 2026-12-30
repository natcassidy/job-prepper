import { useState } from 'react';
import type { Page } from '../../net/lab';
import styles from './screens.module.css';

export function Browser({ page, onGo }: { page: Page; onGo: (address: string) => void }) {
  const [typed, setTyped] = useState<string | null>(null);
  const address = typed ?? page.address;
  return (
    <div className={styles.browser}>
      <form
        className={styles.bar}
        onSubmit={(event) => {
          event.preventDefault();
          onGo(address);
          setTyped(null);
        }}
      >
        <button
          type="button"
          className={styles.again}
          title="Load it again"
          aria-label="Load it again"
          onClick={() => onGo(page.address)}
        >
          ⟳
        </button>
        <input
          className={styles.address}
          aria-label="Address"
          value={address}
          onChange={(event) => setTyped(event.target.value)}
          onFocus={(event) => event.target.select()}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
        />
      </form>
      <div className={styles.page} data-is={page.is} role="status">
        {page.is === 'site' ? (
          <>
            <header className={styles.site}>Learning site</header>
            <div className={styles.courses}>
              {['Welding 1', 'First aid', 'Bookkeeping'].map((course) => (
                <div key={course}>
                  <span />
                  {course}
                </div>
              ))}
            </div>
          </>
        ) : (
          <>
            <h3>{page.title}</h3>
            {page.lines.length > 1 ? (
              <>
                <p>{page.lines[0]}</p>
                <ul>
                  {page.lines.slice(1).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </>
            ) : (
              <p>{page.lines[0]}</p>
            )}
            <code>{page.code}</code>
          </>
        )}
      </div>
    </div>
  );
}
