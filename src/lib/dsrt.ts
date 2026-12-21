// DSRT Surf settings, sample timetable and left/right selection, ported from public/mobile/dsrt.mjs.
// Session preview videos come from the bottom of https://book.dsrtsurf.com/app.html#/first-time.
import { localDateTime, validDay } from './engine';
import type { DirectionOption, Level, Media, Park, Session, Side, WaveProfile } from './types';
import type { SavedBooking } from './engine';

export const DSRT_ID = 'dsrt-surf';
export const DSRT_SOURCE = 'https://book.dsrtsurf.com/app.html#/first-time';
export const DSRT_CALENDAR = 'https://book.dsrtsurf.com/app.html#/calendar';
const mediaBase = 'https://book.dsrtsurf.com/assets/';

interface DsrtSetting {
  id: string;
  name: string;
  zone: 'Bay' | 'Reef';
  level: Level;
  clip: string;
  duration: number;
  surfDuration?: number;
  sides: Side[];
  maxCapacity: number;
  availableFrom?: string;
  description: string;
  operatorTip?: string;
}

export const DSRT_SETTINGS: DsrtSetting[] = [
  { id: 'learn-to-surf', maxCapacity: 20, name: 'Learn to Surf', zone: 'Bay', level: 'Beginner', clip: 'learn-to-surf', duration: 90, surfDuration: 60, sides: ['Left'], description: 'A coached introduction in the left Bay, including a soft-top board.', operatorTip: '30 minutes of land instruction followed by 60 minutes in the water. Arrive before the session start.' },
  { id: 'bay-and-play', maxCapacity: 15, name: 'Bay and Play', zone: 'Bay', level: 'Beginner', clip: 'bay-and-play', duration: 60, sides: ['Right'], description: 'An open session in the right Bay. Board rental is optional.' },
  { id: 'malibu-plus', maxCapacity: 20, name: 'Malibu Plus', zone: 'Reef', level: 'Beginner', clip: 'malibu-plus', duration: 60, sides: ['Left', 'Right'], description: 'Gentle rolling waves with extra push for developing surfers.' },
  { id: 'malibu-turbo', maxCapacity: 28, name: 'Malibu Turbo', zone: 'Reef', level: 'Intermediate', clip: 'malibu-turbo', duration: 60, sides: ['Left', 'Right'], description: 'A faster Malibu setting for confident beginners and longboarders.' },
  { id: 'advanced-turns', name: 'Advanced Turns', zone: 'Reef', level: 'Advanced', clip: 'advanced-turns', duration: 60, sides: ['Left', 'Right'], maxCapacity: 20, availableFrom: '2026-12-16', description: 'Punchier walls for advanced surfers practicing turns and carving.' },
  { id: 'expert-turns', maxCapacity: 18, name: 'Expert Turns', zone: 'Reef', level: 'Advanced', clip: 'expert-turns', duration: 60, sides: ['Left', 'Right'], description: 'Steep, powerful faces for strong surfers and committed carves.' },
  { id: 'turns-to-barrel', maxCapacity: 15, name: 'Turns to Barrel', zone: 'Reef', level: 'Advanced', clip: 'turns-to-barrel-tb5', duration: 60, sides: ['Left', 'Right'], description: 'Carve along the wall before reaching the barrel section.' },
  { id: 'pro-turns', maxCapacity: 14, name: 'Pro Turns', zone: 'Reef', level: 'Advanced', clip: 'pro-turns', duration: 60, sides: ['Left', 'Right'], description: 'DSRT’s most powerful turning setting, intended for pro-level surfers.' },
  { id: 'advanced-turn-to-barrel', maxCapacity: 16, name: 'Advanced Turn to Barrel', zone: 'Reef', level: 'Advanced', clip: 'advanced-turn-to-barrel', duration: 60, sides: ['Left', 'Right'], description: 'An advanced setting combining carving sections with a barrel finish.' },
  { id: 'chamber-barrels', maxCapacity: 17, name: 'Chamber Barrels', zone: 'Reef', level: 'Advanced', clip: 'chamber-barrels', duration: 60, sides: ['Left', 'Right'], availableFrom: '2026-12-18', description: 'The Grower barrel setting for experienced surfers seeking tubes.' },
  { id: 'pro-barrels', maxCapacity: 20, name: 'Pro Barrels', zone: 'Reef', level: 'Advanced', clip: 'pro-barrels-tb7', duration: 60, sides: ['Left', 'Right'], description: 'A dedicated Pro Barrel setting for advanced surfers.' },
  { id: 'air-camp', name: 'Air Camp', zone: 'Reef', level: 'Advanced', clip: 'pro-airs', duration: 60, sides: ['Right'], maxCapacity: 12, availableFrom: '2026-12-26', description: 'Pro-level aerial training with single-wave sets on one lagoon side.', operatorTip: 'The sample schedule uses the right side, as shown in DSRT’s December 26 calendar. Check the operator’s calendar for the offered side.' },
];

export const dsrtSetting = (id?: string) => DSRT_SETTINGS.find((s) => s.id === id);

// Owner-supplied reference rates (Dec 16, 2026). No live provider connection or holiday pricing is implied.
const weekdayRates: Record<string, number> = { 'turns-to-barrel': 190, 'malibu-turbo': 150, 'advanced-turn-to-barrel': 220, 'expert-turns': 200, 'learn-to-surf': 80, 'malibu-plus': 100, 'bay-and-play': 80, 'pro-barrels': 180, 'advanced-turns': 230, 'air-camp': 320 };
const weekendRates: Record<string, number> = { 'turns-to-barrel': 240, 'malibu-turbo': 190, 'advanced-turn-to-barrel': 260, 'expert-turns': 240, 'learn-to-surf': 80, 'malibu-plus': 130, 'bay-and-play': 80, 'pro-barrels': 220, 'pro-turns': 220, 'chamber-barrels': 220, 'advanced-turns': 230, 'air-camp': 320 };
const weekendTimeRates: Record<string, Record<number, number>> = { 'expert-turns': { 14: 200 }, 'advanced-turn-to-barrel': { 15: 230 }, 'turns-to-barrel': { 17: 230 } };

export function dsrtPricing(settingId: string, day: string, hour: number): Pick<Session, 'price' | 'priceSource' | 'pricePeriod' | 'residentPrice'> {
  if (!validDay(day)) return { price: null, priceSource: 'unconfirmed' };
  const weekDay = new Date(day + 'T12:00:00Z').getUTCDay();
  const weekend = weekDay === 0 || weekDay === 6;
  const weekendPrice = weekendTimeRates[settingId]?.[hour] ?? weekendRates[settingId];
  const weekdayPrice = weekdayRates[settingId];
  const price = weekend ? weekendPrice : (weekdayPrice ?? weekendPrice);
  if (!Number.isFinite(price)) return { price: null, priceSource: 'unconfirmed' };
  return {
    price,
    priceSource: 'operator-reference',
    pricePeriod: weekend ? 'weekend' : weekdayPrice !== undefined ? 'weekday' : 'weekend-fallback',
    ...(['learn-to-surf', 'bay-and-play'].includes(settingId) ? { residentPrice: 50 } : {}),
  };
}

export function dsrtVideoPresentation(session?: Session | null) {
  if (session?.parkId !== DSRT_ID || dsrtSetting(session.waveSettingId)?.zone !== 'Reef') return null;
  const originalDirection: Side = session.waveSettingId === 'chamber-barrels' ? 'Left' : 'Right';
  const selected = session.selectedDirection || session.direction;
  const direction = selected === 'Left' || selected === 'Right' ? selected : originalDirection;
  const mirrored = direction !== originalDirection;
  return {
    originalDirection,
    direction,
    mirrored,
    note: mirrored
      ? `${direction} wave preview · Mirrored from DSRT’s original video.`
      : `${direction} wave preview · DSRT’s original video.`,
  };
}

export const DSRT_PROFILES: WaveProfile[] = DSRT_SETTINGS.map((s) => ({
  id: 'dsrt-setting-' + s.id,
  parkId: DSRT_ID,
  setting: s.name,
  level: s.level,
  description: s.description,
  operatorTip: s.operatorTip,
  mediaId: 'dsrt-preview-' + s.id,
  exactSettingVideo: true,
  sourceUrl: DSRT_SOURCE,
}));

export const DSRT_MEDIA: Media[] = DSRT_SETTINGS.map((s) => ({
  id: 'dsrt-preview-' + s.id,
  parkId: DSRT_ID,
  kind: 'mp4',
  scope: 'wave_setting',
  exactSetting: true,
  label: 'DSRT Surf · ' + s.name,
  bundledClip: s.clip,
  posterUrl: mediaBase + 'img/waves/' + s.clip + '.jpg',
  sourceUrl: DSRT_SOURCE,
  watchUrl: mediaBase + 'video/sessions/' + s.clip + '.mp4',
}));

const sampleDay: [number, string][] = [
  [8, 'turns-to-barrel'], [9, 'malibu-turbo'], [10, 'advanced-turn-to-barrel'], [11, 'expert-turns'],
  [11.5, 'learn-to-surf'], [12, 'malibu-plus'], [12, 'bay-and-play'], [13, 'pro-barrels'], [14, 'advanced-turns'],
  [15, 'advanced-turn-to-barrel'], [15.5, 'learn-to-surf'], [16, 'malibu-plus'], [16, 'bay-and-play'],
  [17, 'turns-to-barrel'], [18, 'pro-turns'], [19, 'chamber-barrels'], [20, 'air-camp'],
];

export function sampleDsrtSessions(park: Park, day: string, bookings: SavedBooking[] = [], now = new Date()): Session[] {
  if (park.id !== DSRT_ID || park.status !== 'open' || park.access !== 'public' || !validDay(day)) return [];
  const local = localDateTime(park.timezone, now);
  if (day < local.day) return [];
  return sampleDay.flatMap(([hour, settingId], index): Session[] => {
    const setting = dsrtSetting(settingId)!;
    if ((setting.availableFrom && day < setting.availableFrom) || (day === local.day && hour * 60 <= local.minutes)) return [];
    const id = `sample:${DSRT_ID}:${day}:${settingId}:${index}`;
    const directionOptions: DirectionOption[] = (['Left', 'Right'] as Side[]).map((direction) => {
      const offered = setting.sides.includes(direction);
      const sideId = id + ':' + direction.toLowerCase();
      const capacity = offered ? setting.maxCapacity : 0;
      const booked = bookings.filter((b) => b.sessionId === sideId && b.status === 'saved').reduce((n, b) => n + b.surfers, 0);
      const initial = !offered || index === 3 || (index === 2 && direction === 'Left') ? 0 : capacity;
      return { id: sideId, direction, offered, capacity, spots: Math.max(0, initial - booked) };
    });
    return [
      {
        id,
        parkId: DSRT_ID,
        date: day,
        hour,
        level: setting.level,
        waveSettingId: setting.id,
        title: setting.name,
        zone: setting.zone,
        direction: null,
        directionOptions,
        ...dsrtPricing(settingId, day, hour),
        currency: 'USD',
        duration: setting.duration,
        surfDuration: setting.surfDuration || setting.duration,
        spots: directionOptions.reduce((n, s) => n + s.spots, 0),
        capacity: directionOptions.reduce((n, s) => n + s.capacity, 0),
        source: 'sample',
      },
    ];
  });
}

export const needsDsrtDirection = (s?: Session | null) =>
  s?.parkId === DSRT_ID && Array.isArray(s.directionOptions) && !s.selectedDirection;

export function dsrtCrowdFactor(side?: { capacity?: number; spots?: number; offered?: boolean } | null) {
  const { capacity, spots } = side || {};
  if (
    side?.offered === false ||
    !Number.isInteger(capacity) ||
    (capacity as number) <= 0 ||
    !Number.isInteger(spots) ||
    (spots as number) < 0 ||
    (spots as number) > (capacity as number)
  )
    return null;
  return { booked: (capacity as number) - (spots as number), capacity: capacity as number };
}

export function selectDsrtDirection(session: Session, direction: Side, { allowSoldOut = false } = {}): Session {
  if (!needsDsrtDirection(session)) throw new Error('Choose a DSRT session first.');
  const side = session.directionOptions!.find((s) => s.direction === direction);
  if (!side?.offered) throw new Error('This side is not offered for this session.');
  if (!side.spots && !allowSoldOut) throw new Error('This side is sold out. Choose another side or time.');
  return {
    ...session,
    id: side.id,
    groupId: session.id,
    direction: side.direction,
    selectedDirection: side.direction,
    spots: side.spots,
    capacity: side.capacity,
  };
}

export function findDsrtSession(sessions: Session[], id: string): Session | undefined {
  for (const s of sessions) {
    if (s.id === id) return s;
    if (needsDsrtDirection(s)) {
      const side = s.directionOptions!.find((d) => d.id === id && d.offered);
      if (side) return selectDsrtDirection(s, side.direction, { allowSoldOut: true });
    }
  }
  return undefined;
}

/** Undo a side selection so the guest can choose again. */
export const dsrtBase = (s: Session): Session =>
  s.groupId
    ? {
        ...s,
        id: s.groupId,
        groupId: undefined,
        direction: null,
        selectedDirection: undefined,
        spots: s.directionOptions!.reduce((n, d) => n + d.spots, 0),
        capacity: s.directionOptions!.reduce((n, d) => n + d.capacity, 0),
      }
    : s;

export const dsrtSpotsLabel = (d: DirectionOption, short = false) =>
  short
    ? `${d.direction}: ${d.spots ? `${d.spots} spot${d.spots === 1 ? '' : 's'}` : 'Sold out'}`
    : `${d.direction}: ${d.spots} spot${d.spots === 1 ? '' : 's'} available${d.spots ? '' : ' · Sold out'}`;
