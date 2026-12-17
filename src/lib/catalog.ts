// Pilot catalogue: the three pools, their media and wave descriptions, and session lookup.
import mediaJson from '../data/media.json';
import { withPreviewDeals } from './deals';
import { DSRT_CALENDAR, DSRT_ID, DSRT_MEDIA, DSRT_PROFILES, findDsrtSession, sampleDsrtSessions } from './dsrt';
import { sampleSessions } from './engine';
import type { Level, Media, Park, Session, WaveProfile } from './types';

export const PILOT_IDS = ['palm-springs-surf-club', 'dsrt-surf', 'revel-surf'] as const;

export const PARKS: Park[] = [
  {
    id: 'palm-springs-surf-club',
    name: 'Palm Springs Surf Club',
    city: 'Palm Springs',
    region: 'California',
    country: 'United States',
    latitude: 33.83,
    longitude: -116.55,
    timezone: 'America/Los_Angeles',
    access: 'public',
    status: 'open',
    waveType: 'surf_lagoon',
    officialUrl: 'https://palmspringssurfclub.com/',
    bookingUrl: 'https://palmspringssurfclub.com/surf/',
    bookingProvider: 'fareharbor',
    description: 'Desert surf destination with public sessions, private pool bookings and instruction.',
  },
  {
    id: 'dsrt-surf',
    name: 'DSRT Surf',
    city: 'Palm Desert',
    region: 'California',
    country: 'United States',
    latitude: 33.72,
    longitude: -116.37,
    timezone: 'America/Los_Angeles',
    access: 'public',
    status: 'open',
    waveType: 'surf_lagoon',
    officialUrl: 'https://www.dsrtsurf.com/',
    bookingUrl: DSRT_CALENDAR,
    bookingProvider: 'roller',
    description: 'Wavegarden surf lagoon in Palm Desert with sessions from beginner waves to barrels.',
  },
  {
    id: 'revel-surf',
    name: 'Revel Surf',
    city: 'Mesa',
    region: 'Arizona',
    country: 'United States',
    latitude: 33.37,
    longitude: -111.69,
    timezone: 'America/Phoenix',
    access: 'public',
    status: 'open',
    waveType: 'surf_lagoon_and_standing_wave',
    officialUrl: 'https://revelsurf.com/',
    bookingUrl: 'https://fareharbor.com/embeds/book/revelsurf/?flow=1409249&full-items=yes',
    bookingProvider: 'fareharbor',
    description: 'Cannon Beach surf venue with a surf lagoon and a river wave.',
  },
];

export const MEDIA: Media[] = [...(mediaJson.media as Media[]), ...DSRT_MEDIA];
export const PROFILES: WaveProfile[] = [...(mediaJson.sessionDescriptions as WaveProfile[]), ...DSRT_PROFILES];

const waveProfiles: Record<string, Record<Level, string>> = {
  'palm-springs-surf-club': { Beginner: 'pssc-waikiki', Intermediate: 'pssc-intermediate', Advanced: 'pssc-advanced' },
  'revel-surf': { Beginner: 'revel-learn', Intermediate: 'revel-malibu', Advanced: 'revel-trestles' },
  'dsrt-surf': { Beginner: 'dsrt-beginner', Intermediate: 'dsrt-intermediate', Advanced: 'dsrt-advanced' },
};

export const parkById = (id: string) => PARKS.find((p) => p.id === id);

export function profileFor(s: Session): WaveProfile | undefined {
  const id =
    s.parkId === DSRT_ID && s.waveSettingId
      ? 'dsrt-setting-' + s.waveSettingId
      : (s.profileId ?? waveProfiles[s.parkId]?.[s.level]);
  return PROFILES.find((p) => p.id === id);
}

export const waveName = (s: Session) => profileFor(s)?.setting || s.level;

export const zoneLabel = (park: Park) => (park.timezone === 'America/Phoenix' ? 'Arizona' : 'Pacific');

export function sessionsFor(park: Park, date: string, now = new Date()): Session[] {
  return withPreviewDeals(park.id === DSRT_ID ? sampleDsrtSessions(park, date, [], now) : sampleSessions(park, date, [], now));
}

/** Session ids embed park and date (`sample:<park>:<date>:...`), so any id can be regenerated. */
export function findSession(id: string, now = new Date()): Session | undefined {
  const [, parkId, date] = id.split(':');
  const park = parkById(parkId);
  if (!park || !date) return undefined;
  return findDsrtSession(sessionsFor(park, date, now), id);
}

const PLAYABLE = ['mp4', 'hls', 'youtube', 'vimeo'];

/** Pick the video to show for a wave. Detail prefers the exact setting clip; comparison prefers matching overview footage. */
export function comparisonMedia(profile: WaveProfile | undefined, parkId: string, preferSetting = false) {
  const ids = preferSetting ? [profile?.mediaId, profile?.comparisonMediaId] : [profile?.comparisonMediaId, profile?.mediaId];
  return ids
    .map((id) => MEDIA.find((m) => m.id === id))
    .find((m) => m && m.parkId === parkId && PLAYABLE.includes(m.kind) && !['rules', 'media_service_overview'].includes(m.scope));
}

export function mediaCaption(s: Session, m: Media | undefined, profile?: WaveProfile) {
  if (!m) return 'Pool imagery · Exact setting video coming soon';
  if (profile?.id === 'pssc-intermediate') return `${m.label} · Advanced footage for reference`;
  if (profile?.exactSettingVideo && m.exactSetting) return `${m.label} · Exact setting`;
  return `${m.label} · Pool overview, not this exact wave setting`;
}

export const priceKind = (s: Session) => (s.priceSource === 'operator-reference' ? 'Listed' : s.source === 'fareharbor' ? 'Live' : 'Sample');
