// Stripe PaymentSheet on iOS/Android. The secret key never reaches the app: the MyLineup
// server creates the PaymentIntent and returns only its client secret.
import { initPaymentSheet, initStripe, presentPaymentSheet } from '@stripe/stripe-react-native';
import type { Contact } from '../lib/validation';

export interface PaymentSheetParams {
  publishableKey: string;
  paymentIntentClientSecret: string;
  contact: Contact;
}

export type PaymentResult = { status: 'paid' } | { status: 'cancelled' } | { status: 'failed'; message: string };

export async function collectPayment(p: PaymentSheetParams): Promise<PaymentResult> {
  await initStripe({ publishableKey: p.publishableKey, merchantIdentifier: 'merchant.com.mylineup', urlScheme: 'mylineup' });
  const init = await initPaymentSheet({
    merchantDisplayName: 'MyLineup',
    paymentIntentClientSecret: p.paymentIntentClientSecret,
    returnURL: 'mylineup://stripe-redirect',
    defaultBillingDetails: { name: p.contact.name, email: p.contact.email, phone: p.contact.phone },
  });
  if (init.error) return { status: 'failed', message: init.error.message };
  const result = await presentPaymentSheet();
  if (!result.error) return { status: 'paid' };
  if (result.error.code === 'Canceled') return { status: 'cancelled' };
  return { status: 'failed', message: result.error.message };
}
