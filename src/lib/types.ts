export type Level = 'Beginner' | 'Intermediate' | 'Advanced';
export type Side = 'Left' | 'Right';

export interface Park {
  id: string;
  name: string;
  city: string;
  region: string;
  country: string;
  latitude: number;
  longitude: number;
  timezone: string;
  access: string;
  status: string;
  waveType: string;
  officialUrl: string;
  bookingUrl: string;
  bookingProvider: string;
  description: string;
  distance?: number | null;
}

export interface DirectionOption {
  id: string;
  direction: Side;
  offered: boolean;
  capacity: number;
  spots: number;
}

export interface Deal {
  id: string;
  label: string;
  preview: boolean;
  saving: number;
}

export interface Session {
  id: string;
  parkId: string;
  date: string;
  hour: number;
  level: Level;
  direction: string | null;
  price: number | null;
  currency: 'USD';
  duration: number;
  surfDuration?: number;
  spots: number;
  capacity: number;
  source: 'sample' | 'fareharbor';
  title: string;
  profileId?: string;
  priceSource?: 'operator-reference' | 'unconfirmed' | 'fareharbor';
  pricePeriod?: 'weekday' | 'weekend' | 'weekend-fallback';
  residentPrice?: number;
  waveSettingId?: string;
  zone?: 'Bay' | 'Reef';
  directionOptions?: DirectionOption[];
  selectedDirection?: Side;
  groupId?: string;
  originalPrice?: number;
  deal?: Deal;
  /** FareHarbor availability primary key, when a live feed supplied this session. */
  availabilityPk?: number;
}

export interface WaveProfile {
  id: string;
  parkId: string;
  setting: string;
  level: string;
  description: string;
  operatorTip?: string;
  sourceUrl: string;
  mediaId?: string | null;
  comparisonMediaId?: string;
  exactSettingVideo?: boolean;
}

export interface Media {
  id: string;
  parkId: string;
  label: string;
  kind: 'mp4' | 'hls' | 'youtube' | 'vimeo';
  scope: string;
  exactSetting: boolean;
  videoId?: string;
  videoUrl?: string;
  /** Name of a clip bundled with the app (see ui/bundledVideos), played instead of videoUrl. */
  bundledClip?: string;
  embedUrl?: string;
  watchUrl?: string;
  posterUrl?: string;
  thumbnailUrl?: string;
  sourceUrl: string;
}

/** A confirmed booking or a self-reported surf log, stored in My Lineup. */
export interface LineupRecord {
  id: string;
  kind: 'booking' | 'surf_log';
  status: 'confirmed' | 'cancelled' | 'refunded' | 'surfed';
  parkId: string;
  date: string;
  hour: number;
  duration: number | null;
  level: Level;
  waveName: string;
  notes: string;
  flowstateUrl: string;
  surfers?: number;
  startsAt?: string;
  endsAt?: string;
  timezone?: string;
  confirmationCode?: string;
  sessionId?: string;
  totalCents?: number;
  savingsCents?: number;
  rewardsCents?: number;
  createdAt: string;
}
