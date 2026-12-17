// MyLineup booking API: prices a session, takes card payment with Stripe, then books it with FareHarbor.
// Without Stripe and FareHarbor credentials it runs in demo mode: nothing is charged or booked.
import express, { type Request, type Response } from 'express';
import { randomUUID } from 'node:crypto';
import { findSession, parkById, waveName } from '../src/lib/catalog';
import { needsDsrtDirection } from '../src/lib/dsrt';
import type { Session } from '../src/lib/types';
import { validateContact, type Contact } from '../src/lib/validation';
import { FareHarbor, FareHarborError, matchAvailability, pickRate } from './fareharbor';

/** The slice of the Stripe SDK this server uses (keeps tests free of network calls). */
export interface StripeLike {
  paymentIntents: {
    create(params: {
      amount: number;
      currency: string;
      automatic_payment_methods: { enabled: boolean };
      receipt_email?: string;
      description?: string;
      metadata?: Record<string, string>;
    }): Promise<{ id: string; client_secret: string | null; status: string; amount: number }>;
    retrieve(id: string): Promise<{ id: string; status: string; amount: number }>;
  };
  refunds: { create(params: { payment_intent: string }): Promise<unknown> };
}

/** Where each pool lives in FareHarbor. `items` maps a wave profile id (or level, or "default") to an item pk. */
export interface PoolBookingConfig {
  company: string;
  items: Record<string, number>;
  customerType?: string;
}

export interface AppDeps {
  stripe?: StripeLike;
  stripePublishableKey?: string;
  fareharbor?: FareHarbor;
  pools?: Record<string, PoolBookingConfig>;
  now?: () => Date;
}

interface CheckoutRecord {
  id: string;
  mode: 'demo' | 'stripe';
  session: Session;
  surfers: number;
  contact: Contact;
  amountCents: number;
  company?: string;
  availabilityPk?: number;
  ratePk?: number;
  paymentIntentId?: string;
  // needs_review: paid, but whether FareHarbor booked it is unknown. A person must reconcile it; never retry or refund automatically.
  state: 'pending' | 'booking' | 'booked' | 'needs_review';
  booking?: { confirmationCode: string; bookingUuid: string; amountCents: number; demo: boolean };
}

class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}

export function itemFor(config: PoolBookingConfig, session: Session) {
  return config.items[session.profileId ?? ''] ?? config.items[session.waveSettingId ?? ''] ?? config.items[session.level] ?? config.items.default;
}

export function createApp(deps: AppDeps = {}) {
  const app = express();
  app.use(express.json({ limit: '20kb' }));
  // In-memory for the pilot. Production needs a durable store so a restart can't lose a paid checkout.
  const checkouts = new Map<string, CheckoutRecord>();
  const live = !!(deps.stripe && deps.fareharbor);
  const partial = !live && !!(deps.stripe || deps.fareharbor);

  app.get('/health', (_req, res) => {
    res.json({ ok: true, mode: live ? 'live' : partial ? 'misconfigured' : 'demo' });
  });

  app.post(
    '/api/checkout',
    handle(async (req) => {
      if (partial) throw new HttpError(503, 'Booking is temporarily unavailable. Please try again later.');
      const { sessionId, surfers, contact, rewardsCents } = req.body ?? {};
      const session = typeof sessionId === 'string' ? findSession(sessionId, deps.now?.()) : undefined;
      if (!session) throw new HttpError(404, 'This session is no longer available. Choose another time.');
      if (needsDsrtDirection(session)) throw new HttpError(400, 'Choose a side for this DSRT session first.');
      const park = parkById(session.parkId)!;
      if (park.bookingProvider !== 'fareharbor') throw new HttpError(400, `${park.name} takes bookings on its own website.`);
      if (!Number.isInteger(surfers) || surfers < 1 || surfers > Math.min(6, session.spots))
        throw new HttpError(400, 'Choose between 1 and 6 surfers, up to the spots available.');
      if (rewardsCents) throw new HttpError(400, 'Reward points can’t be redeemed yet.');
      let guest: Contact;
      try {
        guest = validateContact(contact ?? {});
      } catch (e) {
        throw new HttpError(400, (e as Error).message);
      }

      const record: CheckoutRecord = { id: randomUUID(), mode: 'demo', session, surfers, contact: guest, amountCents: 0, state: 'pending' };

      if (!live) {
        if (session.price == null) throw new HttpError(400, 'This session has no confirmed price.');
        record.amountCents = session.price * 100 * surfers;
        checkouts.set(record.id, record);
        return { mode: 'demo', checkoutId: record.id, amountCents: record.amountCents };
      }

      // Live: find the real FareHarbor availability for this start time and charge its price.
      const config = deps.pools?.[park.id];
      const itemPk = config && itemFor(config, session);
      if (!config || !itemPk) throw new HttpError(503, `${park.name} isn’t connected for booking yet.`);
      const fh = deps.fareharbor!;
      const match = matchAvailability(await fh.availabilitiesOn(config.company, itemPk, session.date), session.date, session.hour);
      if (!match) throw new HttpError(409, 'The pool has no availability at this time. Choose another session.');
      const availability = await fh.availability(config.company, match.pk);
      const rate = pickRate(availability, config.customerType);
      if (!rate) throw new HttpError(409, 'The pool has no bookable rate for this session.');
      const body = bookingBody(guest, rate.pk, surfers, record.id);
      const check = await fh.validateBooking(config.company, match.pk, body);
      if (!check.is_bookable) throw new HttpError(409, check.error || 'Not enough spots left for this party. Choose fewer surfers or another time.');

      record.mode = 'stripe';
      record.company = config.company;
      record.availabilityPk = match.pk;
      record.ratePk = rate.pk;
      record.amountCents = rate.customer_prototype.total_including_tax * surfers; // FareHarbor amounts are in cents
      const intent = await deps.stripe!.paymentIntents.create({
        amount: record.amountCents,
        currency: 'usd',
        automatic_payment_methods: { enabled: true },
        receipt_email: guest.email,
        description: `${park.name} · ${waveName(session)} · ${session.date}`,
        metadata: { checkoutId: record.id, parkId: park.id, sessionId: session.id, surfers: String(surfers), availabilityPk: String(match.pk) },
      });
      record.paymentIntentId = intent.id;
      checkouts.set(record.id, record);
      return {
        mode: 'stripe',
        checkoutId: record.id,
        amountCents: record.amountCents,
        publishableKey: deps.stripePublishableKey,
        paymentIntentClientSecret: intent.client_secret,
      };
    }),
  );

  app.post(
    '/api/bookings',
    handle(async (req) => {
      const record = checkouts.get(String(req.body?.checkoutId ?? ''));
      if (!record) throw new HttpError(404, 'Checkout not found. Start your booking again.');
      if (record.booking) return record.booking; // idempotent retries
      if (record.state === 'booking') throw new HttpError(409, 'This booking is already being confirmed.');
      if (record.state === 'needs_review') throw new HttpError(409, 'We’re checking this booking with the pool and will email you. You won’t be charged twice.');

      if (record.mode === 'demo') {
        record.state = 'booked';
        record.booking = { confirmationCode: 'DEMO-' + record.id.slice(0, 6).toUpperCase(), bookingUuid: record.id, amountCents: record.amountCents, demo: true };
        return record.booking;
      }

      // Claim the checkout before the first await, so a concurrent confirm for it gets the 409 above.
      record.state = 'booking';
      let intentId: string;
      try {
        const intent = await deps.stripe!.paymentIntents.retrieve(record.paymentIntentId!);
        if (intent.status !== 'succeeded') throw new HttpError(402, 'Payment hasn’t completed. Please try again.');
        intentId = intent.id;
      } catch (e) {
        record.state = 'pending'; // nothing was booked: the guest can try again
        throw e;
      }

      try {
        const booking = await deps.fareharbor!.createBooking(record.company!, record.availabilityPk!, bookingBody(record.contact, record.ratePk!, record.surfers, record.id));
        record.state = 'booked';
        record.booking = { confirmationCode: booking.display_id, bookingUuid: booking.uuid, amountCents: record.amountCents, demo: false };
        return record.booking;
      } catch (e) {
        const rejected = e instanceof FareHarborError && e.status >= 400 && e.status < 500;
        if (!rejected) {
          // Timeout, dropped connection or 5xx: FareHarbor may have booked it. Refunding could leave a paid-for spot free,
          // and retrying could book it twice, so hold the payment for a person to reconcile.
          record.state = 'needs_review';
          console.error(`Booking ${record.id} needs review: FareHarbor outcome unknown (payment ${intentId})`, e);
          throw new HttpError(502, 'We couldn’t get a confirmation from the pool yet. We’ll check and email you. You won’t be charged twice.');
        }
        // FareHarbor explicitly refused: no spot was booked, so never keep the money.
        try {
          await deps.stripe!.refunds.create({ payment_intent: intentId });
        } catch (refundError) {
          record.state = 'needs_review';
          console.error(`Booking ${record.id} needs review: refund failed (payment ${intentId})`, refundError);
          throw new HttpError(502, 'The pool couldn’t confirm this booking. We’ll refund your payment and email you.');
        }
        checkouts.delete(record.id);
        throw new HttpError(502, 'The pool couldn’t confirm this booking. Your payment has been refunded.');
      }
    }),
  );

  return app;
}

function bookingBody(contact: Contact, ratePk: number, surfers: number, checkoutId: string) {
  return {
    contact,
    customers: Array.from({ length: surfers }, () => ({ customer_type_rate: ratePk })),
    note: `Booked through MyLineup · checkout ${checkoutId}`,
  };
}

function handle(fn: (req: Request) => Promise<unknown>) {
  return async (req: Request, res: Response) => {
    try {
      res.json(await fn(req));
    } catch (e) {
      if (e instanceof HttpError) res.status(e.status).json({ error: e.message });
      else {
        console.error(e);
        res.status(502).json({ error: 'The booking service is unavailable. Please try again.' });
      }
    }
  };
}
