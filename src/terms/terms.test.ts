import { describe, expect, it } from 'vitest';
import { findTerms, terms } from '.';

describe('terms', () => {
  it('finds the longest match, once each, as whole words', () => {
    const found = findTerms('A DNS server answers DNS. Its support is a port, and DNS again.');
    expect(
      found.map((part) => (typeof part === 'string' ? part : part.word.toUpperCase())),
    ).toEqual([
      'A ',
      'DNS SERVER',
      ' answers ',
      'DNS',
      '. Its support is a ',
      'PORT',
      ', and DNS again.',
    ]);
  });

  it('knows a program that listens on a port from someone who listens to a voice', () => {
    const words = (text: string) =>
      findTerms(text).flatMap((part) => (typeof part === 'string' ? [] : part.word));
    expect(words('Nothing is listening on 443.')).toContain('listening');
    expect(words('It’s listening to the laptop.')).toEqual([]);
  });

  it('keeps every definition to two sentences', () => {
    for (const { name, means } of terms) {
      expect(means.match(/[.?!](\s|$)/g)?.length, name).toBeLessThanOrEqual(2);
    }
  });

  it('has one definition per word', () => {
    const words = terms.flatMap((term) => term.words);
    expect(new Set(words).size).toBe(words.length);
  });
});
