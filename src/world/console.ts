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
      return {
        text: '',
        observed: [],
        known: false,
        note: `${first.name} is a real command, but this console doesn’t have it. Type help for what works here.`,
      };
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
    if (!kind) {
      return { text: notRecognized(pipe.name, line), observed: [], known: false, note: tryHelp };
    }
    if (!objects) {
      return { text: output.text ?? '', observed: plain(observed), known: true, ...extra };
    }
    if (kind !== 'select') shape = kind;
    const wanted = pipe.words
      .filter((word) => word.quoted || !word.list[0]?.startsWith('-'))
      .flatMap((word) => word.list);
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
  const visible = asList
    ? listed
    : layout.map((column) => (typeof column === 'string' ? column : (column.from ?? column.head)));
  const drawn = (some: Item[]) =>
    some.length === 0 ? '' : asList ? list(some, listed) : table(some, layout);
  const by = columns || shape ? undefined : objects.groupBy;
  const text = by
    ? groups(items, by)
        .map((group) => `\n\n   ${by}: ${group[0]?.[by]}\n${drawn(group)}`)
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

function plain(seen: Seen[]): Observation[] {
  return seen.map((one) => ('saw' in one ? one.saw : one) as Observation);
}

const pipeKinds: Record<string, 'select' | 'table' | 'list'> = {
  'select-object': 'select',
  select: 'select',
  'format-table': 'table',
  ft: 'table',
  'format-list': 'list',
  fl: 'list',
};
