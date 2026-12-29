import type { ReactNode, ElementType } from 'react';

type PageHeaderProps = {
  title: string;
  description?: string;
  children?: ReactNode;
};

export function PageHeader({ title, description, children }: PageHeaderProps) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{title}</h1>
        {description ? (
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{description}</p>
        ) : null}
      </div>
      {children ? <div className="shrink-0">{children}</div> : null}
    </div>
  );
}

type StatCardProps = {
  label: string;
  value: string | number;
  hint?: string;
  tone?: 'primary' | 'accent' | 'warning';
};

export function StatCard({ label, value, hint, tone }: StatCardProps) {
  const valueColor =
    tone === 'warning'
      ? 'text-amber-700'
      : tone === 'accent'
        ? 'text-emerald-700'
        : tone === 'primary'
          ? 'text-[#2b6777]'
          : 'text-foreground';

  return (
    <div className="rounded-lg border border-border bg-white p-4 shadow-sm">
      <p className="text-xs font-medium text-muted-foreground">
        {label}
      </p>

      <p className={`mt-3 text-2xl font-semibold tabular-nums ${valueColor}`}>
        {value}
      </p>

      {hint ? (
        <p className="mt-1 text-xs text-muted-foreground">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

type EmptyStateProps = {
  title: string;
  description?: string;
  action?: ReactNode;
  icon?: ElementType;
};

export function EmptyState({ title, description, action, icon: Icon }: EmptyStateProps) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border bg-white px-5 py-10 text-center">
      {Icon ? (
        <Icon className="mb-3 h-8 w-8 text-muted-foreground" />
      ) : null}
      <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      {description ? (
        <p className="mt-1 max-w-md text-sm text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}
