/** Story minutes as they're shown: '½ min', '3 min', '1½ min'. */
export function short(minutes: number): string {
  return `${figure(minutes)} min`;
}

/** Story minutes in a sentence, and as a screen reader should say them. */
export function long(minutes: number): string {
  if (minutes === 0) return 'no time';
  if (minutes === 0.5) return 'half a minute';
  return `${figure(minutes)} ${minutes === 1 ? 'minute' : 'minutes'}`;
}

function figure(minutes: number): string {
  const whole = Math.floor(minutes);
  return minutes > whole ? `${whole || ''}½` : `${whole}`;
}
