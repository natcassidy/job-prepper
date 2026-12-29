/**
 * The calls on the Network screen. Only what the list needs: what's wrong in each one is in
 * `faults.ts`, which is fetched when a call is opened.
 */
export interface Call {
  id: string; // it shows in the address bar, and it's what finished calls are saved under
  who: string;
  title: string;
}

/** Nothing is wrong in this one. It's for finding your way around, and for comparing. */
export const lookAround = 'look-around';

/** A fault they've found before, in another place, and nobody says which. */
export const another = 'another';

/** How many different ones they need to have found before it's worth guessing between them. */
export const enoughToMix = 3;

export const calls: Call[] = [
  { id: 'call-1', who: 'Dana, in Room 12', title: 'The teaching PC says there’s no internet' },
  { id: 'call-2', who: 'Priya, in Room 12', title: 'The PC next to mine is fine' },
  {
    id: 'call-3',
    who: 'Marcus, in the staff room',
    title: 'Nobody in Room 12 can get to anything',
  },
  { id: 'call-4', who: 'Dana, in Room 12', title: 'First day back, and it won’t connect' },
  { id: 'call-5', who: 'Priya, in Room 12', title: 'Nothing opens, and nobody touched it' },
  { id: 'call-6', who: 'Dana, in Room 12', title: 'It was working before they tidied up' },
  { id: 'call-7', who: 'Marcus, in the staff room', title: 'It’s only the learning site' },
  { id: 'call-8', who: 'Priya, in Room 12', title: 'The cable looks fine to me' },
  { id: 'call-9', who: 'Dana, in the staff room', title: 'My laptop can’t open the learning site' },
  { id: 'call-10', who: 'Marcus, in the staff room', title: 'Is the learning site down?' },
  { id: 'call-11', who: 'Priya, in Room 12', title: 'It’s down in both rooms' },
  { id: 'call-12', who: 'Priya, in Room 12', title: 'It came back from repair like this' },
  {
    id: 'call-13',
    who: 'Marcus, in the staff room',
    title: 'It stopped last night, for all of us',
  },
  { id: 'call-14', who: 'Dana, in Room 12', title: 'It was fine until this morning' },
];

export function isCall(id: string): boolean {
  return id === lookAround || id === another || calls.some((call) => call.id === id);
}
