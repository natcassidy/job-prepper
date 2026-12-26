import type { World } from '../engine/contract';
import { commandsOn } from './console';

/**
 * What Tab offers for the last word of a line, as whole lines: command names, then parameters, then
 * the few values that some of those take, or folders one at a time. After help it's a command's name
 * again. It never offers a site, an address or a machine. Those are for the learner to work out.
 */
export function complete(world: World, on: string, line: string): string[] {
  // A word with a space in it starts with a quote, and runs on past the space.
  const [, start = '', word = ''] = /^((?:[^"]|"[^"]*")*?)("[^"]*|[^\s"]*)$/.exec(line) ?? [];
  const commands = commandsOn(world, on);
  const want = word.replace(/^"/, '').toLowerCase();
  const offer = (found: string[]) =>
    [...new Set(found)]
      .filter((each) => each.toLowerCase().startsWith(want) && each.toLowerCase() !== want)
      .sort((a, b) => a.localeCompare(b))
      .map((each) => start + (/\s/.test(each) || word.startsWith('"') ? `"${each}` : each));

  if (/(^|\|)\s*$/.test(start)) {
    if (!word) return [];
    return offer(start.includes('|') ? pipes : commands.map((command) => command.name));
  }
  const name = /([^\s|]+)[^|]*$/.exec(start)?.[1]?.toLowerCase();
  const command = commands.find((each) =>
    [each.name, ...(each.aliases ?? [])].some((known) => known.toLowerCase() === name),
  );
  if (word.startsWith('-')) return offer((command?.params ?? []).map((param) => `-${param.name}`));
  const [, after] = / -(\w+) $/.exec(start) ?? [];
  const { values } =
    command?.params?.find((param) => param.name.toLowerCase() === after?.toLowerCase()) ?? {};
  if (values) return offer(values);
  if (!word) return [];
  if (command?.name === 'help') return offer(commands.map((each) => each.name));
  const { paths = [] } = command ?? {};
  return offer(
    (Array.isArray(paths) ? paths : paths(world, on)).map((path) => {
      const end = path.indexOf('\\', want.length);
      return end < 0 ? path : path.slice(0, end + 1);
    }),
  );
}

const pipes = ['Select-Object', 'Sort-Object', 'Format-List', 'Format-Table'];
