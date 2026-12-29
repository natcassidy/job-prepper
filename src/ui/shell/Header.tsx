import type { Route } from '../route';
import styles from './shell.module.css';

const links = [
  { page: 'today', label: 'Today' },
  { page: 'notebook', label: 'Notebook' },
  { page: 'network', label: 'Network' },
] as const;

export function Header({ page }: { page: Route['page'] }) {
  return (
    <header className={styles.header}>
      <div className={styles.bar}>
        <p className={styles.name}>
          <Mark />
          Job Prepper
        </p>
        <nav aria-label="Main">
          <ul className={styles.nav}>
            {links.map((link) => (
              <li key={link.page}>
                <a href={`#${link.page}`} aria-current={link.page === page ? 'page' : undefined}>
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </div>
    </header>
  );
}

/** A live cable that stops just short of the next step. Same drawing as public/mark.svg. */
function Mark() {
  return (
    <svg className={styles.mark} viewBox="0 0 24 24" aria-hidden="true">
      <path strokeWidth="5" d="M3 12h7" />
      <circle cx="18" cy="12" r="4" strokeWidth="3" />
    </svg>
  );
}
