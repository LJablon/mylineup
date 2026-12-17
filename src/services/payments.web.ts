// Stripe's React Native SDK has no web build. The web preview supports demo checkout only.
import type { PaymentResult, PaymentSheetParams } from './payments';

export type { PaymentResult, PaymentSheetParams };

export async function collectPayment(_p: PaymentSheetParams): Promise<PaymentResult> {
  return { status: 'failed', message: 'Card payments are available in the iOS and Android app.' };
}
