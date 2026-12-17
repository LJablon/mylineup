import { localDateTime } from './engine';

/** ISO timestamp (UTC) for a wall-clock day + fractional hour in an IANA time zone. */
export function zonedIso(day: string, hour: number, timeZone: string) {
  const [y, m, d] = day.split('-').map(Number);
  const minutes = Math.round(hour * 60);
  const wall = Date.UTC(y, m - 1, d, 0, minutes);
  // Two passes settle the offset, including across DST changes.
  let guess = wall;
  for (let i = 0; i < 2; i++) {
    const local = localDateTime(timeZone, new Date(guess));
    const [ly, lm, ld] = local.day.split('-').map(Number);
    const localWall = Date.UTC(ly, lm - 1, ld, 0, local.minutes);
    guess += wall - localWall;
  }
  return new Date(guess).toISOString();
}
