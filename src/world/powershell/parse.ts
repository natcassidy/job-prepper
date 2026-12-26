/**
 * Splits a typed line the way PowerShell does, as far as this app needs: quotes, commas and pipes.
 * PowerShell itself treats curly quotes as quotes and long dashes as dashes, so pasted text works.
 * https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_quoting_rules
 */

/** One word of a command. `list` holds more than one value when they were joined by commas. */
export interface Word {
  list: string[];
  quoted: boolean;
}

export interface Stage {
  name: string;
  words: Word[];
  text: string;
}

const folders: Record<string, string> = {
  systemroot: 'C:\\Windows',
  windir: 'C:\\Windows',
};

function tidy(line: string): string {
  return line
    .replace(/[\u00a0\u2007\u202f\s]+/g, ' ')
    .replace(/[\u2018\u2019\u201a\u201b]/g, "'")
    .replace(/[\u201c\u201d\u201e]/g, '"')
    .replace(/(^| )[\u2013\u2014\u2015](?=\w)/g, '$1-')
    .replace(/\$env:(\w+)/gi, (whole, name: string) => folders[name.toLowerCase()] ?? whole)
    .replace(/^ ?(?:\[[^\]]+\]: ?)?PS(?: [A-Za-z]:\\[^>]*)?> ?/, '') // a prompt that was copied along with the command
    .trim();
}

type Token = { is: 'word'; text: string; quoted: boolean } | { is: 'comma' } | { is: 'pipe' };

function tokens(line: string): (Token & { at: number })[] {
  const found: (Token & { at: number })[] = [];
  let i = 0;
  while (i < line.length) {
    const at = i;
    const c = line[i];
    if (c === ' ') i++;
    else if (c === ',') {
      found.push({ is: 'comma', at });
      i++;
    } else if (c === '|') {
      found.push({ is: 'pipe', at });
      i++;
    } else if (line.startsWith('@{', i)) {
      // A hashtable is one value, spaces and all: @{LogName='Security'; Id=4740}
      const end = line.indexOf('}', i);
      i = end < 0 ? line.length : end + 1;
      found.push({ is: 'word', text: line.slice(at, i), quoted: true, at });
    } else if (c === '(') {
      // So is a command inside brackets: (Read-Host "New password" -AsSecureString)
      const end = line.indexOf(')', i);
      i = end < 0 ? line.length : end + 1;
      found.push({ is: 'word', text: line.slice(at, i), quoted: true, at });
    } else {
      let text = '';
      let quoted = false;
      while (i < line.length && !' ,|'.includes(line[i] as string)) {
        const quote = line[i];
        if (quote === '"' || quote === "'") {
          quoted = true;
          const end = line.indexOf(quote, i + 1);
          text += line.slice(i + 1, end < 0 ? undefined : end);
          i = end < 0 ? line.length : end + 1;
        } else text += line[i++];
      }
      found.push({ is: 'word', text, quoted, at });
    }
  }
  return found;
}

/** The stages of a pipeline, tidied. An empty line has none. */
export function parse(typed: string): { line: string; stages: Stage[] } {
  const line = tidy(typed);
  const stages: Stage[] = [];
  let words: Word[] = [];
  let joining = false;
  let start = 0;

  const finish = (end: number) => {
    const [first, ...rest] = words;
    if (first)
      stages.push({ name: first.list.join(','), words: rest, text: line.slice(start, end).trim() });
    words = [];
    joining = false;
  };

  for (const token of tokens(line)) {
    if (token.is === 'pipe') {
      finish(token.at);
      start = token.at + 1;
    } else if (token.is === 'comma') joining = true;
    else {
      const last = words.at(-1);
      if (joining && last && words.length > 1) last.list.push(token.text);
      else words.push({ list: [token.text], quoted: token.quoted });
      joining = false;
    }
  }
  finish(line.length);
  return { line, stages };
}
