// Minimal FareHarbor External API v1 client. Keys stay on the server.
// Docs: https://developer.fareharbor.com/api/external/v1/ (access is granted per company by FareHarbor).

export interface FareHarborConfig {
  appKey: string;
  userKey: string;
  baseUrl?: string;
  fetch?: typeof fetch;
}

export interface FhAvailability {
  pk: number;
  start_at: string; // e.g. 2026-12-18T16:00:00-0800 (pool local time with offset)
  end_at: string;
  capacity?: number;
  customer_type_rates?: FhCustomerTypeRate[];
}

export interface FhCustomerTypeRate {
  pk: number;
  capacity?: number | null;
  customer_type: { singular: string };
  customer_prototype: { total_including_tax: number; total?: number };
}

export interface FhContact {
  name: string;
  phone: string;
  email: string;
}

export interface FhBooking {
  pk: number;
  uuid: string;
  display_id: string;
  status: string;
}

export class FareHarborError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export class FareHarbor {
  private base: string;
  private fetch: typeof fetch;

  constructor(private config: FareHarborConfig) {
    this.base = (config.baseUrl ?? 'https://fareharbor.com/api/external/v1').replace(/\/$/, '');
    this.fetch = config.fetch ?? fetch;
  }

  private async request<T>(path: string, body?: unknown): Promise<T> {
    const r = await this.fetch(this.base + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'X-FareHarbor-API-App': this.config.appKey,
        'X-FareHarbor-API-User': this.config.userKey,
        ...(body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    const data = (await r.json().catch(() => ({}))) as { error?: string };
    if (!r.ok) throw new FareHarborError(data.error || `FareHarbor request failed (${r.status})`, r.status);
    return data as T;
  }

  async availabilitiesOn(company: string, itemPk: number, date: string) {
    const data = await this.request<{ availabilities: FhAvailability[] }>(
      `/companies/${company}/items/${itemPk}/minimal/availabilities/date/${date}/`,
    );
    return data.availabilities;
  }

  async availability(company: string, pk: number) {
    return (await this.request<{ availability: FhAvailability }>(`/companies/${company}/availabilities/${pk}/`)).availability;
  }

  async validateBooking(company: string, pk: number, body: BookingBody) {
    return this.request<{ is_bookable: boolean; error?: string }>(`/companies/${company}/availabilities/${pk}/bookings/validate/`, body);
  }

  async createBooking(company: string, pk: number, body: BookingBody) {
    return (await this.request<{ booking: FhBooking }>(`/companies/${company}/availabilities/${pk}/bookings/`, body)).booking;
  }
}

export interface BookingBody {
  contact: FhContact;
  customers: { customer_type_rate: number }[];
  note?: string;
}

/** Minutes after local midnight from a FareHarbor timestamp, read from its own wall clock (offset ignored). */
export function localStartMinutes(startAt: string) {
  const m = /T(\d{2}):(\d{2})/.exec(startAt);
  return m ? Number(m[1]) * 60 + Number(m[2]) : NaN;
}

/** The FareHarbor availability that starts at the sample session's local start time. */
export function matchAvailability(availabilities: FhAvailability[], date: string, hour: number) {
  const minutes = Math.round(hour * 60);
  return availabilities.find((a) => a.start_at.startsWith(date) && localStartMinutes(a.start_at) === minutes);
}

/** Pick the adult/standard rate: the configured customer type name, else the first rate. */
export function pickRate(availability: FhAvailability, customerType?: string) {
  const rates = availability.customer_type_rates ?? [];
  return (customerType && rates.find((r) => r.customer_type.singular.toLowerCase() === customerType.toLowerCase())) || rates[0];
}
