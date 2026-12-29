import type { Observation, World } from '../engine/contract';
import type { Call, Command, Output, Seen } from './command';
import { bind } from './powershell/bind';
import { notRecognized } from './powershell/errors';
import { type Column, groups, type Item, list, realName, table } from './powershell/format';
import { parse, type Stage } from './powershell/parse';
import { real } from './real';

// Each file adds its own commands, so a new one never means editing a shared list.
const files = import.meta.glob<{ commands: Command[] }>(['./commands/*.ts', '!**/*.test.ts'], {
  eager: true,
});
const all: Command[] = Object.values(files).flatMap((file) => file.commands);

export interface Ran {
  text: string;
  observed: Observation[];
  known: boolean; // false when the console doesn't have that command
  change?: (draft: World) => void;
  note?: string;
}

const tryHelp = 'This console knows only some commands. Type help to list them.';

/** The commands one machine has, for `help` and completion. */
export function commandsOn(world: World, on: string): Command[] {
  const machine = world.machines?.[on];
  if (!machine) return [];
  return all
    .filter((command) => !command.on || command.on(machine, world))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** The command a line starts with, on whichever machine has it. */
export function commandFor(line: string): Command | undefined {
  const [first] = parse(line).stages;
  return first && find(first.name, all);
}

/** What a line gives a command for one of its options, however the option was shortened. */
export function given(line: string, option: string): string | undefined {
  const [first] = parse(line).stages;
  const command = first && find(first.name, all);
  if (!first || !command?.params) return undefined;
  const { name, errorId = name, params } = command;
  const result = bind(first, { name, errorId, params });
  return 'bound' in result ? result.bound.get(option)?.[0] : undefined;
}

/** `ipconfig/all` works in the old Command Prompt, but PowerShell needs the space. */
function space(typed: string, world: World, on: string): string | undefined {
  const [, name = '', option = ''] = /^([\w-]+)(\/\w+)$/.exec(typed) ?? [];
  return find(name, commandsOn(world, on))
    ? `PowerShell needs a space before the option: ${name} ${option}`
    : undefined;
}

/** Types one line on one machine. */
export function type(world: World, on: string, typed: string): Ran {
  const machine = world.machines?.[on];
  if (!machine) throw new Error(`There is no machine called ${on}`);

  const { line, stages } = parse(typed);
  const [first, ...pipes] = stages;
  if (!first) return { text: '', observed: [], known: true };

  const command = find(first.name, commandsOn(world, on));
  if (!command) {
    const elsewhere = find(first.name, all);
    // Never call a real command unknown. That would teach something false.
    if (!elsewhere && real.has(first.name.toLowerCase().replace(/\.exe$/, ''))) {
      return missing(first.name);
    }
    return {
      text: notRecognized(first.name, line),
      observed: [],
      known: false,
      note: elsewhere
        ? `${machine.label} doesn’t have that command. Another machine might.`
        : (space(first.name, world, on) ?? tryHelp),
    };
  }

  let bound = new Map<string, string[]>();
  if (command.params) {
    const result = bind(first, {
      name: command.name,
      errorId: command.errorId ?? command.name,
      params: command.params,
    });
    if ('error' in result) return { text: result.error, observed: [], known: true };
    bound = result.bound;
  }

  const call: Call = {
    world,
    on,
    machine,
    line,
    words: first.words.map((word) => word.list.join(',')),
    get: (param) => bound.get(param)?.[0],
    all: (param) => bound.get(param) ?? [],
    has: (param) => bound.has(param),
  };
  return finish(command.run(call), pipes, line);
}

function find(typed: string, commands: Command[]): Command | undefined {
  const want = typed.toLowerCase();
  const names = (command: Command) => [command.name, ...(command.aliases ?? [])];
  return (
    commands.find((command) => names(command).some((name) => name.toLowerCase() === want)) ??
    commands.find((command) => !command.params && `${command.name}.exe` === want)
  );
}

/** Runs the rest of a pipeline, and leaves out anything the learner can't see any more. */
function finish(output: Output, pipes: Stage[], line: string): Ran {
  const { objects, observed = [], change, note } = output;
  const extra = { ...(change && { change }), ...(note && { note }) };
  let columns: string[] | undefined;
  let shape: 'table' | 'list' | undefined;
  let items = objects?.items ?? [];

  for (const pipe of pipes) {
    const kind = pipeKinds[pipe.name.toLowerCase()];
    if (!kind && real.has(pipe.name.toLowerCase())) return missing(pipe.name);
    if (!kind) {
      return { text: notRecognized(pipe.name, line), observed: [], known: false, note: tryHelp };
    }
    if (!objects) {
      return { text: output.text ?? '', observed: plain(observed), known: true, ...extra };
    }
    const { names: wanted, first, last, descending } = asked(pipe);
    if (kind === 'sort') {
      const by = realName(items[0], wanted[0] ?? '');
      if (by) items = [...items].sort((a, b) => order(a[by], b[by]) * (descending ? -1 : 1));
      continue;
    }
    if (kind !== 'select') shape = kind;
    if (first) items = items.slice(0, first);
    if (last) items = items.slice(-last);
    if (wanted.length === 0) continue;
    columns = wanted.includes('*')
      ? Object.keys(items[0] ?? {})
      : wanted.map((name) => realName(items[0], name) ?? name);
    const keep = columns;
    items = items.map((item) => Object.fromEntries(keep.map((head) => [head, item[head] ?? ''])));
  }

  if (!objects)
    return { text: output.text ?? '', observed: plain(observed), known: true, ...extra };

  // With nothing chosen, PowerShell uses the command's own layout. With five or more properties it
  // switches from a table to a list.
  const layout: (string | Column)[] = columns ?? objects.layout ?? [];
  const asList = shape === 'list' || (!shape && (columns ? columns.length > 4 : !objects.layout));
  const listed = columns ?? objects.list ?? Object.keys(items[0] ?? {});
  // A column can show a shorter form of its property. Either name says what's on screen.
  const visible = asList
    ? listed
    : layout.flatMap((column) =>
        typeof column === 'string' ? [column] : [column.head, column.from ?? column.head],
      );
  const drawn = (some: Item[]) =>
    some.length === 0 ? '' : asList ? list(some, listed) : table(some, layout);
  const by = columns || shape ? undefined : objects.groupBy;
  const text = by
    ? groups(items, by)
        .map((group) => `\n\n${heading(by, group[0]?.[by])}\n${drawn(group)}`)
        .join('')
    : drawn(items);
  const before = columns || shape ? '' : (objects.before ?? '');
  const cut = !asList && /\.\.\.$/m.test(text);
  return {
    text: `${before}${text}`,
    observed: observed.flatMap((seen) =>
      !('saw' in seen)
        ? [seen as Observation]
        : (seen.in as string[]).every((head) => visible.includes(head)) &&
            text.includes((seen.text as string | undefined) ?? '')
          ? [seen.saw as Observation]
          : [],
    ),
    known: true,
    ...extra,
    ...(cut && {
      note: 'PowerShell cuts off what doesn’t fit. Add | Format-List to read all of it.',
    }),
  };
}

/** PowerShell indents the heading for a folder one space further than the others. */
const heading = (by: string, value = '') =>
  by === 'Directory' ? `    Directory: ${value}\n` : `   ${by}: ${value}`;

function plain(seen: Seen[]): Observation[] {
  return seen.map((one) => ('saw' in one ? one.saw : one) as Observation);
}

/** What a pipe was asked for: properties, and how many of the first or the last. */
function asked(pipe: Stage) {
  const names: string[] = [];
  const counts: Record<string, number> = {};
  let descending = false;
  const words = [...pipe.words];
  for (let word = words.shift(); word; word = words.shift()) {
    const option = word.quoted ? undefined : /^-(\w+)/.exec(word.list[0] ?? '')?.[1]?.toLowerCase();
    if (!option) names.push(...word.list);
    else if (option === 'first' || option === 'last') {
      counts[option] = Number(words.shift()?.list[0]) || 0;
    } else if ('descending'.startsWith(option)) descending = true;
  }
  return { names, first: counts.first, last: counts.last, descending };
}

/** Numbers by size, dates by when they are, and anything else by its letters. */
function order(a = '', b = ''): number {
  const both = [a, b].map((each) => Number(each.replace(/,/g, '')));
  if (!both.some(Number.isNaN)) return (both[0] ?? 0) - (both[1] ?? 0);
  return sortable(a).localeCompare(sortable(b));
}

/** '2027-04-12 1:38:20 PM' as '2027-04-12 13:38:20', so its letters are in order too. */
const sortable = (value: string) =>
  value.replace(
    /^(\S+)\s+(\d+)(:\S+) ([AP])M$/,
    (_, day: string, hour: string, rest: string, half: string) =>
      `${day} ${String((Number(hour) % 12) + (half === 'P' ? 12 : 0)).padStart(2, '0')}${rest}`,
  );

function missing(name: string): Ran {
  return {
    text: '',
    observed: [],
    known: false,
    note: `${name} is a real command, but this console doesn’t have it. Type help for what works here.`,
  };
}

const pipeKinds: Record<string, 'select' | 'table' | 'list' | 'sort'> = {
  'sort-object': 'sort',
  sort: 'sort',
  'select-object': 'select',
  select: 'select',
  'format-table': 'table',
  ft: 'table',
  'format-list': 'list',
  fl: 'list',
};
