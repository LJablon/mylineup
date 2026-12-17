import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { addDays, isoDay, type LatLng, type TimeOfDay } from '../lib/engine';
import { waveName } from '../lib/catalog';
import type { Level, LineupRecord, Session } from '../lib/types';
import type { Contact } from '../lib/validation';

export const MAX_COMPARE = 3;
const STORAGE_KEY = 'mylineup:v1';

export const LOCATIONS: Record<string, LatLng & { name: string }> = {
  palmsprings: { name: 'Palm Springs, CA', latitude: 33.83, longitude: -116.55 },
  sandiego: { name: 'San Diego, CA', latitude: 32.72, longitude: -117.16 },
  losangeles: { name: 'Los Angeles, CA', latitude: 34.05, longitude: -118.24 },
  phoenix: { name: 'Phoenix, AZ', latitude: 33.45, longitude: -112.07 },
};

/** A favorited session keeps a snapshot so it still reads well once the sample schedule moves on. */
export interface SavedSession {
  id: string;
  parkId: string;
  date: string;
  hour: number;
  waveName: string;
  level: Level;
  price: number | null;
  direction: string | null;
  savedAt: string;
}

export interface Search {
  locationKey: string;
  location: (LatLng & { name: string }) | null;
  radius: number;
  date: string;
  pool: string;
  level: 'all' | Level;
  time: TimeOfDay;
}

export interface State {
  hydrated: boolean;
  favoritePools: string[];
  savedSessions: SavedSession[];
  records: LineupRecord[];
  compare: Session[];
  search: Search;
  rewardsCents: number;
  contact: Contact;
}

type Persisted = Pick<State, 'favoritePools' | 'savedSessions' | 'records' | 'rewardsCents' | 'contact'>;

export const initialState = (now = new Date()): State => ({
  hydrated: false,
  favoritePools: [],
  savedSessions: [],
  records: [],
  compare: [],
  rewardsCents: 0,
  contact: { name: '', email: '', phone: '' },
  search: {
    locationKey: 'palmsprings',
    location: LOCATIONS.palmsprings,
    radius: 500,
    date: addDays(isoDay(now), 1),
    pool: 'all',
    level: 'all',
    time: 'all',
  },
});

type Action =
  | { type: 'hydrate'; data: Partial<Persisted> }
  | { type: 'toggleFavoritePool'; id: string }
  | { type: 'toggleSavedSession'; session: Session }
  | { type: 'removeSavedSession'; id: string }
  | { type: 'toggleCompare'; session: Session }
  | { type: 'clearCompare' }
  | { type: 'setSearch'; patch: Partial<Search> }
  | { type: 'upsertRecord'; record: LineupRecord }
  | { type: 'setContact'; contact: Contact }
  | { type: 'adjustRewards'; cents: number };

const sameSession = (a: Session, b: Session) => a.id === b.id || (!!a.groupId && a.groupId === b.id) || (!!b.groupId && b.groupId === a.id);

export function reducer(state: State, action: Action): State {
  switch (action.type) {
    case 'hydrate':
      return { ...state, ...action.data, hydrated: true };
    case 'toggleFavoritePool':
      return {
        ...state,
        favoritePools: state.favoritePools.includes(action.id)
          ? state.favoritePools.filter((p) => p !== action.id)
          : [...state.favoritePools, action.id],
      };
    case 'toggleSavedSession': {
      const s = action.session;
      if (state.savedSessions.some((x) => x.id === s.id))
        return { ...state, savedSessions: state.savedSessions.filter((x) => x.id !== s.id) };
      const saved: SavedSession = {
        id: s.id,
        parkId: s.parkId,
        date: s.date,
        hour: s.hour,
        waveName: waveName(s),
        level: s.level,
        price: s.price,
        direction: s.selectedDirection ?? s.direction,
        savedAt: new Date().toISOString(),
      };
      return { ...state, savedSessions: [saved, ...state.savedSessions] };
    }
    case 'removeSavedSession':
      return { ...state, savedSessions: state.savedSessions.filter((x) => x.id !== action.id) };
    case 'toggleCompare': {
      if (state.compare.some((x) => sameSession(x, action.session)))
        return { ...state, compare: state.compare.filter((x) => !sameSession(x, action.session)) };
      if (state.compare.length >= MAX_COMPARE) return state;
      return { ...state, compare: [...state.compare, action.session] };
    }
    case 'clearCompare':
      return { ...state, compare: [] };
    case 'setSearch':
      return { ...state, search: { ...state.search, ...action.patch } };
    case 'upsertRecord': {
      const exists = state.records.some((r) => r.id === action.record.id);
      return {
        ...state,
        records: exists
          ? state.records.map((r) => (r.id === action.record.id ? action.record : r))
          : [action.record, ...state.records],
      };
    }
    case 'setContact':
      return { ...state, contact: action.contact };
    case 'adjustRewards':
      return { ...state, rewardsCents: Math.max(0, state.rewardsCents + action.cents) };
  }
}

interface Store {
  state: State;
  dispatch: (a: Action) => void;
  /** Toggle a session for comparison. Returns false when the 3-wave limit blocks it. */
  toggleCompare: (s: Session) => boolean;
  isComparing: (s: Session) => boolean;
}

const StoreContext = createContext<Store | null>(null);

export function StoreProvider({ children, initial }: { children: ReactNode; initial?: Partial<State> }) {
  const [state, dispatch] = useReducer(reducer, undefined, () => ({ ...initialState(), ...initial }));

  useEffect(() => {
    if (state.hydrated) return;
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => dispatch({ type: 'hydrate', data: raw ? JSON.parse(raw) : {} }))
      .catch(() => dispatch({ type: 'hydrate', data: {} }));
  }, [state.hydrated]);

  const { favoritePools, savedSessions, records, rewardsCents, contact, hydrated } = state;
  useEffect(() => {
    if (!hydrated) return;
    const data: Persisted = { favoritePools, savedSessions, records, rewardsCents, contact };
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(data)).catch(() => {});
  }, [hydrated, favoritePools, savedSessions, records, rewardsCents, contact]);

  const { compare } = state;
  const isComparing = useCallback((s: Session) => compare.some((x) => sameSession(x, s)), [compare]);
  const toggleCompare = useCallback(
    (s: Session) => {
      if (!isComparing(s) && compare.length >= MAX_COMPARE) return false;
      dispatch({ type: 'toggleCompare', session: s });
      return true;
    },
    [isComparing, compare.length],
  );

  const value = useMemo(() => ({ state, dispatch, toggleCompare, isComparing }), [state, toggleCompare, isComparing]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const store = useContext(StoreContext);
  if (!store) throw new Error('useStore must be used inside StoreProvider');
  return store;
}
