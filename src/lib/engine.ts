// Sample inventory, ported from the web pilot's public/engine.mjs.
// Replace with authorized operator feeds (see src/services/booking.ts) before accepting reservations.
import type { Level, Park, Session } from './types';

export const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

export function addDays(day: string, count: number) {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + count);
  return d.toISOString().slice(0, 10);
}

export function validDay(day: string) {
  return (
    /^\d{4}-\d{2}-\d{2}$/.test(day) &&
    !Number.isNaN(Date.parse(`${day}T12:00:00Z`)) &&
    new Date(`${day}T12:00:00Z`).toISOString().slice(0, 10) === day
  );
}

export interface LatLng {
  latitude: number;
  longitude: number;
}

export function distanceMiles(a: LatLng, b: LatLng) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const lat = rad(b.latitude - a.latitude);
  const lon = rad(b.longitude - a.longitude);
  const h =
    Math.sin(lat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(lon / 2) ** 2;
  return 3958.7613 * 2 * Math.atan2(Math.sqrt(Math.min(1, h)), Math.sqrt(Math.max(0, 1 - h)));
}

export function hash(text: string) {
  return [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7);
}

export function localDateTime(zone: string, now = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(now);
  const v = (k: string) => p.find((x) => x.type === k)?.value;
  return { day: `${v('year')}-${v('month')}-${v('day')}`, minutes: Number(v('hour')) * 60 + Number(v('minute')) };
}

const LEVELS: Level[] = ['Beginner', 'Intermediate', 'Advanced'];

// PSSC demo timetable. Capacity applies to the entire session.
const palmSpringsDay: [string, Level, string | null, number][] = [
  ['pssc-waikiki', 'Beginner', null, 8],
  ['pssc-intermediate', 'Intermediate', 'A-frame', 12],
  ['pssc-advanced', 'Advanced', 'A-frame', 12],
  ['pssc-lefts-rights', 'Advanced', 'Left & Right', 12],
  ['pssc-intermediate', 'Intermediate', 'A-frame', 12],
  ['pssc-slabs', 'Advanced', null, 10],
  ['pssc-advanced', 'Advanced', 'A-frame', 12],
];

export interface SavedBooking {
  sessionId: string;
  surfers: number;
  status: string;
}

export function sampleSessions(park: Park, day: string, bookings: SavedBooking[] = [], now = new Date()): Session[] {
  if (park.status !== 'open' || park.access !== 'public' || !validDay(day)) return [];
  const local = localDateTime(park.timezone, now);
  if (day < local.day) return [];
  const seed = hash(park.id + day);
  const standing = park.waveType === 'standing_wave';
  return [8, 9.5, 11, 13, 14.5, 16, 18]
    .map((hour, i): Session => {
      const setting = park.id === 'palm-springs-surf-club' ? palmSpringsDay[i] : null;
      const level = setting?.[1] ?? LEVELS[(i + seed) % 3];
      const direction = setting?.[2] ?? (standing ? 'Standing' : ['Left', 'Right'][(i + Math.floor(seed / 7)) % 2]);
      const price = setting
        ? setting[0] === 'pssc-waikiki'
          ? 260
          : 200
        : standing
          ? 55 + (seed % 4) * 10
          : 75 + (seed % 4) * 10 + LEVELS.indexOf(level) * 25;
      const id = `sample:${park.id}:${day}:${i}`;
      const capacity = setting?.[3] ?? 2 + (hash(id) % 9);
      const booked = bookings
        .filter((x) => x.sessionId === id && x.status === 'saved')
        .reduce((n, b) => n + b.surfers, 0);
      return {
        id,
        ...(setting ? { profileId: setting[0], priceSource: 'operator-reference' as const } : {}),
        parkId: park.id,
        date: day,
        hour,
        level,
        direction,
        price,
        currency: 'USD',
        duration: 60,
        spots: Math.max(0, (i === 4 ? 0 : capacity) - booked),
        capacity,
        source: 'sample',
        title: level === 'Beginner' ? 'First waves' : level === 'Intermediate' ? 'Find your flow' : 'Turns & barrels',
      };
    })
    .filter((s) => day > local.day || s.hour * 60 > local.minutes);
}

export function selectParks<P extends LatLng>(parks: P[], location: LatLng | null, radius: number) {
  return parks
    .map((p) => ({ ...p, distance: location ? distanceMiles(location, p) : null }))
    .filter((p) => !location || (p.distance as number) <= radius);
}

export function bookingTotal(price: number, surfers: number) {
  if (!Number.isInteger(surfers) || surfers < 1 || surfers > 6 || !Number.isFinite(price) || price < 0)
    throw new Error('Invalid booking selection');
  return price * surfers;
}

export type TimeOfDay = 'all' | 'morning' | 'afternoon' | 'evening';
export function matchesTime(hour: number, time: TimeOfDay) {
  if (time === 'all') return true;
  if (time === 'morning') return hour < 12;
  if (time === 'afternoon') return hour >= 12 && hour < 17;
  return hour >= 17;
}
