import request from 'supertest';
import { PARKS, sessionsFor } from '../../src/lib/catalog';
import { addDays, isoDay } from '../../src/lib/engine';
import { createApp, type StripeLike } from '../app';
import { FareHarbor, localStartMinutes, matchAvailability, pickRate } from '../fareharbor';

const date = addDays(isoDay(new Date()), 2);
const pssc = sessionsFor(PARKS[0], date).find((s) => s.spots >= 2 && s.price != null)!;
const dsrt = sessionsFor(PARKS[1], date).find((s) => s.directionOptions?.length)!;
const contact = { name: 'Test Surfer', email: 'test@example.com', phone: '5550100199' };
const order = { sessionId: pssc.id, surfers: 2, contact, rewardsCents: 0 };

const pad = (n: number) => String(n).padStart(2, '0');
const startAt = (hour: number) => `${date}T${pad(Math.floor(hour))}:${pad(Math.round((hour % 1) * 60))}:00-0800`;

describe('demo mode (no credentials)', () => {
  const app = createApp();

  it('reports demo mode', async () => {
    expect((await request(app).get('/health')).body).toEqual({ ok: true, mode: 'demo' });
  });

  it('prices the session and confirms a demo booking idempotently', async () => {
    const checkout = await request(app).post('/api/checkout').send(order).expect(200);
    expect(checkout.body).toMatchObject({ mode: 'demo', amountCents: pssc.price! * 200 });
    const first = await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(200);
    expect(first.body).toMatchObject({ demo: true, confirmationCode: expect.stringMatching(/^DEMO-/) });
    const again = await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(200);
    expect(again.body).toEqual(first.body);
  });

  it.each([
    ['an unknown session', { sessionId: 'sample:nowhere:2020-01-01:9:x' }, 404, 'no longer available'],
    ['a DSRT session without a side', { sessionId: dsrt.id }, 400, 'Choose a side'],
    ['zero surfers', { surfers: 0 }, 400, 'between 1 and 6'],
    ['reward points', { rewardsCents: 500 }, 400, 'can’t be redeemed'],
    ['a bad email', { contact: { ...contact, email: 'nope' } }, 400, 'email'],
  ])('rejects %s', async (_label, patch, status, message) => {
    const res = await request(app).post('/api/checkout').send({ ...order, ...patch }).expect(status);
    expect(res.body.error).toContain(message);
  });

  it('rejects an unknown checkout', async () => {
    await request(app).post('/api/bookings').send({ checkoutId: 'missing' }).expect(404);
  });
});

it('refuses to book when only one of Stripe and FareHarbor is configured', async () => {
  const app = createApp({ stripe: fakeStripe().stripe });
  expect((await request(app).get('/health')).body.mode).toBe('misconfigured');
  await request(app).post('/api/checkout').send(order).expect(503);
});

describe('live mode (Stripe + FareHarbor)', () => {
  const RATE_CENTS = 21_550; // FareHarbor price incl. tax, per surfer

  function setup({ bookFails = false as false | 'rejected' | 'lost', noSlot = false } = {}) {
    const calls: { url: string; body?: any }[] = [];
    const fetch = jest.fn(async (url: string, init?: RequestInit) => {
      const body = init?.body ? JSON.parse(String(init.body)) : undefined;
      calls.push({ url, body });
      const ok = (data: unknown) => ({ ok: true, status: 200, json: async () => data }) as Response;
      if (url.includes('/minimal/availabilities/date/'))
        return ok({ availabilities: [{ pk: 1, start_at: startAt(pssc.hour - 1), end_at: '' }, ...(noSlot ? [] : [{ pk: 77, start_at: startAt(pssc.hour), end_at: '' }])] });
      if (url.endsWith('/availabilities/77/'))
        return ok({
          availability: {
            pk: 77,
            start_at: startAt(pssc.hour),
            end_at: '',
            customer_type_rates: [
              { pk: 5, customer_type: { singular: 'Spectator' }, customer_prototype: { total_including_tax: 0 } },
              { pk: 9, customer_type: { singular: 'Surfer' }, customer_prototype: { total_including_tax: RATE_CENTS } },
            ],
          },
        });
      if (url.endsWith('/bookings/validate/')) return ok({ is_bookable: true });
      if (url.endsWith('/bookings/'))
        if (bookFails === 'lost') throw new TypeError('network request failed'); // FareHarbor may have committed it
        return bookFails === 'rejected'
          ? ({ ok: false, status: 400, json: async () => ({ error: 'Sold out' }) } as Response)
          : ok({ booking: { pk: 1, uuid: 'fh-uuid', display_id: '#123456', status: 'booked' } });
      throw new Error('unexpected ' + url);
    });
    const fareharbor = new FareHarbor({ appKey: 'app', userKey: 'user', baseUrl: 'https://fh.test/api/external/v1', fetch: fetch as never });
    const { stripe, setStatus } = fakeStripe();
    const app = createApp({
      stripe,
      stripePublishableKey: 'pk_test_123',
      fareharbor,
      pools: { 'palm-springs-surf-club': { company: 'psscompany', items: { default: 4242 }, customerType: 'surfer' } },
    });
    return { app, calls, fetch, stripe, setStatus };
  }

  it('charges the FareHarbor price through Stripe, then books it', async () => {
    const { app, calls, stripe, setStatus } = setup();
    const checkout = await request(app).post('/api/checkout').send(order).expect(200);
    expect(checkout.body).toMatchObject({ mode: 'stripe', amountCents: RATE_CENTS * 2, publishableKey: 'pk_test_123', paymentIntentClientSecret: 'pi_1_secret' });
    expect(calls[0].url).toBe(`https://fh.test/api/external/v1/companies/psscompany/items/4242/minimal/availabilities/date/${date}/`);
    expect(calls[2].body.customers).toEqual([{ customer_type_rate: 9 }, { customer_type_rate: 9 }]);
    expect(stripe.paymentIntents.create).toHaveBeenCalledWith(expect.objectContaining({ amount: RATE_CENTS * 2, currency: 'usd', receipt_email: contact.email }));

    // Not paid yet: nothing is booked.
    await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(402);
    expect(calls.some((c) => c.url.endsWith('/77/bookings/'))).toBe(false);

    setStatus('succeeded');
    const booked = await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(200);
    expect(booked.body).toEqual({ confirmationCode: '#123456', bookingUuid: 'fh-uuid', amountCents: RATE_CENTS * 2, demo: false });
    expect(stripe.refunds.create).not.toHaveBeenCalled();
  });

  it('refunds the payment if FareHarbor cannot confirm the booking', async () => {
    const { app, stripe, setStatus } = setup({ bookFails: 'rejected' });
    const checkout = await request(app).post('/api/checkout').send(order).expect(200);
    setStatus('succeeded');
    const res = await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(502);
    expect(res.body.error).toContain('refunded');
    expect(stripe.refunds.create).toHaveBeenCalledWith({ payment_intent: 'pi_1' });
  });

  it('books once when the same paid checkout is confirmed twice at the same time', async () => {
    const { app, calls, stripe, setStatus } = setup();
    const checkout = await request(app).post('/api/checkout').send(order).expect(200);
    setStatus('succeeded');
    const send = () => request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId });
    const [a, b] = await Promise.all([send(), send()]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    expect(calls.filter((c) => c.url.endsWith('/77/bookings/'))).toHaveLength(1);
    expect(stripe.refunds.create).not.toHaveBeenCalled();
    // Once booked, retries return the same booking.
    expect((await send().expect(200)).body.confirmationCode).toBe('#123456');
  });

  it('lets the guest retry after confirming before payment completed', async () => {
    const { app, setStatus } = setup();
    const checkout = await request(app).post('/api/checkout').send(order).expect(200);
    await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(402);
    setStatus('succeeded');
    await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(200);
  });

  it('holds the payment, without refunding or rebooking, when the FareHarbor response is lost', async () => {
    const { app, calls, stripe, setStatus } = setup({ bookFails: 'lost' });
    const checkout = await request(app).post('/api/checkout').send(order).expect(200);
    setStatus('succeeded');
    const res = await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(502);
    expect(res.body.error).toContain('won’t be charged twice');
    expect(stripe.refunds.create).not.toHaveBeenCalled();
    // A retry must not create a second booking at FareHarbor.
    await request(app).post('/api/bookings').send({ checkoutId: checkout.body.checkoutId }).expect(409);
    expect(calls.filter((c) => c.url.endsWith('/77/bookings/'))).toHaveLength(1);
  });

  it('does not charge when FareHarbor has no slot at that time', async () => {
    const { app, stripe } = setup({ noSlot: true });
    await request(app).post('/api/checkout').send(order).expect(409);
    expect(stripe.paymentIntents.create).not.toHaveBeenCalled();
  });

  it('only books pools that use FareHarbor', async () => {
    const { app } = setup();
    const res = await request(app).post('/api/checkout').send({ ...order, sessionId: dsrt.id + ':left' });
    expect(res.status).toBe(400);
  });
});

describe('FareHarbor helpers', () => {
  it('reads the local start time and matches the session hour', () => {
    expect(localStartMinutes('2026-12-18T16:30:00-0800')).toBe(990);
    const list = [{ pk: 1, start_at: '2026-12-18T16:00:00-0800', end_at: '' }];
    expect(matchAvailability(list, '2026-12-18', 16)?.pk).toBe(1);
    expect(matchAvailability(list, '2026-12-19', 16)).toBeUndefined();
  });
  it('falls back to the first rate', () => {
    const a = { pk: 1, start_at: '', end_at: '', customer_type_rates: [{ pk: 3, customer_type: { singular: 'Adult' }, customer_prototype: { total_including_tax: 1 } }] };
    expect(pickRate(a, 'surfer')?.pk).toBe(3);
  });
});

function fakeStripe() {
  let status = 'requires_payment_method';
  const stripe = {
    paymentIntents: {
      create: jest.fn(async (p: { amount: number }) => ({ id: 'pi_1', client_secret: 'pi_1_secret', status, amount: p.amount })),
      retrieve: jest.fn(async (id: string) => {
        await new Promise((r) => setTimeout(r, 10)); // a real network round trip, so concurrent requests interleave
        return { id, status, amount: 0 };
      }),
    },
    refunds: { create: jest.fn(async () => ({})) },
  } satisfies StripeLike;
  return { stripe, setStatus: (s: string) => (status = s) };
}
