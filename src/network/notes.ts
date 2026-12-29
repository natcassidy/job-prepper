import type { Command } from '../world/command';
import { calls } from './calls';
import { type Fault, faults } from './faults';
import { knownAs } from './windows';

/** What the Notebook keeps of the Network screen. Only calls that are over, so it gives nothing away. */
export interface Kept {
  at: string;
  helped: boolean;
  commands?: string[];
}

export interface Found {
  id: string;
  title: string;
  helped: boolean;
  fault: Fault;
  commands: { line: string; command: NotedCommand }[];
}

export type NotedCommand = Pick<Command, 'name' | 'summary' | 'source'>;

export function foundFaults(network: Record<string, Kept> = {}): Found[] {
  return calls.flatMap(({ id, title }) => {
    const kept = network[id];
    const fault = faults[id]?.[0];
    if (!kept || !fault) return [];
    const lines = Array.isArray(kept.commands) ? kept.commands : [];
    const commands = lines.flatMap((line) => {
      const command = knownAs(line);
      return command ? [{ line, command }] : [];
    });
    return [{ id, title, helped: kept.helped, fault, commands }];
  });
}

/** Everything they've read about a fault once it's found. */
export function wordsOf({ fault }: Found): string {
  return [fault.was, ...fault.trail.map(({ says }) => says), fault.prevent].join(' ');
}
