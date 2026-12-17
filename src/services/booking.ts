// Booking client. Talks to the MyLineup server (server/), which holds the FareHarbor and Stripe
// secrets. Without EXPO_PUBLIC_API_URL the app runs a local demo checkout: nothing is charged or booked.
import { parkById } from '../lib/catalog';
import type { Session } from '../lib/types';
import type { Contact } from '../lib/validation';
import { collectPayment, type PaymentResult } from './payments';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/$/, '');

/** Which pools can be booked through MyLineup. DSRT books through ROLLER, so it links out. */
export function bookingChannel(parkId: string): 'fareharbor' | 'external' {
  return parkById(parkId)?.bookingProvider === 'fareharbor' ? 'fareharbor' : 'external';
}

export interface CheckoutRequest {
  sessionId: string;
  surfers: number;
  contact: Contact;
  rewardsCents: number;
}

export type Checkout =
  | { mode: 'demo'; checkoutId: string; amountCents: number }
  | {
      mode: 'stripe';
      checkoutId: string;
      amountCents: number;
      publishableKey: string;
      paymentIntentClientSecret: string;
    };

export interface ConfirmedBooking {
  confirmationCode: string;
  bookingUuid: string;
  amountCents: number;
  demo: boolean;
}

type Fetch = typeof fetch;

async function post<T>(path: string, body: unknown, fetchImpl: Fetch): Promise<T> {
  let r: Response;
  try {
    r = await fetchImpl(API_URL + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  } catch {
    throw new Error('Unable to connect. Check your internet connection and try again.');
  }
  let data: any;
  try {
    data = await r.json();
  } catch {
    throw new Error('The booking service is unavailable. Please try again.');
  }
  if (!r.ok) throw new Error(data?.error || 'Please try again.');
  return data as T;
}

let demoCounter = 0;

export async function startCheckout(req: CheckoutRequest, session: Session, fetchImpl: Fetch = fetch): Promise<Checkout> {
  if (!API_URL) {
    if (session.price == null) throw new Error('This session has no confirmed price.');
    return { mode: 'demo', checkoutId: `demo-${Date.now()}-${++demoCounter}`, amountCents: Math.max(0, session.price * 100 * req.surfers - req.rewardsCents) };
  }
  return post<Checkout>('/api/checkout', req, fetchImpl);
}

export async function confirmBooking(checkout: Checkout, fetchImpl: Fetch = fetch): Promise<ConfirmedBooking> {
  if (!API_URL && checkout.mode === 'demo')
    return { confirmationCode: 'DEMO-' + checkout.checkoutId.slice(-6).toUpperCase(), bookingUuid: checkout.checkoutId, amountCents: checkout.amountCents, demo: true };
  return post<ConfirmedBooking>('/api/bookings', { checkoutId: checkout.checkoutId }, fetchImpl);
}

export type BookResult = { status: 'booked'; booking: ConfirmedBooking } | Exclude<PaymentResult, { status: 'paid' }>;

/** Full flow: price on the server, collect card payment with Stripe, then create the FareHarbor booking. */
export async function book(req: CheckoutRequest, session: Session, deps = { fetch: fetch as Fetch, pay: collectPayment }): Promise<BookResult> {
  const checkout = await startCheckout(req, session, deps.fetch);
  if (checkout.mode === 'stripe') {
    const paid = await deps.pay({
      publishableKey: checkout.publishableKey,
      paymentIntentClientSecret: checkout.paymentIntentClientSecret,
      contact: req.contact,
    });
    if (paid.status !== 'paid') return paid;
  }
  return { status: 'booked', booking: await confirmBooking(checkout, deps.fetch) };
}
