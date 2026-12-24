import { type ReactNode, useEffect, useRef } from 'react';
import parts from './parts.module.css';

/** The first page the browser opens keeps the browser's own focus. Every later one takes it. */
let opened = false;

/** One screen: sets the tab's title, and moves focus to the heading when the learner arrives. */
export function Page({ title, children }: { title: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    document.title = `${title} · Job Prepper`;
  }, [title]);

  useEffect(() => {
    if (opened) heading.current?.focus();
    // After this turn, because StrictMode runs effects twice in development.
    const timer = setTimeout(() => {
      opened = true;
    });
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={parts.page}>
      <h1 ref={heading} tabIndex={-1}>
        {title}
      </h1>
      {children}
    </div>
  );
}
