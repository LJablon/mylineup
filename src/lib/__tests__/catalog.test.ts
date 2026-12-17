import { comparisonMedia, findSession, mediaCaption, PARKS, profileFor, sessionsFor, waveName } from '../catalog';
import { dealSessions, withPreviewDeals } from '../deals';
import { addDays, isoDay } from '../engine';
import type { Session } from '../types';

const date = addDays(isoDay(new Date()), 3);
const park = (id: string) => PARKS.find((p) => p.id === id)!;

describe('findSession', () => {
  it('regenerates any session from its id, including a DSRT side', () => {
    const s = sessionsFor(park('palm-springs-surf-club'), date)[3];
    expect(findSession(s.id)).toEqual(s);
    const d = sessionsFor(park('dsrt-surf'), date)[0];
    expect(findSession(d.id + ':right')).toMatchObject({ groupId: d.id, selectedDirection: 'Right' });
    expect(findSession('sample:nowhere:2026-12-18:0')).toBeUndefined();
  });
});

describe('wave profiles and media', () => {
  it('names waves from the operator description', () => {
    const list = sessionsFor(park('palm-springs-surf-club'), date);
    expect(list.map(waveName)).toEqual(['Waikiki Wave', 'Intermediate A-Frames', 'Advanced A-Frames', 'Lefts & Rights', 'Intermediate A-Frames', '5 Slabs', 'Advanced A-Frames']);
  });
  it('uses the PSSC YouTube clip for the exact setting and labels references honestly', () => {
    const [waikiki, intermediate, , , , slabs] = sessionsFor(park('palm-springs-surf-club'), date);
    const slabsMedia = comparisonMedia(profileFor(slabs), 'palm-springs-surf-club', true);
    expect(slabsMedia).toMatchObject({ kind: 'youtube', videoId: 'qFZaN11ha6c' });
    expect(mediaCaption(slabs, slabsMedia, profileFor(slabs))).toBe('5 Slabs preview · Exact setting');
    const ref = comparisonMedia(profileFor(intermediate), 'palm-springs-surf-club', true);
    expect(mediaCaption(intermediate, ref, profileFor(intermediate))).toContain('Advanced footage for reference');
    // Comparison prefers matching overview footage so three players line up.
    expect(comparisonMedia(profileFor(waikiki), 'palm-springs-surf-club')?.id).toBe('pssc-park-overview');
  });
  it('never offers rules or service videos as wave previews', () => {
    const fake = { id: 'x', parkId: 'palm-springs-surf-club', mediaId: 'pssc-pool-rules', setting: '', level: '', description: '', sourceUrl: '' };
    expect(comparisonMedia(fake, 'palm-springs-surf-club', true)).toBeUndefined();
  });
});

describe('preview deals', () => {
  it('discounts Revel sample sessions at 1pm and 6pm by 25%', () => {
    const list = sessionsFor(park('revel-surf'), date);
    const deals = dealSessions(list);
    expect(deals.map((s) => s.hour)).toEqual([13, 18]);
    for (const s of deals) expect(s.price).toBe(Math.round(s.originalPrice! * 0.75));
  });
  it('never discounts operator reference prices', () => {
    const s = { id: 'a', parkId: 'dsrt-surf', hour: 11, price: 200, source: 'sample', priceSource: 'operator-reference' } as Session;
    expect(withPreviewDeals([s])[0]).toBe(s);
  });
});
