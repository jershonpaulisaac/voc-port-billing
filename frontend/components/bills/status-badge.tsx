import { Badge } from '@/components/ui/badge';

type StatusBadgeProps = {
  status: string;
  className?: string;
};

const STATUS_STYLES: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-700 border-slate-200',
  submitted: 'bg-blue-50 text-blue-700 border-blue-200',
  at_dak: 'bg-cyan-50 text-cyan-700 border-cyan-200',
  under_review: 'bg-amber-50 text-amber-700 border-amber-200',
  forwarded: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  approved: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rejected: 'bg-red-50 text-red-700 border-red-200',
  on_hold: 'bg-orange-50 text-orange-700 border-orange-200',
  paid: 'bg-green-50 text-green-700 border-green-200',
};

function formatStatus(status: string): string {
  return status
    .replace(/[_-]/g, ' ')
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const normalizedStatus = status.toLowerCase();

  return (
    <Badge
      variant="outline"
      className={`${STATUS_STYLES[normalizedStatus] ?? 'bg-gray-50 text-gray-700 border-gray-200'} ${className ?? ''}`}
    >
      {formatStatus(status)}
    </Badge>
  );
}
