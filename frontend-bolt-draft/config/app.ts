export const APP_ORG = 'V.O. Chidambaranar Port Authority';

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL?.trim() ||
  'http://127.0.0.1:8000';

export const DEMO_MODE =
  process.env.NEXT_PUBLIC_DEMO_MODE === 'true';

export const STATUS_LABELS: Record<string, string> = {
  REGISTERED: 'Registered',
  FORWARDED: 'Forwarded',
  IN_PROGRESS: 'In progress',
  ON_HOLD: 'On hold',
  PAID: 'Paid',
  CANCELLED: 'Cancelled',
};
