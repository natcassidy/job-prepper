/**
 * How PowerShell lays out objects. The real width of a column follows the window, so ours are as
 * narrow as `Format-Table -AutoSize` makes them, to fit a phone.
 * https://learn.microsoft.com/powershell/scripting/samples/using-format-commands-to-change-output-view
 */

export type Item = Record<string, string>;

/** How wide our console window is. Tables cut off what doesn't fit, and lists wrap it. */
const WIDE = 120;
const LIST = 84; // narrower than the window, so a wrapped list fits beside the notes

export interface Column {
  head: string;
  from?: string; // the property it shows, when the heading differs
  width?: number; // at least this wide
}

const tooLong = new RegExp(`^(.{${WIDE - 3}}).{4,}$`);

export function table(items: Item[], columns: (string | Column)[]): string {
  const cells = columns.map((column) => {
    const {
      head,
      from = head,
      width = 0,
    }: Column = typeof column === 'string' ? { head: column } : column;
    const values = items.map((item) => firstLine(property(item, from) ?? ''));
    return { head, values, wide: Math.max(width, head.length, ...values.map((v) => v.length)) };
  });
  const row = (pick: (cell: (typeof cells)[number]) => string) =>
    cells
      .map((cell) => pick(cell).padEnd(cell.wide))
      .join(' ')
      .trimEnd()
      .replace(tooLong, '$1...');
  return [
    '',
    row((cell) => cell.head),
    row((cell) => '-'.repeat(cell.head.length)),
    ...items.map((_, i) => row((cell) => cell.values[i] ?? '')),
    '',
  ].join('\n');
}

export function list(items: Item[], columns?: string[]): string {
  const blocks = items.map((item) => {
    const heads = columns ?? Object.keys(item);
    const wide = Math.max(...heads.map((head) => head.length));
    return heads
      .map((head) => `${head.padEnd(wide)} : ${wrap(property(item, head) ?? '', wide + 3)}`)
      .join('\n');
  });
  return ['', blocks.join('\n\n'), ''].join('\n');
}

/** A new heading each time the value changes, as PowerShell does. It doesn't sort them first. */
export function groups(items: Item[], by: string): Item[][] {
  const found: Item[][] = [];
  for (const item of items) {
    const last = found.at(-1);
    if (last?.[0]?.[by] === item[by]) last?.push(item);
    else found.push([item]);
  }
  return found;
}

/** A table has one line for each item, so the rest of a longer message is left out. */
function firstLine(value: string): string {
  const [first = '', ...rest] = value.split('\n');
  return rest.length ? `${first}...` : first;
}

/** Breaks between words, and lines the rest up under the start of the value. */
function wrap(value: string, indent: number): string {
  const lines: string[] = [];
  for (const own of value.split('\n')) {
    lines.push('');
    for (const word of own.split(' ')) {
      const line = lines.at(-1) ?? '';
      if (line && indent + line.length + 1 + word.length > LIST) lines.push(word);
      else lines[lines.length - 1] = line ? `${line} ${word}` : word;
    }
  }
  return lines.map((line, i) => (i && line ? ' '.repeat(indent) + line : line)).join('\n');
}

/** Property names ignore case, like everything else in PowerShell. */
export function property(item: Item, name: string): string | undefined {
  return item[realName(item, name) ?? ''];
}

export function realName(item: Item | undefined, name: string): string | undefined {
  return Object.keys(item ?? {}).find((key) => key.toLowerCase() === name.toLowerCase());
}

/** '2026-11-14T23:59:59' as PowerShell prints it on a computer set to English (Canada). */
export function when(time: string): string {
  const [date = '', clock = '00:00:00'] = time.split('T');
  const [h = '0', m = '00', s = '00'] = clock.split(':');
  const hour = Number(h);
  return `${date} ${hour % 12 || 12}:${m}:${s} ${hour < 12 ? 'AM' : 'PM'}`;
}
