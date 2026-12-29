/** A plain definition, in terms a developer knows. Two sentences at most. */
export interface Term {
  name: string; // as shown at the top of the definition
  words: string[]; // how it appears in sentences. Matched as whole words, in this case
  means: string;
  unless?: string; // what follows the word when it means something else: 'listening' to a microphone
}

// Each file adds its own terms, so a new ticket never means editing a shared list.
const files = import.meta.glob<{ terms: Term[] }>(['./*.ts', '!./index.ts', '!**/*.test.ts'], {
  eager: true,
});

export const terms: Term[] = Object.values(files).flatMap((file) => file.terms);

const byWord = new Map(terms.flatMap((term) => term.words.map((word) => [word, term] as const)));
const longestFirst = [...byWord.keys()].sort((a, b) => b.length - a.length);
const pattern = new RegExp(`(?<![\\w-])(?:${longestFirst.join('|')})(?![\\w-])`, 'g');

/**
 * Splits a sentence into text and terms. Each term counts once: after that it's just a word. `not`
 * is a term that would be the wrong one here: a port on a switch isn't a port number.
 */
export function findTerms(text: string, not?: string): (string | { word: string; term: Term })[] {
  const parts: (string | { word: string; term: Term })[] = [];
  const met = new Set<Term>();
  let end = 0;
  for (const match of text.matchAll(pattern)) {
    const [word] = match;
    const term = byWord.get(word);
    if (!term || met.has(term) || term.name === not) continue;
    if (term.unless && text.startsWith(term.unless, match.index + word.length)) continue;
    met.add(term);
    if (match.index > end) parts.push(text.slice(end, match.index));
    parts.push({ word, term });
    end = match.index + word.length;
  }
  if (end < text.length) parts.push(text.slice(end));
  return parts;
}
