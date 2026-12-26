import { psError } from './errors';
import type { Stage } from './parse';

/** A parameter a command understands. Everything here is in the real command's syntax. */
export interface Param {
  name: string;
  aliases?: string[];
  position?: number; // can be given without its name, in this place
  isSwitch?: true; // on or off, with no value after it
  values?: string[]; // what Tab offers after it
}

export type Bound = Map<string, string[]>;

/**
 * Matches typed words to parameters: any case, any clear shortening, and bare words by position.
 * https://learn.microsoft.com/powershell/module/microsoft.powershell.core/about/about_parameters
 */
export function bind(
  stage: Stage,
  command: { name: string; errorId: string; params: Param[] },
): { bound: Bound } | { error: string } {
  const bound: Bound = new Map();
  const bare: string[][] = [];
  const fail = (message: string, id: string) => ({
    error: psError({
      from: command.name,
      message,
      line: stage.text,
      about: `InvalidArgument: (:) [${command.name}], ParameterBindingException`,
      id: `${id},${command.errorId}`,
    }),
  });

  for (let i = 0; i < stage.words.length; i++) {
    const word = stage.words[i];
    if (!word) break;
    const text = word.list[0] ?? '';
    if (word.quoted || !/^-[A-Za-z]/.test(text)) {
      bare.push(word.list);
      continue;
    }
    const [typed = '', joined] = split(text.slice(1));
    const matches = find(typed, command.params);
    if (matches.length > 1) {
      return fail(
        `Parameter cannot be processed because the parameter name '${typed}' is ambiguous. Possible matches include: ${matches.map((param) => `-${param.name}`).join(' ')}.`,
        'AmbiguousParameter',
      );
    }
    const [param] = matches;
    if (!param) {
      return fail(
        `A parameter cannot be found that matches parameter name '${typed}'.`,
        'NamedParameterNotFound',
      );
    }
    if (param.isSwitch) {
      if (joined?.toLowerCase() !== '$false') bound.set(param.name, ['true']);
      continue;
    }
    const value = joined ? [joined, ...word.list.slice(1)] : stage.words[++i]?.list;
    if (!value) {
      return fail(
        `Missing an argument for parameter '${param.name}'. Specify a parameter of type 'System.String' and try again.`,
        'MissingArgument',
      );
    }
    bound.set(param.name, value);
  }

  const places = command.params
    .filter((param) => param.position !== undefined && !bound.has(param.name))
    .sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  for (const value of bare) {
    const param = places.shift();
    if (!param) {
      return fail(
        `A positional parameter cannot be found that accepts argument '${value.join(',')}'.`,
        'PositionalParameterNotFound',
      );
    }
    bound.set(param.name, value);
  }
  return { bound };
}

function split(text: string): [string, string | undefined] {
  const colon = text.indexOf(':');
  return colon < 0 ? [text, undefined] : [text.slice(0, colon), text.slice(colon + 1) || undefined];
}

function find(typed: string, params: Param[]): Param[] {
  const want = typed.toLowerCase();
  const names = (param: Param) =>
    [param.name, ...(param.aliases ?? [])].map((n) => n.toLowerCase());
  const exact = params.filter((param) => names(param).includes(want));
  return exact.length
    ? exact
    : params.filter((param) => names(param).some((n) => n.startsWith(want)));
}
