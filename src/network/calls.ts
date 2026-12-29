/**
 * The calls on the Network screen. Only what the list needs: what's wrong in each one is in
 * `faults.ts`, which is fetched when a call is opened.
 */
export interface Call {
  id: string; // a number, because it shows in the address bar
  who: string;
  title: string;
}

/** Nothing is wrong in this one. It's for finding your way around, and for comparing. */
export const lookAround = 'look-around';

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
];

export function isCall(id: string): boolean {
  return id === lookAround || calls.some((call) => call.id === id);
}
