import { PARKS } from '../catalog';
import { BUNDLED_VIDEOS } from '../../ui/bundledVideos';
import {
  DSRT_MEDIA,
  dsrtBase,
  dsrtCrowdFactor,
  dsrtPricing,
  dsrtVideoPresentation,
  findDsrtSession,
  needsDsrtDirection,
  sampleDsrtSessions,
  selectDsrtDirection,
} from '../dsrt';

const dsrt = PARKS.find((p) => p.id === 'dsrt-surf')!;
const NOW = new Date('2026-12-17T16:00:00Z');
const day = (d: string) => sampleDsrtSessions(dsrt, d, [], NOW);

describe('dsrtPricing', () => {
  it('uses weekday and weekend reference rates', () => {
    expect(dsrtPricing('turns-to-barrel', '2026-12-18', 8)).toMatchObject({ price: 190, pricePeriod: 'weekday' }); // Friday
    expect(dsrtPricing('turns-to-barrel', '2026-12-19', 8)).toMatchObject({ price: 240, pricePeriod: 'weekend' }); // Saturday
    expect(dsrtPricing('turns-to-barrel', '2026-12-19', 17)).toMatchObject({ price: 230 }); // weekend time rate
  });
  it('falls back to the weekend rate when there is no weekday rate', () => {
    expect(dsrtPricing('pro-turns', '2026-12-18', 18)).toMatchObject({ price: 220, pricePeriod: 'weekend-fallback' });
  });
  it('flags the resident rate for Bay sessions', () => {
    expect(dsrtPricing('learn-to-surf', '2026-12-18', 11.5).residentPrice).toBe(50);
    expect(dsrtPricing('nope', '2026-12-18', 8)).toEqual({ price: null, priceSource: 'unconfirmed' });
  });
});

describe('sampleDsrtSessions', () => {
  it('respects settings that open later in the month', () => {
    expect(day('2026-12-18').some((s) => s.waveSettingId === 'air-camp')).toBe(false);
    expect(day('2026-12-26').some((s) => s.waveSettingId === 'air-camp')).toBe(true);
  });
  it('gives each side its own availability', () => {
    const atb = day('2026-12-18').find((s) => s.id.endsWith(':advanced-turn-to-barrel:2'))!;
    expect(atb.directionOptions!.map((d) => [d.direction, d.spots])).toEqual([
      ['Left', 0],
      ['Right', 16],
    ]);
    expect(atb.spots).toBe(16);
    expect(needsDsrtDirection(atb)).toBe(true);
  });
});

describe('choosing a side', () => {
  const session = day('2026-12-18').find((s) => s.waveSettingId === 'turns-to-barrel')!;
  it('turns a session into its side', () => {
    const left = selectDsrtDirection(session, 'Left');
    expect(left).toMatchObject({ id: session.id + ':left', groupId: session.id, selectedDirection: 'Left', spots: 15 });
    expect(needsDsrtDirection(left)).toBe(false);
    expect(dsrtBase(left)).toMatchObject({ id: session.id, selectedDirection: undefined, spots: 30 });
  });
  it('refuses sides that are not offered or sold out', () => {
    const bay = day('2026-12-18').find((s) => s.waveSettingId === 'bay-and-play')!;
    expect(() => selectDsrtDirection(bay, 'Left')).toThrow('not offered');
    const expert = day('2026-12-18').find((s) => s.waveSettingId === 'expert-turns')!;
    expect(() => selectDsrtDirection(expert, 'Right')).toThrow('sold out');
  });
  it('finds a side by its id', () => {
    expect(findDsrtSession(day('2026-12-18'), session.id + ':right')?.selectedDirection).toBe('Right');
  });
});

describe('crowd factor and video', () => {
  it('reports booked over capacity', () => {
    expect(dsrtCrowdFactor({ capacity: 15, spots: 10 })).toEqual({ booked: 5, capacity: 15 });
    expect(dsrtCrowdFactor({ capacity: 0, spots: 0 })).toBeNull();
    expect(dsrtCrowdFactor({ capacity: 15, spots: 15, offered: false })).toBeNull();
  });
  it('mirrors Reef videos filmed on the other side', () => {
    const session = day('2026-12-18').find((s) => s.waveSettingId === 'turns-to-barrel')!;
    expect(dsrtVideoPresentation(selectDsrtDirection(session, 'Left'))?.mirrored).toBe(true);
    expect(dsrtVideoPresentation(selectDsrtDirection(session, 'Right'))?.mirrored).toBe(false);
    const bay = day('2026-12-18').find((s) => s.waveSettingId === 'learn-to-surf')!;
    expect(dsrtVideoPresentation(bay)).toBeNull();
  });
  it('plays every setting from its bundled DSRT clip', () => {
    for (const m of DSRT_MEDIA) {
      expect(m.kind).toBe('mp4');
      expect(m.videoUrl).toBeUndefined();
      expect(BUNDLED_VIDEOS[m.bundledClip!]).toBeDefined();
    }
  });
});
