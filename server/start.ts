// Run with: npm run server   (reads .env via --env-file-if-exists)
import Stripe from 'stripe';
import { createApp, type PoolBookingConfig, type StripeLike } from './app';
import { FareHarbor } from './fareharbor';

const env = process.env;
const stripe = env.STRIPE_SECRET_KEY ? (new Stripe(env.STRIPE_SECRET_KEY) as unknown as StripeLike) : undefined;
const fareharbor =
  env.FAREHARBOR_APP_KEY && env.FAREHARBOR_USER_KEY
    ? new FareHarbor({ appKey: env.FAREHARBOR_APP_KEY, userKey: env.FAREHARBOR_USER_KEY, baseUrl: env.FAREHARBOR_BASE_URL })
    : undefined;
// e.g. {"revel-surf":{"company":"revelsurf","items":{"default":123456}},"palm-springs-surf-club":{"company":"...","items":{"pssc-slabs":111,"default":222}}}
const pools: Record<string, PoolBookingConfig> = env.FAREHARBOR_POOLS ? JSON.parse(env.FAREHARBOR_POOLS) : {};

const app = createApp({ stripe, stripePublishableKey: env.STRIPE_PUBLISHABLE_KEY, fareharbor, pools });
const port = Number(env.PORT || 8787);
app.listen(port, () => {
  const mode = stripe && fareharbor ? 'live (Stripe + FareHarbor)' : stripe || fareharbor ? 'MISCONFIGURED: set both Stripe and FareHarbor keys' : 'demo (no charges, no bookings)';
  console.log(`MyLineup booking API on http://localhost:${port} · ${mode}`);
});
