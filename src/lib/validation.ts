import { clipLink } from './clips';
import { localDateTime, validDay } from './engine';
import type { Level, LineupRecord, Park } from './types';

const LEVELS: Level[] = ['Beginner', 'Intermediate', 'Advanced'];
const clean = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

export interface LogInput {
  parkId: string;
  date: string;
  time: string; // HH:MM
  duration: string;
  level: string;
  waveName?: string;
  notes?: string;
  flowstateUrl?: string;
}

/** Validate a self-reported surf log. Mirrors lib/account-validation.mjs from the web app. */
export function validateLog(input: LogInput, park: Park | undefined, now = new Date()) {
  if (!park || !validDay(input.date)) throw new Error('Choose a pool and a valid surf date.');
  if (input.date > localDateTime(park.timezone, now).day)
    throw new Error('A surf log is for a session you have already surfed. Choose today or an earlier date.');
  if (!LEVELS.includes(input.level as Level)) throw new Error('Choose a surf level.');
  const m = /^(\d{1,2}):(\d{2})$/.exec(input.time.trim());
  const hour = m ? Number(m[1]) + Number(m[2]) / 60 : NaN;
  if (!m || Number(m[2]) > 59 || !(hour >= 0 && hour < 24)) throw new Error('Choose a valid session time.');
  const duration = input.duration.trim() === '' ? null : Number(input.duration);
  if (duration !== null && (!Number.isInteger(duration) || duration < 1 || duration > 1440))
    throw new Error('Enter a session duration from 1 to 1,440 minutes.');
  return {
    parkId: park.id,
    date: input.date,
    hour,
    duration,
    level: input.level as Level,
    waveName: clean(input.waveName, 100),
    notes: clean(input.notes, 3000),
    flowstateUrl: clipLink(input.flowstateUrl),
    kind: 'surf_log' as const,
    status: 'surfed' as const,
  } satisfies Partial<LineupRecord>;
}

export interface Contact {
  name: string;
  email: string;
  phone: string;
}

/** FareHarbor requires a contact name plus phone and email for each booking. */
export function validateContact(c: Contact): Contact {
  const name = clean(c.name, 100);
  const email = clean(c.email, 200);
  const phone = clean(c.phone, 40);
  if (name.length < 2) throw new Error('Enter the name for this booking.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Enter a valid email address.');
  if (phone.replace(/\D/g, '').length < 7) throw new Error('Enter a phone number the pool can reach you on.');
  return { name, email, phone };
}
