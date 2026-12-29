export interface Printed {
  text: string;
  under?: number; // in a list, how far in its value starts
}

const named =
  /^ *[A-Za-z][\w ():]*? +: (?=\S)|^[A-Za-z][\w ()]*? : |^ {3}[A-Z][\w ().-]*? : (?=\S)|^ {4}\+ \w+ *: /;

const sentence = (line: string) =>
  /^\S/.test(line) &&
  !/^=+$/.test(line) &&
  !/\S {2,}\S/.test(line) &&
  (line.length > 60 || /^[A-Z].* .*[a-z]\.$/.test(line));

/**
 * The lines of some output. PowerShell breaks a long value in a list to fit its window and lines the
 * rest up under it. Ours has windows of every width, so those lines are joined up again here, and
 * the page breaks them where it has to. netsh and ipconfig set their lists in from the edge.
 *
 * A sentence isn't lined up with anything, so it wraps like any other text. `help` is a list too: a
 * name, then what it does.
 */
export function lines(text: string, help = false): Printed[] {
  const found: Printed[] = [];
  for (const line of text.split('\n')) {
    // Help about one command is set in from the edge, and wraps there.
    const label = (help ? /^\S+ {2,}|^ {4}(?=\S)/ : named).exec(line)?.[0];
    const above = found.at(-1);
    if (label) found.push({ text: line, under: label.length });
    else if (above?.under && line.trim() && line.startsWith(' '.repeat(above.under))) {
      above.text += ` ${line.trim()}`;
    } else if (sentence(line)) {
      found.push({ text: line, under: 0 });
    } else found.push({ text: line });
  }
  return found;
}
