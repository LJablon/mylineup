import type { Session } from './types';

// Preview offers only. Live offers must be supplied/approved by the operator.
const PREVIEW_OFFERS: Record<string, { hours: number[]; percent: number }> = {
  'dsrt-surf': { hours: [11, 16], percent: 20 },
  'revel-surf': { hours: [13, 18], percent: 25 },
};

export function withPreviewDeals(sessions: Session[]): Session[] {
  return sessions.map((session) => {
    const offer = PREVIEW_OFFERS[session.parkId];
    if (
      session.source !== 'sample' ||
      session.priceSource === 'operator-reference' ||
      session.price == null ||
      !Number.isFinite(session.price) ||
      !offer?.hours.includes(session.hour)
    )
      return session;
    const price = Math.round(session.price * (1 - offer.percent / 100));
    if (price >= session.price || price < 0) return session;
    return {
      ...session,
      originalPrice: session.price,
      price,
      deal: { id: `preview-deal:${session.id}`, label: 'Daily deal', preview: true, saving: session.price - price },
    };
  });
}

export const dealSessions = (sessions: Session[]) =>
  sessions.filter(
    (s) => s.deal && Number.isFinite(s.originalPrice) && s.price != null && (s.originalPrice as number) > s.price,
  );
