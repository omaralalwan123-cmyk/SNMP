import type { ReactNode } from "react";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

export const btn = {
  primary: `inline-flex items-center justify-center gap-1.5 rounded-lg bg-accent px-3.5 py-2 text-sm font-medium text-white shadow-xs transition-colors hover:bg-accent-strong disabled:cursor-not-allowed disabled:opacity-50 ${focus}`,
  secondary: `inline-flex items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-sm font-medium text-ink shadow-xs transition-colors hover:bg-surface-2 disabled:cursor-not-allowed disabled:opacity-50 ${focus}`,
  icon: `inline-flex h-9 w-9 items-center justify-center rounded-lg border border-border bg-surface text-ink-2 shadow-xs transition-colors hover:bg-surface-2 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 ${focus}`,
};

export const inputClass =
  "mt-1.5 block w-full rounded-lg border border-border bg-surface px-3 py-2 font-mono text-sm text-ink shadow-xs placeholder:text-ink-3 focus:border-accent focus:outline-none focus:ring-3 focus:ring-accent/15";

/** Card with a titled header; children supply their own padding */
export function Panel({
  id,
  title,
  description,
  actions,
  children,
  className = "",
}: {
  id: string;
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section aria-labelledby={id} className={`flex min-w-0 flex-col rounded-xl border border-border bg-surface shadow-xs ${className}`}>
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4">
        <div className="min-w-0">
          <h2 id={id} className="text-[15px] font-semibold text-ink">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-ink-3">{description}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </header>
      {children}
    </section>
  );
}

/** Horizontal usage bar with value; turns amber above the threshold */
export function Meter({ value, threshold }: { value: number | null; threshold?: number }) {
  const over = value !== null && threshold !== undefined && value > threshold;
  return (
    <div className="flex items-center gap-3">
      <div className="relative h-1.5 w-20 rounded-full bg-surface-2" aria-hidden="true">
        {value !== null && (
          <div
            className="h-full rounded-full"
            style={{ width: `${Math.min(100, Math.max(0, value))}%`, background: over ? "var(--warning)" : "var(--accent)" }}
          />
        )}
        {threshold !== undefined && (
          <div className="absolute -top-0.5 h-2.5 w-px bg-ink-3" style={{ left: `${threshold}%` }} />
        )}
      </div>
      <span className="tabular w-12 text-sm font-medium text-ink">{value === null ? "—" : `${value.toFixed(1)}%`}</span>
    </div>
  );
}

export function Segmented<K extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { key: K; label: string }[];
  value: K;
  onChange: (k: K) => void;
}) {
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-lg bg-surface-2 p-0.5">
      {options.map((o) => (
        <button
          key={o.key}
          type="button"
          aria-pressed={value === o.key}
          onClick={() => onChange(o.key)}
          className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${focus} ${
            value === o.key ? "bg-surface text-ink shadow-xs" : "text-ink-3 hover:text-ink"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
