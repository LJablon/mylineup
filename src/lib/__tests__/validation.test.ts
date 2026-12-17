import { parkById } from '../catalog';
import { clipDestination, clipLink } from '../clips';
import { accessLabel, filterDirectory, poolSessionAction, WORLD_POOLS } from '../directory';
import { validateContact, validateLog } from '../validation';

const NOW = new Date('2026-12-17T20:00:00Z');
const base = { parkId: 'palm-springs-surf-club', date: '2026-12-16', time: '09:30', duration: '60', level: 'Advanced', waveName: ' 5 Slabs ', notes: 'Fun', flowstateUrl: '' };

describe('clips (Flowstate / Surfeye)', () => {
  it('sends Palm Springs surfers to the Flowstate clip finder', () => {
    expect(clipDestination('palm-springs-surf-club')).toEqual({ provider: 'Flowstate', url: 'https://flowstate.zone/en/pool/pssc/clip-finder', label: 'Find your clips on Flowstate' });
  });
  it('sends DSRT surfers to Surfeye, which films DSRT sessions', () => {
    expect(clipDestination('dsrt-surf')?.url).toBe('https://dsrtsurf.surfeye.video/');
  });
  it('has a Flowstate destination for Revel', () => expect(clipDestination('revel-surf')?.provider).toBe('Flowstate'));
  it.each(['https://flowstate.zone/en/share/abc', 'https://clips.flowstate.zone/x', 'https://dsrtsurf.surfeye.video/v/1', ''])('accepts %p', (url) => {
    expect(() => clipLink(url)).not.toThrow();
  });
  it.each(['http://flowstate.zone/x', 'https://flowstate.zone.evil.com/x', 'https://user:pw@flowstate.zone/', 'https://youtube.com/watch?v=1', 'flowstate'])('rejects %p', (url) => {
    expect(() => clipLink(url)).toThrow();
  });
});

describe('validateLog', () => {
  it('accepts a past surf and normalizes it', () => {
    expect(validateLog(base, parkById(base.parkId), NOW)).toMatchObject({ hour: 9.5, duration: 60, waveName: '5 Slabs', kind: 'surf_log', status: 'surfed' });
  });
  it('allows a blank duration', () => expect(validateLog({ ...base, duration: '' }, parkById(base.parkId), NOW).duration).toBeNull());
  it.each([
    [{ date: '2026-12-18' }, 'already surfed'],
    [{ level: 'Pro' }, 'surf level'],
    [{ time: '25:00' }, 'valid session time'],
    [{ duration: '0' }, '1 to 1,440'],
    [{ flowstateUrl: 'https://example.com' }, 'flowstate.zone or surfeye.video'],
  ])('rejects %p', (patch, message) => {
    expect(() => validateLog({ ...base, ...patch }, parkById(base.parkId), NOW)).toThrow(message);
  });
});

describe('validateContact', () => {
  it('trims a valid contact', () => expect(validateContact({ name: ' Kai ', email: 'kai@example.com', phone: '(555) 010-0199' }).name).toBe('Kai'));
  it.each([
    [{ name: 'K', email: 'kai@example.com', phone: '5550100199' }, 'name'],
    [{ name: 'Kai', email: 'kai@', phone: '5550100199' }, 'email'],
    [{ name: 'Kai', email: 'kai@example.com', phone: '12' }, 'phone'],
  ])('rejects %p', (c, msg) => expect(() => validateContact(c)).toThrow(msg));
});

describe('world directory', () => {
  it('lists 69 pools and searches without accents', () => {
    expect(WORLD_POOLS).toHaveLength(69);
    expect(filterDirectory(WORLD_POOLS, { query: 'palm springs' }).map((p) => p.id)).toContain('palm-springs-surf-club');
    expect(filterDirectory(WORLD_POOLS, { region: 'Europe' }).every((p) => p.continent === 'Europe')).toBe(true);
  });
  it('routes pilot pools to MyLineup sessions and others to their websites', () => {
    const pilot = WORLD_POOLS.find((p) => p.id === 'dsrt-surf')!;
    expect(poolSessionAction(pilot).kind).toBe('preview');
    const priv = WORLD_POOLS.find((p) => p.access === 'private')!;
    expect(poolSessionAction(priv).label).toBe('Ask about access');
    expect(accessLabel(priv)).toBe('Private / members');
  });
});
