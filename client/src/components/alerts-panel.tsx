import type { Alert, AlertType, Device } from "@/lib/api";
import { ALERT_TYPES, formatDateTime, timeAgo } from "@/lib/status";
import { BellIcon } from "./icons";
import { StatusIcon } from "./status-badge";

export type AlertFilter = AlertType | "all";

export function AlertsPanel({
  alerts,
  devices,
  now,
  typeFilter,
  deviceFilter,
  onTypeFilter,
  onDeviceFilter,
}: {
  alerts: Alert[] | null;
  devices: Device[];
  now: number | null;
  typeFilter: AlertFilter;
  deviceFilter: number | null;
  onTypeFilter: (f: AlertFilter) => void;
  onDeviceFilter: (id: number | null) => void;
}) {
  const filters: { key: AlertFilter; label: string }[] = [
    { key: "all", label: "All" },
    ...Object.entries(ALERT_TYPES).map(([key, v]) => ({ key: key as AlertType, label: v.label })),
  ];

  return (
    <section
      className="flex min-h-0 flex-1 flex-col rounded-xl border border-border bg-surface shadow-xs"
      aria-labelledby="alerts-heading"
    >
      <div className="border-b border-border px-5 py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 id="alerts-heading" className="text-[15px] font-semibold text-ink">Alerts</h2>
            {alerts && (
              <span className="tabular rounded-full bg-surface-2 px-2 py-0.5 text-xs font-medium text-ink-2">
                {alerts.length}
              </span>
            )}
          </div>
          <select
            value={deviceFilter ?? ""}
            onChange={(e) => onDeviceFilter(e.target.value ? Number(e.target.value) : null)}
            aria-label="Filter alerts by device"
            className="rounded-lg border border-border bg-surface px-2 py-1.5 text-xs text-ink-2 shadow-xs focus:border-accent focus:outline-none"
          >
            <option value="">All devices</option>
            {devices.map((d) => (
              <option key={d.id} value={d.id}>{d.ip_address}</option>
            ))}
          </select>
        </div>
        <div className="mt-3 inline-flex flex-wrap gap-0.5 rounded-lg bg-surface-2 p-0.5" role="group" aria-label="Filter alerts by type">
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              aria-pressed={typeFilter === f.key}
              onClick={() => onTypeFilter(f.key)}
              className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-accent ${
                typeFilter === f.key ? "bg-surface text-ink shadow-xs" : "text-ink-3 hover:text-ink"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <ol className="min-h-0 flex-1 divide-y divide-border overflow-y-auto" aria-live="polite">
        {alerts === null ? (
          <li className="p-5 text-sm text-ink-3">Loading alerts…</li>
        ) : alerts.length === 0 ? (
          <li className="flex flex-col items-center gap-3 px-6 py-12 text-center">
            <span className="grid h-10 w-10 place-items-center rounded-full bg-surface-2 text-ink-3">
              <BellIcon size={18} />
            </span>
            <span className="text-sm text-ink-3">
              {typeFilter !== "all" || deviceFilter ? "No alerts match these filters." : "No alerts yet. Everything looks quiet."}
            </span>
          </li>
        ) : (
          alerts.map((a) => {
            const t = ALERT_TYPES[a.alert_type];
            return (
              <li key={a.id} className="flex gap-3 px-5 py-3 transition-colors hover:bg-surface-2/50">
                <span
                  className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg"
                  style={{ background: `color-mix(in srgb, ${t.color} 12%, transparent)` }}
                >
                  <StatusIcon health={t.health} size={15} />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                    <span className="text-sm font-medium text-ink">
                      {t.label} <span className="font-mono text-xs font-normal text-ink-3">{a.device_ip}</span>
                    </span>
                    <time dateTime={a.timestamp} title={formatDateTime(a.timestamp)} className="tabular text-xs text-ink-3">
                      {now ? timeAgo(a.timestamp, now) : ""}
                    </time>
                  </div>
                  <p className="mt-0.5 break-words text-xs leading-relaxed text-ink-2">{a.alert_message}</p>
                </div>
              </li>
            );
          })
        )}
      </ol>
    </section>
  );
}
