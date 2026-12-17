import { PARKS } from '../catalog';
import { addDays, bookingTotal, distanceMiles, isoDay, matchesTime, sampleSessions, selectParks, validDay } from '../engine';

const pssc = PARKS.find((p) => p.id === 'palm-springs-surf-club')!;
const revel = PARKS.find((p) => p.id === 'revel-surf')!;
const NOW = new Date('2026-12-17T20:00:00Z'); // noon in Palm Springs

describe('dates', () => {
  it('formats and adds days across month and year ends', () => {
    expect(isoDay(new Date(2026, 0, 5))).toBe('2026-01-05');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });
  it('validates calendar days', () => {
    expect(validDay('2026-02-28')).toBe(true);
    expect(validDay('2026-02-30')).toBe(false);
    expect(validDay('26-2-1')).toBe(false);
  });
});

describe('distance and radius', () => {
  it('measures straight-line miles', () => {
    expect(distanceMiles(pssc, pssc)).toBe(0);
    expect(Math.round(distanceMiles(pssc, revel))).toBe(281);
  });
  it('keeps pools inside the radius and all pools when no location is set', () => {
    expect(selectParks(PARKS, pssc, 100).map((p) => p.id)).toEqual(['palm-springs-surf-club', 'dsrt-surf']);
    expect(selectParks(PARKS, null, 25)).toHaveLength(3);
  });
});

describe('sampleSessions', () => {
  it('builds the Palm Springs timetable with operator reference prices', () => {
    const list = sampleSessions(pssc, '2026-12-18', [], NOW);
    expect(list.map((s) => s.hour)).toEqual([8, 9.5, 11, 13, 14.5, 16, 18]);
    expect(list[0]).toMatchObject({ profileId: 'pssc-waikiki', price: 260, priceSource: 'operator-reference', level: 'Beginner' });
    expect(list[5]).toMatchObject({ profileId: 'pssc-slabs', spots: 10 });
    expect(list[4].spots).toBe(0); // the fifth session is always shown sold out
  });
  it('is deterministic per pool and day', () => {
    expect(sampleSessions(revel, '2026-12-20', [], NOW)).toEqual(sampleSessions(revel, '2026-12-20', [], NOW));
  });
  it('hides past days and sessions that already started today', () => {
    expect(sampleSessions(pssc, '2026-12-16', [], NOW)).toEqual([]);
    expect(sampleSessions(pssc, '2026-12-17', [], NOW).every((s) => s.hour > 12)).toBe(true);
  });
  it('subtracts saved bookings from spots', () => {
    const id = 'sample:palm-springs-surf-club:2026-12-18:5';
    const s = sampleSessions(pssc, '2026-12-18', [{ sessionId: id, surfers: 3, status: 'saved' }], NOW)[5];
    expect(s.spots).toBe(7);
  });
});

describe('bookingTotal', () => {
  it('multiplies price by party size', () => expect(bookingTotal(200, 3)).toBe(600));
  it.each([0, 7, 1.5])('rejects %p surfers', (n) => expect(() => bookingTotal(200, n)).toThrow('Invalid booking selection'));
});

it('buckets times of day', () => {
  expect(matchesTime(11.5, 'morning')).toBe(true);
  expect(matchesTime(12, 'afternoon')).toBe(true);
  expect(matchesTime(17, 'evening')).toBe(true);
  expect(matchesTime(17, 'afternoon')).toBe(false);
});
