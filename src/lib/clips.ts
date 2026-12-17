// Where to find session clips for each pool, and validation for links surfers paste in.
// Palm Springs Surf Club films sessions with Flowstate; DSRT Surf's clips are on Surfeye
// (per the operator's site); Revel confirms Flowstate but has no pool-specific page yet.
import mediaJson from '../data/media.json';

export interface ClipDestination {
  provider: 'Flowstate' | 'Surfeye';
  url: string;
  label: string;
}

export function clipDestination(parkId: string): ClipDestination | null {
  if (parkId === mediaJson.surfeye.parkId)
    return { provider: 'Surfeye', url: mediaJson.surfeye.url, label: 'Find your clips on Surfeye' };
  const flow = mediaJson.flowstate.destinations.find((d) => d.parkId === parkId) as
    | { poolUrl: string; clipFinderUrl?: string }
    | undefined;
  if (!flow) return null;
  return { provider: 'Flowstate', url: flow.clipFinderUrl || flow.poolUrl, label: 'Find your clips on Flowstate' };
}

const VIDEO_DOMAINS = ['flowstate.zone', 'surfeye.video'];

/** Accept only HTTPS share links on flowstate.zone or surfeye.video (and their subdomains). Empty is allowed. */
export function clipLink(value: string | undefined | null): string {
  const raw = String(value ?? '').trim().slice(0, 2000);
  if (!raw) return '';
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error('Enter a complete session video share link.');
  }
  if (
    u.protocol !== 'https:' ||
    u.username ||
    u.password ||
    !VIDEO_DOMAINS.some((d) => u.hostname === d || u.hostname.endsWith('.' + d))
  )
    throw new Error('Use an HTTPS share link from flowstate.zone or surfeye.video.');
  return u.href;
}
