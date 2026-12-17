// Worldwide pool directory (69 researched locations). A listing never implies a live MyLineup connection.
import worldJson from '../data/world-pools.json';

export interface WorldPool {
  id: string;
  name: string;
  city: string;
  country: string;
  continent: string;
  latitude: number;
  longitude: number;
  type: string;
  access: string;
  pilot?: boolean;
  officialUrl?: string;
  sourceUrl?: string;
  bookingUrl?: string;
  description?: string;
  technology?: string;
}

export const WORLD_POOLS = worldJson.pools as WorldPool[];

export interface DirectoryFilter {
  query?: string;
  region?: string;
  type?: string;
  access?: string;
}

const normalize = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();

export function filterDirectory(pools: WorldPool[], { query = '', region = 'all', type = 'all', access = 'all' }: DirectoryFilter = {}) {
  const terms = normalize(query).trim().split(/\s+/).filter(Boolean);
  return pools.filter(
    (p) =>
      (region === 'all' || p.continent === region) &&
      (type === 'all' || p.type === type || p.type === 'both') &&
      (access === 'all' || p.access === access) &&
      terms.every((t) => normalize([p.name, p.city, p.country, p.technology ?? ''].join(' ')).includes(t)),
  );
}

export const accessLabel = (p: WorldPool) =>
  ({
    public: 'Public access',
    private: 'Private / members',
    planned: 'Future project',
    paused: 'Temporarily closed',
    research: 'Research facility',
    unverified: 'Check with operator',
  })[p.access] || 'Check with operator';

export const typeLabel = (p: WorldPool) =>
  ({ lagoon: 'Surf lagoon', standing: 'Standing wave', both: 'Lagoon + standing wave' })[p.type] || 'Wave pool';

const https = (url?: string) => {
  try {
    return url && new URL(url).protocol === 'https:' ? url : null;
  } catch {
    return null;
  }
};

export function poolSessionAction(pool: WorldPool): { kind: 'preview' | 'external' | 'unavailable'; url?: string | null; label: string; note: string } {
  const url = pool.access === 'public' ? https(pool.bookingUrl) || https(pool.officialUrl) : https(pool.officialUrl);
  if (pool.pilot && pool.access === 'public')
    return { kind: 'preview', label: 'View available sessions', note: 'Book through MyLineup, or view the sample schedule.' };
  if (pool.access === 'public' && url)
    return { kind: 'external', url, label: 'View available sessions', note: 'Check dates, prices and availability on the pool’s website.' };
  const states: Record<string, [string, string]> = {
    public: ['Sessions not linked yet', 'Visit the listing source for more information about this pool.'],
    private: ['Ask about access', 'This is a private or members’ facility. Confirm access directly with the pool.'],
    paused: ['Check reopening updates', 'This pool is listed as temporarily closed. Check with the operator before planning a visit.'],
    planned: ['View project updates', 'A future surf destination. Public sessions are not available through MyLineup.'],
    research: ['Explore the facility', 'A research facility, with no public session schedule connected.'],
  };
  const [label, note] = states[pool.access] || ['Check with the pool', 'Confirm access and session availability directly with the operator.'];
  return { kind: url ? 'external' : 'unavailable', url, label, note };
}

export const REGIONS = ['North America', 'South America', 'Europe', 'Asia', 'Oceania', 'Africa'];
