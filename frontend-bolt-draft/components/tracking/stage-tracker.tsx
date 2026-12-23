import { Check, Circle } from 'lucide-react';
import type { WorkflowUnit, WorkflowUnitKey } from '@/types';

export function StageTracker({ currentUnit, status, visitedUnits = [], units = [] }: { currentUnit: WorkflowUnitKey; status: string; visitedUnits?: WorkflowUnitKey[]; units?: WorkflowUnit[] }) {
  const stages = units;
  return <div aria-label={`Current status ${status}`} className="flex gap-3 overflow-x-auto pb-2">
    {stages.length ? stages.map((unit, index) => {
      const current = unit.key === currentUnit; const visited = visitedUnits.includes(unit.key);
      return <div key={unit.id} className="flex min-w-28 items-center gap-2 text-xs">
        <span className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border ${current ? 'border-brand bg-brand text-white' : visited ? 'border-brand-teal bg-brand-teal text-white' : 'border-border text-muted-foreground'}`}>{visited || current ? <Check className="h-3.5 w-3.5"/> : <Circle className="h-3 w-3"/>}</span>
        <span className={current ? 'font-semibold text-foreground' : 'text-muted-foreground'}>{unit.name}</span>{index < stages.length - 1 ? <span className="text-border">—</span> : null}
      </div>;
    }) : <p className="text-sm text-muted-foreground">Current unit: {currentUnit} · {status}. Workflow units have not been configured.</p>}
  </div>;
}
