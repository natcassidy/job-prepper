import { type CSSProperties, Fragment } from 'react';
import { lines } from './lines';
import styles from './Printed.module.css';

/** What a console printed. A long value in a list wraps under where it starts; a table never wraps. */
export function Printed({ text, marks = [] }: { text: string; marks?: string[] }) {
  const all = lines(text);
  const last = marks.map((mark) => all.findLastIndex((each) => each.text.includes(mark)));
  return all.map((each, i) => {
    const here = marks.filter((_, at) => last[at] === i);
    return (
      <span
        // biome-ignore lint/suspicious/noArrayIndexKey: output never changes once it's printed
        key={i}
        className={
          each.within ? styles.within : each.under === undefined ? styles.whole : styles.entry
        }
        style={{ '--under': `${each.within ?? each.under ?? 0}ch` } as CSSProperties}
      >
        <Marked text={each.text} marks={here} />
        {'\n'}
      </span>
    );
  });
}

/** Marks the last place each part appears: answers come after the settings that led to them. */
export function Marked({ text, marks }: { text: string; marks: string[] }) {
  const spots = marks
    .map((mark) => ({ from: text.lastIndexOf(mark), length: mark.length }))
    .filter(({ from }) => from >= 0)
    .sort((a, b) => a.from - b.from)
    .filter(
      (spot, i, all) => i === 0 || spot.from >= (all[i - 1]?.from ?? 0) + (all[i - 1]?.length ?? 0),
    );
  let end = 0;
  return (
    <>
      {spots.map(({ from, length }) => {
        const before = text.slice(end, from);
        end = from + length;
        return (
          <Fragment key={from}>
            {before}
            <mark>{text.slice(from, end)}</mark>
          </Fragment>
        );
      })}
      {text.slice(end)}
    </>
  );
}
