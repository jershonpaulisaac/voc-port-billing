export function formatMoney(amount: number, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency }).format(amount);
}
export function formatDate(value: string | Date): string {
  const date = new Date(value); return Number.isNaN(date.valueOf()) ? '—' : new Intl.DateTimeFormat('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }).format(date);
}
export function formatDateTime(value: string | Date): string {
  const date = new Date(value); return Number.isNaN(date.valueOf()) ? '—' : new Intl.DateTimeFormat('en-IN', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
export function timeAgo(value: string | Date): string {
  const seconds = Math.round((new Date(value).getTime() - Date.now()) / 1000);
  if (!Number.isFinite(seconds)) return '—';
  const units: [Intl.RelativeTimeFormatUnit, number][] = [['year',31536000],['month',2592000],['day',86400],['hour',3600],['minute',60]];
  const unit = units.find(([, size]) => Math.abs(seconds) >= size);
  return new Intl.RelativeTimeFormat('en', { numeric: 'auto' }).format(unit ? Math.round(seconds / unit[1]) : seconds, unit?.[0] ?? 'second');
}
export const formatFileSize = (bytes: number): string => bytes < 1024 ? `${bytes} B` : bytes < 1048576 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1048576).toFixed(1)} MB`;
