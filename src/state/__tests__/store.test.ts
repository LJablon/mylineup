import { PARKS, sessionsFor } from '../../lib/catalog';
import { addDays, isoDay } from '../../lib/engine';
import { initialState, MAX_COMPARE, reducer } from '../store';

const date = addDays(isoDay(new Date()), 2);
const sessions = PARKS.flatMap((p) => sessionsFor(p, date));

describe('compare', () => {
  it('holds at most three sessions', () => {
    let s = initialState();
    for (const session of sessions.slice(0, 5)) s = reducer(s, { type: 'toggleCompare', session });
    expect(s.compare).toHaveLength(MAX_COMPARE);
    expect(s.compare.map((x) => x.id)).toEqual(sessions.slice(0, 3).map((x) => x.id));
  });
  it('toggles off and clears', () => {
    let s = reducer(initialState(), { type: 'toggleCompare', session: sessions[0] });
    s = reducer(s, { type: 'toggleCompare', session: sessions[0] });
    expect(s.compare).toEqual([]);
    s = reducer(reducer(s, { type: 'toggleCompare', session: sessions[1] }), { type: 'clearCompare' });
    expect(s.compare).toEqual([]);
  });
});

describe('favorites', () => {
  it('toggles favorite pools', () => {
    let s = reducer(initialState(), { type: 'toggleFavoritePool', id: 'dsrt-surf' });
    expect(s.favoritePools).toEqual(['dsrt-surf']);
    s = reducer(s, { type: 'toggleFavoritePool', id: 'dsrt-surf' });
    expect(s.favoritePools).toEqual([]);
  });
  it('saves a session snapshot with its wave name and removes it again', () => {
    const slabs = sessionsFor(PARKS[0], date)[5];
    let s = reducer(initialState(), { type: 'toggleSavedSession', session: slabs });
    expect(s.savedSessions[0]).toMatchObject({ id: slabs.id, waveName: '5 Slabs', parkId: 'palm-springs-surf-club', price: 200 });
    s = reducer(s, { type: 'removeSavedSession', id: slabs.id });
    expect(s.savedSessions).toEqual([]);
  });
});

it('upserts records and never lets rewards go negative', () => {
  const record = { id: 'r1', kind: 'surf_log', status: 'surfed', parkId: 'dsrt-surf', date: '2026-12-01', hour: 9, duration: 60, level: 'Beginner', waveName: '', notes: '', flowstateUrl: '', createdAt: '' } as const;
  let s = reducer(initialState(), { type: 'upsertRecord', record });
  s = reducer(s, { type: 'upsertRecord', record: { ...record, notes: 'edited' } });
  expect(s.records).toHaveLength(1);
  expect(s.records[0].notes).toBe('edited');
  expect(reducer(s, { type: 'adjustRewards', cents: -500 }).rewardsCents).toBe(0);
});
