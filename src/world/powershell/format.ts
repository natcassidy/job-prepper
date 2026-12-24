/**
 * How PowerShell lays out objects. The real width of a column follows the window, so ours are as
 * narrow as `Format-Table -AutoSize` makes them, to fit a phone.
 * https://learn.microsoft.com/powershell/scripting/samples/using-format-commands-to-change-output-view
 */

export type Item = Record<string, string>;

export interface Column {
  head: string;
  from?: string; // the property it shows, when the heading differs
  width?: number; // at least this wide
}

export function table(items: Item[], columns: (string | Column)[]): string {
  const cells = columns.map((column) => {
    const {
      head,
      from = head,
      width = 0,
    }: Column = typeof column === 'string' ? { head: column } : column;
    const values = items.map((item) => property(item, from) ?? '');
    return { head, values, wide: Math.max(width, head.length, ...values.map((v) => v.length)) };
  });
  const row = (pick: (cell: (typeof cells)[number]) => string) =>
    cells
      .map((cell) => pick(cell).padEnd(cell.wide))
      .join(' ')
      .trimEnd();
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
    return heads.map((head) => `${head.padEnd(wide)} : ${property(item, head) ?? ''}`).join('\n');
  });
  return ['', blocks.join('\n\n'), ''].join('\n');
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
