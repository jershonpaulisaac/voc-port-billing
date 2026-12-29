import type { TrackingEvent, WorkflowUnit } from '@/types';
import { formatDateTime } from '@/lib/format';
import { StatusBadge } from '@/components/bills/status-badge';

export function TrackingTimeline({
  events,
  showInternal = false,
  units = [],
}: {
  events: TrackingEvent[];
  showInternal?: boolean;
  units?: WorkflowUnit[];
}) {
  if (!events.length) return <p className="text-sm text-muted-foreground">No tracking events recorded.</p>;
  const unitName = (id: number) => units.find((unit) => unit.id === id)?.name ?? `Workflow unit ${id}`;

  return (
    <ol className="divide-y divide-border">
      {events.map((event) => (
        <li key={event.id} className="py-3 first:pt-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-sm font-medium">
              {event.fromUnit !== null ? `${unitName(event.fromUnit)} → ` : ''}{unitName(event.toUnit)}
            </div>
            <time className="text-xs text-muted-foreground">{formatDateTime(event.eventAt)}</time>
          </div>
          <div className="mt-1 flex items-center gap-2">
            <StatusBadge status={event.status} />
            <span className="text-xs text-muted-foreground">
              {event.actorName ?? `Actor ID ${event.actorId}`} · {event.eventType}
            </span>
          </div>
          {event.vendorVisibleRemark ? <p className="mt-2 text-sm text-muted-foreground">{event.vendorVisibleRemark}</p> : null}
          {showInternal && event.internalRemark ? <p className="mt-1 text-xs text-muted-foreground">Internal: {event.internalRemark}</p> : null}
        </li>
      ))}
    </ol>
  );
}
