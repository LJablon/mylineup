import { PARKS, sessionsFor } from '../../lib/catalog';
import { addDays, isoDay } from '../../lib/engine';

const date = addDays(isoDay(new Date()), 2);
const session = sessionsFor(PARKS[2], date)[0]; // Revel Surf
const contact = { name: 'Test Surfer', email: 'test@example.com', phone: '5550100199' };
const req = { sessionId: session.id, surfers: 2, contact, rewardsCents: 0 };

function load(apiUrl: string) {
  process.env.EXPO_PUBLIC_API_URL = apiUrl;
  let mod!: typeof import('../booking');
  jest.isolateModules(() => {
    mod = require('../booking');
  });
  return mod;
}

const json = (status: number, body: unknown) => Promise.resolve({ ok: status < 400, status, json: async () => body } as Response);

afterEach(() => {
  delete process.env.EXPO_PUBLIC_API_URL;
});

it('knows which pools book through FareHarbor', () => {
  const { bookingChannel } = load('');
  expect(bookingChannel('revel-surf')).toBe('fareharbor');
  expect(bookingChannel('palm-springs-surf-club')).toBe('fareharbor');
  expect(bookingChannel('dsrt-surf')).toBe('external');
});

it('runs a local demo checkout without a server', async () => {
  const { book } = load('');
  const fetch = jest.fn();
  const pay = jest.fn();
  const result = await book(req, session, { fetch, pay });
  expect(result).toMatchObject({ status: 'booked', booking: { demo: true, amountCents: session.price! * 200 } });
  expect(fetch).not.toHaveBeenCalled();
  expect(pay).not.toHaveBeenCalled();
});

it('pays with Stripe, then confirms the FareHarbor booking', async () => {
  const { book } = load('https://api.example.test/');
  const fetch = jest.fn((url: string) =>
    url.endsWith('/api/checkout')
      ? json(200, { mode: 'stripe', checkoutId: 'c1', amountCents: 25000, publishableKey: 'pk_test_x', paymentIntentClientSecret: 'pi_1_secret' })
      : json(200, { confirmationCode: 'FH123', bookingUuid: 'uuid-1', amountCents: 25000, demo: false }),
  );
  const pay = jest.fn(async () => ({ status: 'paid' as const }));
  const result = await book(req, session, { fetch: fetch as never, pay });
  expect(fetch.mock.calls[0][0]).toBe('https://api.example.test/api/checkout');
  expect(pay).toHaveBeenCalledWith(expect.objectContaining({ paymentIntentClientSecret: 'pi_1_secret', publishableKey: 'pk_test_x', contact }));
  expect(JSON.parse((fetch.mock.calls[1] as unknown as [string, RequestInit])[1].body as string)).toEqual({ checkoutId: 'c1' });
  expect(result).toEqual({ status: 'booked', booking: { confirmationCode: 'FH123', bookingUuid: 'uuid-1', amountCents: 25000, demo: false } });
});

it('does not book when the guest cancels the payment sheet', async () => {
  const { book } = load('https://api.example.test');
  const fetch = jest.fn(() => json(200, { mode: 'stripe', checkoutId: 'c1', amountCents: 1, publishableKey: 'pk', paymentIntentClientSecret: 's' }));
  const result = await book(req, session, { fetch: fetch as never, pay: async () => ({ status: 'cancelled' as const }) });
  expect(result).toEqual({ status: 'cancelled' });
  expect(fetch).toHaveBeenCalledTimes(1);
});

it('surfaces server errors', async () => {
  const { book } = load('https://api.example.test');
  const fetch = jest.fn(() => json(409, { error: 'The pool has no availability at this time.' }));
  await expect(book(req, session, { fetch: fetch as never, pay: jest.fn() })).rejects.toThrow('no availability');
});
