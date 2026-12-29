/**
 * The shape every ticket is written in. One shape covers servers and classrooms.
 *
 * Names and details are open to change until session 5. After that a change means updating every
 * ticket (D4).
 */

import type { Skill } from './skills';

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
  // `room` is how the classroom looked while something was being tried, for the drawing.
  | { as: 'document'; title: string; rows: Row[]; room?: VideoRoom }
  | { as: 'browser'; address: string; title: string; lines: string[]; code?: string }
  | { as: 'log'; title: string; events: LoggedEvent[] }
  | { as: 'amounts'; title: string; about?: string; rows: Amount[] }
  | CertificateView;

/** One line of an event log, newest first, with the parts of its message worth reading. */
export interface LoggedEvent {
  at: string;
  id: number;
  from: string; // the program that wrote it
  says: string;
  rows: Row[];
}

/** One line of a list: a folder, a limit, a night's backup, a file. */
export interface Amount {
  name: string;
  says?: string; // '164 GB', when that's what the list is for
  full?: number; // 0 to 1, drawn as a bar
  detail?: string; // 'Newest file: 2027-01-18'
}

/** A server's certificate beside what this computer would compare it with. */
export interface CertificateView {
  as: 'certificate';
  warning?: string; // what Windows says at the top of its own certificate window
  issuedTo: string;
  issuedBy: string;
  validFrom: string;
  validTo: string;
  asked: string; // the name this computer asked for
  today: string; // by this computer's clock
  trust: string; // whether the issuer is in this computer's trusted roots, in words
}

export type Row = [label: string, value: string];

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
  links?: Record<string, { label: string; host: string }>; // an https link someone was sent, by where it is
  documents?: Record<string, { title: string; rows: Row[]; proves?: string }>; // `proves` tells facts apart when a cause changes what a document says
  sockets?: Record<string, { live: boolean }>; // network sockets in the walls, by the number on them
  units?: Record<string, { signIn: string[] }>; // where the domain files its computers, and who may sign in on the ones there
  room?: VideoRoom;
  sound?: SoundRoom;
  lost?: string; // the folder someone's looking for, by its path on the file server
  told?: string; // when the copy was made that they've been told about
}

export interface Machine {
  label: string; // 'Dana’s laptop'
  host: string; // its own name on the network: 'LT-DANA'
  ip: string;
  dns: string[]; // the DNS servers the network hands out
  dnsSet?: string[]; // DNS servers typed in by hand, which win
  hosts?: Record<string, string>; // name to address
  dnsCache?: Record<string, { address: string; ttl: number }>; // saved answers, and seconds left
  services?: Record<string, 'Running' | 'Stopped'>;
  startup?: Record<string, StartType>; // how a service starts. Automatic, unless it's listed here
  firewall?: { on: boolean; lets: FirewallRule[] }; // what can come in. Anything can, if it's left out
  database?: Database;
  certificates?: Certificate[]; // the computer's Personal store
  trustedRoots?: Certificate[]; // the computer's Trusted Root store, apart from the ones Windows has
  intermediates?: Certificate[]; // the computer's Intermediate store: issuers between a certificate and its root
  webCertificate?: string; // by thumbprint, the one its web site is set to use
  userRoots?: Certificate[]; // the same store for one person, which services don't read
  user?: string; // who's signed in
  away?: boolean; // on a home network, not the centre's
  joined?: boolean; // to the centre's domain. Yes, unless it says no
  clock?: string; // when it's been set to something other than the real time
  vpn?: { name: string; server: string }; // its connection to the centre
  failures?: { at: string; code: number }[]; // failed VPN connections in its Application log
  vpnService?: { chosen: string; using: string }; // certificates, by thumbprint. A restart picks up a new choice
  accounts?: Record<string, Account>; // a domain controller's
  lockout?: { threshold: number; minutes: number }; // its rule: this many wrong passwords in this long. 0 never locks
  noted?: Noted[]; // what Windows wrote in its own logs
  socket?: string; // where its network cable goes. It's connected, if this is left out
  untrusted?: boolean; // the domain doesn't recognize this computer's own password any more
  remembers?: string[]; // people who have signed in there before
  unit?: string; // where the domain files it
  rules?: string; // the unit whose rules it has. It picks them up as it starts
  admins?: string[]; // people added to its own Administrators group
  sessions?: Session[]; // who's signed in to it now
  saved?: Saved[]; // passwords kept in Credential Manager
  phones?: { who: string; phone: string; since: string }[]; // on a mail server: when each phone was last given a password
  off?: boolean; // switched off. It's on, if this is left out
  appliance?: boolean; // doesn't run Windows, so nobody types commands on it
  drives?: Record<string, Drive>; // by letter
  folders?: Folder[]; // the ones on its drives that the story is about
  went?: (Folder & { until: string })[]; // folders that were there once, and when they went
  shares?: Record<string, string>; // folders that other computers can open, by the name they see
  maps?: Record<string, string>; // shared folders it shows as drives: S to \\files01\Courses
  limits?: Record<string, number>; // the most a folder may hold, in GB, by its path
  snapshots?: string[]; // when Windows kept a copy of its shared folders, newest first
  nightly?: Record<string, string[]>; // backups it holds, by the computer they're of: when each finished, newest first
  tasks?: Record<string, { on: boolean; ran: string; at: string }>; // scheduled tasks: when each last ran, and its time of day
  handIn?: HandIn; // a web site that people send files to
  updates?: Update[]; // newest first
  restarted?: string; // when it last started
  runsAs?: Record<string, { who: string; since: string }>; // a service's own account, and when it was last given a password
  starts?: Started[]; // each time a service was started, newest first
}

/** A drive, in GB. `other` is everything on it that no folder here accounts for. */
export interface Drive {
  size: number;
  other: number;
  tops: string[]; // the folders to add up when someone asks what's using the space
}

export interface Folder {
  path: string;
  files: FileSet[];
  since?: string; // when it was put there, if that's part of the story
  asOf?: string; // put back from a copy that was made then
}

/**
 * A file, or a run of files so alike that one line says it all. `{date}` in the name stands for the
 * day each one is from.
 */
export interface FileSet {
  name: string;
  gb: number; // all of them together
  changed: string; // the newest
  oldest?: string;
  count?: number;
}

/** Where a site puts what people send it. Each course has a folder of its own in there. */
export interface HandIn {
  folder: string;
  largest: number; // MB. The site turns away anything bigger
  account: string; // who the site runs as
  tried: string; // the course whose folder the last file was for
}

/** Something that was installed. */
export interface Update {
  id: string; // 'KB5990117'. Every number here is made up
  title: string;
  at: string;
  pack: string; // what DISM calls it
  unfinished?: boolean; // it needs a restart to finish
  leaving?: boolean; // it's been taken off, and goes at the next restart
  breaks?: string; // a service that can't run with it in place
}

/** A time that a service was started, and what came of it. */
export interface Started {
  at: string;
  service: string;
  failed?: StartFailure;
  with?: string; // the newest update that was in place
}

/** Why a service didn't start: its account, a restart that Windows is waiting for, or a crash. */
export type StartFailure = 'expired' | 'wrong password' | 'waiting' | 'crash';

/** Someone's account in the domain. */
export interface Account {
  name: string;
  enabled: boolean;
  locked: boolean;
  passwords?: string[]; // when each password was set, newest first
  forever?: boolean; // its password never expires
}

/** A line in one of Windows' own logs, by its number. `world/events.ts` has the words. */
export interface Noted {
  at: string;
  id: number;
  who?: string;
  by?: string; // who did it
  from?: string; // the computer it came from
}

/** Someone who's signed in. They stay signed in when somebody else takes over the screen. */
export interface Session {
  id: number;
  who: string;
  since: string;
  left?: string; // when someone else took over
}

export interface Saved {
  for: string; // the server it's sent to
  who: string;
  since: string;
}

export interface Certificate {
  subject: string;
  names: string[]; // the names it covers. Browsers go by these and ignore the subject.
  issuer: string;
  notBefore?: string;
  notAfter: string; // '2026-11-14T23:59:59'
  thumbprint: string;
}

export type StartType = 'Automatic' | 'Manual' | 'Disabled';

/** Something the firewall lets in from other computers. Whatever has no rule is dropped. */
export interface FirewallRule {
  name: string;
  port?: number; // TCP. Leave it out for a rule about something else
  about?: string; // what a rule without a port lets in: 'ICMPv4'
  from?: string; // one address. Any computer, if it's left out
}

/** SQL Server, the service MSSQLSERVER. It reads its port when it starts. */
export interface Database {
  port: number; // as it's set
  using: number; // as it was when it last started
  started: string;
  stopped?: string; // when someone last stopped it, if it hasn't started since
}

export interface DnsServer {
  label: string;
  records: Record<string, { addresses: string[]; ttl: number }>;
}

export interface Listener {
  ip: string;
  port: number;
  label: string;
  site?: string; // the web site served here, if any
  needs?: { name: string; port: number }; // the database it looks people up in
  service?: string; // the service behind it, which has to be running
}

export type DisplayMode = 'PC screen only' | 'Duplicate' | 'Extend' | 'Second screen only';

/** A classroom with a projector. A laptop and the room's own PC share it through a wall panel. */
export interface VideoRoom {
  owner: string; // whose laptop it is
  laptop: { mode: DisplayMode; pluggedInto: '1' | '2' };
  cable: { name: 'first' | 'spare'; good: boolean }; // the one in use
  spare: { name: 'first' | 'spare'; good: boolean }; // the one in the drawer
  panel: { input: '1' | '2' };
  pc: { awake: boolean }; // plugged into 2
  projector: { power: 'on' | 'off'; source: 'HDMI' | 'VGA'; muted: boolean };
}

export interface Ticket {
  id: string; // names the symptom, never the cause, because it can show in the address bar
  number: number; // its place in the list of tickets
  title: string; // in the caller's words
  group: Group;
  skills: Skill[];
  clock?: Clock; // classroom tickets only
  caller: { name: string; role: string };
  again: string; // the caller's opening words once every round is done. They fit all the causes
  chainIntro: string; // 'For Dana to open the site, each of these has to work'
  places?: boolean; // the steps are places to look, so none has to come before another
  steps: Step[];
  questions: { id: string; text: string }[]; // what the caller has been asked already. They know nothing more
  facts: Fact[];
  decoys: { id: string; label: string }[]; // causes that are offered but never true here
  fixes: Fix[];
  healthy: World;
  causes: Cause[]; // three or more
  lab?: Lab; // server tickets: the same fault on a real machine
  goal: Goal[]; // all must pass to close the ticket
  shift: InShift;
  sources: { title: string; url: string; checks: string }[];
}

/** What a mixed shift needs to know about a ticket. The learner never reads it in these words. */
export interface InShift {
  place: Place;
  asks?: string; // the question whose answer says how many people it is, or how soon it matters
  chases: string; // the caller, when nobody has been back to them for a while. It fits all the causes
  late?: string; // the caller, once `by` has passed. A class clock has its own words for that
}

/** What a call is about. Two about the same thing never come in together, or they'd contradict. */
export type Place = 'learning site' | 'room 12' | 'vpn' | 'accounts' | 'attendance' | 'files';

/** Who couldn't work, and how soon that mattered. It can differ from one cause to the next. */
export interface Stuck {
  says: string; // for the review: 'Nobody could sign in to the learning site.'
  many: 'one' | 'some' | 'everyone';
  by: number; // minutes until it matters. 0 when somebody is stuck already
}

/** What a call can listen to, and play through. `Headset` is the owner's own. */
export type SoundDevice = 'Room 12' | 'Laptop' | 'Headset';

/** The same classroom's sound, and the call that goes with it. Levels go from 0 to 10. */
export interface SoundRoom {
  owner: string; // who's teaching. The call is on their laptop, and the clip-on mic is on them
  mic: { battery: 'good' | 'flat'; muted: boolean };
  mixer: {
    speakers: { mic: number; call: number }; // what the room's speakers get
    laptop: { mic: number; call: number }; // what goes back to the laptop, and so into the call
    cancels: boolean; // takes the call's own sound out of what the mics hear
  };
  call: { mic: SoundDevice; speakers: 'Room 12' | 'Laptop' };
  headset?: true; // the owner's own is connected to the laptop
  guest?: { whose: string; sound: boolean }; // another laptop in the room, in the same call
  back: string; // who's at the back, in the words of someone looking
  studentsMuted?: true; // for the whole class
}

/** What the list of tickets needs to know, so a whole ticket is only fetched when it's opened. */
export interface TicketCard
  extends Pick<Ticket, 'id' | 'number' | 'title' | 'group' | 'skills' | 'caller'> {
  causes: Pick<Cause, 'id' | 'round'>[];
  shift: Pick<InShift, 'place'>;
  lab?: Pick<Lab, 'title' | 'minutes'>;
}

/**
 * A class is about to start. The clock moves when the learner does something, never while they
 * think. How long each thing takes belongs to the thing itself, in `world/things/`.
 */
export interface Clock {
  minutes: number; // until the class starts
  running: Pattern[]; // the class can start once any of these is seen
  first: string; // what to do about it: 'Get something on the big screen first'
  ways: string[]; // checks that might get it going. The same ones, whatever the cause.
  started: string; // the caller, when there's something on the wall
  late: string; // the caller, when the minutes run out
}

/** The check that failed at the start, and what it has to show before the ticket can close. */
export interface Goal {
  label: string;
  why: string; // why this one has to pass
  action: Action;
  expect: Pattern;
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
  hint?: string; // the second hint, when the one worked out from `path` reads badly
}

/** Something learned. It goes in the learner's notes, and it is the evidence for a diagnosis. */
export interface Fact {
  id: string;
  note: string; // 'The name points to 10.20.4.15'
  means: string; // the explanation, once the learner has read it right
  unlike?: string[]; // ways to misread it, for when no other cause gives one. None can be true in a world where this fact is
  highlight?: string | string[]; // the part of the output that says so, in each form it comes in
  when?: Pattern[]; // learned when any of these is observed
  from?: string[]; // or worked out once all of these facts are known
  shows?: { step: string; state: StepState }; // what it says about a step
  fails?: string; // a step that it shows failing, only because another one is broken
}

export interface Fix {
  id: string;
  label: string;
  actions: Action[]; // shown to the learner before they confirm
  risk: string; // what else this could affect
  undo: string; // how to back out
  half?: string; // what's still wrong when only the first of its commands have been typed
  again?: true; // it can be done more than once, such as a restart
  next?: string; // the fix that has to follow before there's anything to see
  forGood?: true; // at work there'd be no way back
  harm?: string; // set when a careful analyst wouldn't do this, and says why
  needs?: { option: string; says: string }; // typed without this option it would work, and do harm
}

/** An optional exercise on a real Windows Server, for the feel a simulator can't give. */
export interface Lab {
  title: string;
  about: string; // what it shows that the ticket can't
  minutes: number;
  tried: boolean; // someone has done it from start to finish on a real machine
  needs: string[]; // 'One Windows Server VM with the DNS role'
  setUp: LabStep[];
  breakIt: LabStep[];
  findIt: LabStep[];
  putItBack: LabStep[];
}

export interface LabStep {
  do: string;
  on?: string; // which machine
  type?: string[]; // commands, one to a line
  expect?: string; // what they should see, so they know it worked
}

export type Move = { check: string } | { mark: string; as: StepState };

/** One hidden fault. Each round uses a different one, so an answer can't be memorised. */
export interface Cause {
  id: string;
  round: Round; // the round it is first used in
  label: string; // as offered when naming the cause
  breaks: string; // step id
  says: string; // the caller's opening words
  thanks: string; // the caller's words when it works again
  stuck: Stuck; // who couldn't work, for a mixed shift
  answers: Record<string, { says: string; facts?: string[] }>; // by question id
  change: (world: World) => void; // turns a copy of the healthy world into this fault
  path: Move[]; // the worked example. The walkthrough test plays it too.
  provenBy: string[][]; // any one complete set of facts is enough evidence, three at most
  doubts: Record<string, string>; // for each fact in those sets, what's still in doubt without it
  notThese: Record<string, RuledOut>; // why each other cause doesn't fit
  solvedBy: string[][]; // fix ids. Any one complete list solves it.
  // Shown when a goal still fails with this fix in place. `undo` is for one that did harm here.
  notYet?: { after: string; says: string; undo?: true }[];
  writeUp: { cause: string; fix: string; prevent: string; mention: string[] };
}

export interface RuledOut {
  says: string; // cites the evidence, not our say-so
  facts: string[]; // the notes that rule it out. Any one of them is enough.
}
