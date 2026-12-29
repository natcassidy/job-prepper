import { type ReactNode, useEffect, useRef } from 'react';

/**
 * What a “Change” button opens. It appears below a table that can be longer than the screen, so it
 * brings itself into sight and takes focus.
 */
export function Editor(props: {
  name: string;
  className: string | undefined;
  children: ReactNode;
}) {
  const { name, className, children } = props;
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus({ preventScroll: true });
    box.current?.scrollIntoView({ block: 'nearest' });
  }, []);
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset would draw its own box
    <div ref={box} role="group" aria-label={name} tabIndex={-1} className={className}>
      {children}
    </div>
  );
}
