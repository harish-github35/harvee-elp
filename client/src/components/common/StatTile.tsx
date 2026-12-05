import type { ReactNode } from 'react';

/** A single figure with its label. */
export function StatTile({
  label,
  value,
  icon,
}: {
  label: string;
  value: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-4 rounded-2xl border-2 border-border bg-card p-4">
      {icon && (
        <span
          aria-hidden
          className="rounded-xl bg-success-surface p-3 text-primary-strong [&_svg]:size-6"
        >
          {icon}
        </span>
      )}
      <div>
        <p className="text-3xl font-extrabold">{value}</p>
        <p className="text-sm font-semibold text-muted-foreground">{label}</p>
      </div>
    </div>
  );
}
