/**
 * The shape every ticket is written in. One shape covers servers and classrooms.
 *
 * Status: default. Session 2 moves this file to src/engine/contract.ts and owns it from then on.
 * It was tried on two tickets (one server, one classroom, three causes each) with a throwaway engine
 * before any app code existed, so the shape is known to work. Names and details are open to change
 * until more tickets depend on them.
 */

export type Round = 'guided' | 'hints' | 'solo';
export type StepState = 'working' | 'broken';
export type Group = 'reach' | 'sign-in' | 'overnight' | 'classroom';

/**
 * Something the learner does. A check button and a typed command produce the same Action,
 * so clicking in round one and typing in round three go through the same code.
 */
export type Action =
  | { do: 'run'; on: string; command: string } // type a command on a machine
  | { do: 'look'; at: string } // read a screen, a light, a label or a document
  | { do: 'set'; thing: string; control: string; to: string }; // press, plug, turn or choose

/** What an action proved, in a form that facts can match. Never shown to the learner. */
export type Observation = { topic: string } & Record<string, string | number | boolean>;

/** Matches an observation when every field given here is equal. */
export type Pattern = { topic: string } & Record<string, string | number | boolean>;

/** What appears in the workspace after an action. */
export type Show =
  | { as: 'terminal'; text: string }
  | { as: 'document'; title: string; rows: [label: string, value: string][] }
  | { as: 'room' }; // the classroom redraws itself from the world

export interface Result {
  world: World; // unchanged for checks, updated by fixes
  show: Show;
  observed: Observation[];
}

/**
 * The simulated facts a ticket runs on. Plain data. Commands and controls read it and fixes change
 * it, so a fix made in one place shows up everywhere. Each part is optional; add parts as tickets
 * need them.
 */
export interface World {
  now: string; // local date and time of the story, such as '2026-03-09T08:40'
  machines?: Record<string, Machine>;
  dnsServers?: Record<string, DnsServer>; // by IP address
  listeners?: Listener[]; // what answers on the network
  documents?: Record<string, { title: string; rows: [label: string, value: string][] }>;
  room?: VideoRoom;
}

export interface Machine {
  label: string; // 'Dana’s laptop'
  ip: string;
  dns: string[];
  hosts?: Record<string, string>; // name to address
  dnsCache?: Record<string, string>;
  services?: Record<string, 'Running' | 'Stopped'>;
  certificates?: { subject: string; issuer: string; notAfter: string }[];
}

export interface DnsServer {
  label: string;
  records: Record<string, { address: string; ttl: number }>;
}

export interface Listener {
  ip: string;
  port: number;
  label: string;
  site?: string; // the web site served here, if any
}

export interface VideoRoom {
  laptop: { mode: 'PC screen only' | 'Duplicate' | 'Extend' | 'Second screen only'; pluggedInto: '1' | '2' };
  cable: { id: string; good: boolean };
  spareCable: { id: string; good: boolean };
  switcher: { input: '1' | '2' };
  projector: { power: 'on' | 'off'; source: 'HDMI 1' | 'HDMI 2'; blanked: boolean };
}

export interface Ticket {
  id: string; // names the symptom, never the cause, because it can show in the address bar
  title: string; // in the caller's words
  group: Group;
  skills: string[];
  minutesToClass?: number; // classroom tickets only
  caller: { name: string; role: string };
  chainIntro: string; // 'For Dana to open the site, each of these has to work'
  steps: Step[];
  questions: { id: string; text: string }[];
  facts: Fact[];
  decoys: { id: string; label: string }[]; // causes that are offered but never true here
  fixes: Fix[];
  healthy: World;
  causes: Cause[]; // three or more
  lab?: Lab; // server tickets: the same fault on a real machine
  goal: { label: string; action: Action; expect: Pattern }[]; // all must pass to close the ticket
  sources: { title: string; url: string; checks: string }[];
}

/** One link in the chain. */
export interface Step {
  id: string;
  label: string; // plain words: 'Find the address'
  term: string; // the technical name: 'DNS'
  about: string; // two sentences at most, in terms a developer knows
  checks: Check[];
}

export interface Check {
  id: string;
  label: string; // 'Look up the name'
  action: Action;
  why: string; // the written answer behind “Ask why”
  minutes?: number; // story minutes this takes. Classroom tickets only.
}

/** Something learned. It goes in the learner's notes, and it is the evidence for a diagnosis. */
export interface Fact {
  id: string;
  note: string; // 'The name points to 10.20.4.15'
  means: string; // the explanation shown under the output
  highlight?: string; // the part of the output that matters
  when?: Pattern[]; // learned when any of these is observed
  from?: string[]; // or worked out once all of these facts are known
  shows?: { step: string; state: StepState }; // what it says about a step
}

export interface Fix {
  id: string;
  label: string;
  actions: Action[]; // shown to the learner before they confirm
  risk: string; // what else this could affect
  undo: string; // how to back out
  harm?: string; // set when a careful analyst wouldn't do this, and says why
  minutes?: number; // story minutes this takes. Classroom tickets only.
}

/** An optional exercise on a real Windows Server, for the feel a simulator can't give. */
export interface Lab {
  minutes: number;
  needs: string[]; // 'One Windows Server VM with the DNS role'
  breakIt: string[];
  findIt: string[];
  putItBack: string[];
}

export type Move = { ask: string } | { check: string } | { mark: string; as: StepState };

/** One hidden fault. Each round uses a different one, so an answer can't be memorised. */
export interface Cause {
  id: string;
  round: Round; // the round it is first used in
  label: string; // as offered when naming the cause
  breaks: string; // step id
  says: string; // the caller's opening words
  answers: Record<string, { says: string; facts?: string[] }>; // by question id
  change: (world: World) => void; // turns a copy of the healthy world into this fault
  path: Move[]; // the worked example. The walkthrough test plays it too.
  provenBy: string[][]; // any one complete set of facts is enough evidence
  notThese: Record<string, string>; // why each other cause doesn't fit, citing the evidence
  solvedBy: string[][]; // fix ids. Any one complete list solves it.
  workaround?: string; // classroom: a fix id that gets the class running first
  writeUp: { cause: string; fix: string; prevent: string; mention: string[] };
}
