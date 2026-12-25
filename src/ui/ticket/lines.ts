export interface Printed {
  text: string;
  under?: number; // in a list, how far in its value starts
  within?: number; // a line of its own in a longer value, and how far in that value starts
}

/**
 * The lines of some output. PowerShell breaks a long value in a list to fit its window and lines the
 * rest up under it. Ours has windows of every width, so those lines are joined up again here, and
 * the page breaks them where it has to. netsh sets its lists in from the edge.
 */
export function lines(text: string): Printed[] {
  const found: Printed[] = [];
  let within = 0;
  for (const line of text.split('\n')) {
    const label = /^ *[A-Za-z][\w ():]*? +: (?=\S)|^[A-Za-z][\w ()]*? : /.exec(line)?.[0];
    const above = found.at(-1);
    const more = within > 0 && line.trim() && line.startsWith(' '.repeat(within));
    if (label) {
      within = label.length;
      found.push({ text: line, under: within });
    } else if (more && above?.under) {
      above.text += ` ${line.trim()}`;
    } else if (more) found.push({ text: line.slice(within), within });
    else found.push({ text: line });
  }
  return found;
}
