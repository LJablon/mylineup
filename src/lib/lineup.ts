import type { LineupRecord } from './types';

export type Phase = 'upcoming' | 'past' | 'cancelled' | null;

export function sessionPhase(record: LineupRecord, now = new Date()): Phase {
  if (record.kind === 'surf_log' && record.status === 'surfed') return 'past';
  if (record.kind !== 'booking') return null;
  if (record.status === 'cancelled' || record.status === 'refunded') return 'cancelled';
  if (record.status !== 'confirmed') return null;
  const end = Date.parse(record.endsAt ?? '');
  const start = Date.parse(record.startsAt ?? '');
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return end <= now.getTime() ? 'past' : 'upcoming';
}

export function isInProgress(record: LineupRecord, now = new Date()) {
  return sessionPhase(record, now) === 'upcoming' && Date.parse(record.startsAt ?? '') <= now.getTime();
}

export function groupLineup(records: LineupRecord[], now = new Date()) {
  const groups: Record<'upcoming' | 'past' | 'cancelled', LineupRecord[]> = { upcoming: [], past: [], cancelled: [] };
  for (const record of records) {
    const phase = sessionPhase(record, now);
    if (phase) groups[phase].push(record);
  }
  groups.upcoming.sort((a, b) => Date.parse(a.startsAt!) - Date.parse(b.startsAt!));
  const recentFirst = (a: LineupRecord, b: LineupRecord) => b.date.localeCompare(a.date) || b.hour - a.hour;
  groups.past.sort(recentFirst);
  groups.cancelled.sort(recentFirst);
  return groups;
}

/** Hours surfed, distinct pools surfed and savings, computed from past records on the device. */
export function surfStats(records: LineupRecord[], now = new Date()) {
  const past = records.filter((r) => sessionPhase(r, now) === 'past');
  const dealsCents = past.reduce((n, r) => n + (r.savingsCents ?? 0), 0);
  const rewardsCents = past.reduce((n, r) => n + (r.rewardsCents ?? 0), 0);
  return {
    surfMinutes: past.reduce((n, r) => n + (r.duration ?? 0), 0),
    poolsSurfed: new Set(past.map((r) => r.parkId)).size,
    missingDuration: past.filter((r) => r.duration == null).length,
    savingsCents: dealsCents + rewardsCents,
    savings: { dealsCents, rewardsCents, otherCents: 0 },
  };
}
