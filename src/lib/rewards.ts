// Money is always integer USD cents. One point = ten cents of checkout credit.
export const pointsFromCents = (cents: number) => cents / 10;
export const formatPoints = (points: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 1 }).format(points);
export const formatMoney = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

export function redemptionQuote(balanceCents: number, subtotalCents: number, requestedPoints = 0) {
  if (![balanceCents, subtotalCents].every((n) => Number.isSafeInteger(n) && n >= 0))
    throw new Error('Unable to calculate this reward balance.');
  if (
    !Number.isFinite(requestedPoints) ||
    requestedPoints < 0 ||
    Math.abs(requestedPoints * 10 - Math.round(requestedPoints * 10)) > 0.000001
  )
    throw new Error('Enter points in steps of 0.1.');
  const maximumCents = Math.min(balanceCents, subtotalCents);
  const appliedCents = Math.min(maximumCents, Math.round(requestedPoints * 10));
  return {
    maximumPoints: pointsFromCents(maximumCents),
    appliedPoints: pointsFromCents(appliedCents),
    appliedCents,
    remainingCents: subtotalCents - appliedCents,
  };
}
