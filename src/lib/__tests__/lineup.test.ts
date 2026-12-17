import { groupLineup, isInProgress, sessionPhase, surfStats } from '../lineup';
import { formatMoney, redemptionQuote } from '../rewards';
import type { LineupRecord } from '../types';
import { zonedIso } from '../zoned';

const NOW = new Date('2026-12-17T20:00:00Z');
const rec = (over: Partial<LineupRecord>): LineupRecord => ({
  id: 'r',
  kind: 'booking',
  status: 'confirmed',
  parkId: 'revel-surf',
  date: '2026-12-18',
  hour: 14,
  duration: 60,
  level: 'Intermediate',
  waveName: '',
  notes: '',
  flowstateUrl: '',
  createdAt: '',
  ...over,
});

describe('sessionPhase', () => {
  it('places bookings by their end time', () => {
    expect(sessionPhase(rec({ startsAt: '2026-12-18T21:00:00Z', endsAt: '2026-12-18T22:00:00Z' }), NOW)).toBe('upcoming');
    expect(sessionPhase(rec({ startsAt: '2026-12-16T21:00:00Z', endsAt: '2026-12-16T22:00:00Z' }), NOW)).toBe('past');
    expect(sessionPhase(rec({ status: 'refunded', startsAt: 'x', endsAt: 'y' }), NOW)).toBe('cancelled');
    expect(sessionPhase(rec({ startsAt: 'bad', endsAt: 'bad' }), NOW)).toBeNull();
  });
  it('always treats surf logs as past', () => {
    expect(sessionPhase(rec({ kind: 'surf_log', status: 'surfed' }), NOW)).toBe('past');
  });
  it('detects a session in progress', () => {
    expect(isInProgress(rec({ startsAt: '2026-12-17T19:30:00Z', endsAt: '2026-12-17T20:30:00Z' }), NOW)).toBe(true);
  });
});

it('groups and sorts the lineup', () => {
  const g = groupLineup(
    [
      rec({ id: 'later', startsAt: '2026-12-20T21:00:00Z', endsAt: '2026-12-20T22:00:00Z' }),
      rec({ id: 'sooner', startsAt: '2026-12-18T21:00:00Z', endsAt: '2026-12-18T22:00:00Z' }),
      rec({ id: 'old', kind: 'surf_log', status: 'surfed', date: '2026-11-01' }),
      rec({ id: 'new', kind: 'surf_log', status: 'surfed', date: '2026-12-01' }),
    ],
    NOW,
  );
  expect(g.upcoming.map((r) => r.id)).toEqual(['sooner', 'later']);
  expect(g.past.map((r) => r.id)).toEqual(['new', 'old']);
});

it('computes surf stats from past records only', () => {
  const stats = surfStats(
    [
      rec({ kind: 'surf_log', status: 'surfed', duration: 90, parkId: 'dsrt-surf' }),
      rec({ kind: 'surf_log', status: 'surfed', duration: null, parkId: 'dsrt-surf' }),
      rec({ startsAt: '2026-12-16T21:00:00Z', endsAt: '2026-12-16T22:00:00Z', savingsCents: 5000, rewardsCents: 300 }),
      rec({ startsAt: '2026-12-20T21:00:00Z', endsAt: '2026-12-20T22:00:00Z', duration: 600 }),
    ],
    NOW,
  );
  expect(stats).toMatchObject({ surfMinutes: 150, poolsSurfed: 2, missingDuration: 1, savingsCents: 5300 });
});

describe('rewards', () => {
  it('applies points up to the subtotal', () => {
    expect(redemptionQuote(1200, 50000, 120)).toMatchObject({ appliedCents: 1200, remainingCents: 48800 });
    expect(redemptionQuote(9000, 5000, 900)).toMatchObject({ appliedCents: 5000, remainingCents: 0 });
  });
  it('rejects invalid input', () => {
    expect(() => redemptionQuote(-1, 100)).toThrow();
    expect(() => redemptionQuote(100, 100, 0.05)).toThrow('steps of 0.1');
  });
  it('formats cents', () => expect(formatMoney(1200)).toBe('$12.00'));
});

describe('zonedIso', () => {
  it('converts pool-local times to UTC, including DST and Arizona', () => {
    expect(zonedIso('2026-12-18', 16, 'America/Los_Angeles')).toBe('2026-12-19T00:00:00.000Z');
    expect(zonedIso('2026-07-01', 9.5, 'America/Los_Angeles')).toBe('2026-07-01T16:30:00.000Z');
    expect(zonedIso('2026-07-01', 9, 'America/Phoenix')).toBe('2026-07-01T16:00:00.000Z');
  });
});
