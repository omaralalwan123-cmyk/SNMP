"use client";

import { useEffect, useState } from "react";
import { api, CPU_THRESHOLD, MAX_DEVICES, POLL_INTERVAL_SECONDS, type Alert, type Device, type Metric } from "@/lib/api";
import { deviceHealth, HEALTH, timeAgo } from "@/lib/status";
import { AddDeviceDialog } from "./add-device-form";
import { AlertsPanel, type AlertFilter } from "./alerts-panel";
import { DeviceDetail } from "./device-detail";
import { DevicesTable } from "./devices-table";
import { ActivityIcon, AlertTriangleIcon, BellIcon, CheckIcon, PlusIcon, RefreshIcon, ServerIcon, type IconProps } from "./icons";
import { NetworkMap } from "./network-map";
import { btn } from "./ui";

// How often the UI re-reads the API (the backend itself polls devices every 60s)
const REFRESH_MS = 10_000;

export function Dashboard() {
  const [tick, setTick] = useState(0);
  const [now, setNow] = useState<number | null>(null);
  const [devices, setDevices] = useState<Device[] | null>(null);
  const [alerts, setAlerts] = useState<Alert[] | null>(null);
  const [metrics, setMetrics] = useState<{ deviceId: number; data: Metric[] } | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [alertType, setAlertType] = useState<AlertFilter>("all");
  const [alertDevice, setAlertDevice] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);

  const refresh = () => setTick((t) => t + 1);
  const selected = devices?.find((d) => d.id === selectedId) ?? devices?.[0] ?? null;

  useEffect(() => {
    const refreshTimer = setInterval(() => setTick((t) => t + 1), REFRESH_MS);
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      clearInterval(refreshTimer);
      clearInterval(clock);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api.devices().then(
      (d) => {
        if (cancelled) return;
        setDevices(d);
        setError(null);
        setLastSync(Date.now());
        setNow(Date.now());
      },
      (e: Error) => !cancelled && setError(e.message),
    );
    return () => {
      cancelled = true;
    };
  }, [tick]);

  useEffect(() => {
    let cancelled = false;
    api
      .alerts({ type: alertType === "all" ? undefined : alertType, device: alertDevice ?? undefined, limit: 150 })
      .then((a) => !cancelled && setAlerts(a), () => {});
    return () => {
      cancelled = true;
    };
  }, [tick, alertType, alertDevice]);

  const selectedDeviceId = selected?.id;
  useEffect(() => {
    if (selectedDeviceId === undefined) return;
    let cancelled = false;
    api.metrics(selectedDeviceId).then((data) => !cancelled && setMetrics({ deviceId: selectedDeviceId, data }), () => {});
    return () => {
      cancelled = true;
    };
  }, [tick, selectedDeviceId]);

  const healths = (devices ?? []).map(deviceHealth);
  const healthy = healths.filter((h) => h === "healthy").length;
  const attention = healths.filter((h) => h !== "healthy" && h !== "pending").length;
  const totalAlerts = (devices ?? []).reduce((n, d) => n + d.alert_count, 0);
  const worst = healths.length ? healths.reduce((a, b) => (HEALTH[a].rank <= HEALTH[b].rank ? a : b)) : null;
  const full = (devices?.length ?? 0) >= MAX_DEVICES;

  const status: "live" | "offline" | "connecting" = error ? "offline" : lastSync ? "live" : "connecting";

  return (
    <div className="flex min-h-full flex-1 flex-col">
      {/* Top bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-surface/85 backdrop-blur">
        <div className="mx-auto flex h-14 w-full max-w-350 items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-accent text-white">
              <ActivityIcon size={17} />
            </span>
            <div className="leading-tight">
              <div className="text-[15px] font-semibold text-ink">SNMP Monitor</div>
              <div className="hidden text-xs text-ink-3 sm:block">Network operations</div>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-ink-3 md:inline">
              {lastSync && now ? `Synced ${timeAgo(new Date(lastSync).toISOString(), now)}` : ""}
            </span>
            <LivePill status={status} />
            <button type="button" onClick={refresh} className={btn.icon} aria-label="Refresh now" title="Refresh now">
              <RefreshIcon size={16} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-350 flex-1 space-y-6 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
        {/* Page header */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">Network overview</h1>
            <p className="mt-1 text-sm text-ink-2">
              Live CPU, memory and interface health for your monitored devices.
            </p>
          </div>
          <button
            type="button"
            className={btn.primary}
            onClick={() => setAdding(true)}
            disabled={full}
            title={full ? `Limit of ${MAX_DEVICES} devices reached` : undefined}
          >
            <PlusIcon size={16} />
            Add device
          </button>
        </div>

        {error && (
          <div
            role="alert"
            className="flex items-start gap-3 rounded-xl border p-4 text-sm"
            style={{
              borderColor: "color-mix(in srgb, var(--critical) 35%, transparent)",
              background: "color-mix(in srgb, var(--critical) 7%, var(--surface))",
            }}
          >
            <AlertTriangleIcon size={18} className="mt-0.5 shrink-0" style={{ color: "var(--critical)" }} />
            <div>
              <p className="font-medium text-ink">Can’t reach the monitoring API</p>
              <p className="mt-0.5 text-ink-2">
                {error} Start the backend with{" "}
                <code className="rounded bg-surface-2 px-1 font-mono text-xs">python manage.py runserver</code> in{" "}
                <code className="rounded bg-surface-2 px-1 font-mono text-xs">snmp_project/</code>. Retrying every{" "}
                {REFRESH_MS / 1000}s.
              </p>
            </div>
          </div>
        )}

        {/* KPIs */}
        <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <Kpi
            label="Devices"
            value={devices ? `${devices.length}` : "—"}
            suffix={`/ ${MAX_DEVICES}`}
            hint="Monitored devices"
            icon={ServerIcon}
            tone="var(--accent)"
          />
          <Kpi
            label="Healthy"
            value={devices ? `${healthy}` : "—"}
            hint="Passing all checks on last poll"
            icon={CheckIcon}
            tone="var(--good)"
          />
          <Kpi
            label="Need attention"
            value={devices ? `${attention}` : "—"}
            hint={worst && attention ? `Most severe: ${HEALTH[worst].label}` : "No active issues"}
            icon={AlertTriangleIcon}
            tone={attention && worst ? HEALTH[worst].color : "var(--ink-3)"}
          />
          <Kpi
            label="Alerts"
            value={devices ? `${totalAlerts}` : "—"}
            hint="Logged since monitoring began"
            icon={BellIcon}
            tone="var(--serious)"
          />
        </dl>

        <DevicesTable
          devices={devices}
          selectedId={selected?.id ?? null}
          now={now}
          onSelect={setSelectedId}
          onAdd={() => setAdding(true)}
        />

        {/* Detail + alerts: alerts column matches the detail panel's height on wide screens */}
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
          <div className="min-w-0">
            {selected ? (
              <DeviceDetail
                key={selected.id}
                device={selected}
                metrics={metrics?.deviceId === selected.id ? metrics.data : null}
                now={now}
                onChanged={refresh}
                onDeleted={() => {
                  setSelectedId(null);
                  refresh();
                }}
              />
            ) : (
              <div className="grid h-full min-h-72 place-items-center rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-ink-3">
                {devices === null ? "Loading…" : "Select or add a device to see its CPU history."}
              </div>
            )}
          </div>
          <div className="relative flex max-h-130 min-h-105 flex-col xl:max-h-none">
            <div className="flex min-h-0 flex-1 flex-col xl:absolute xl:inset-0">
              <AlertsPanel
                alerts={alerts}
                devices={devices ?? []}
                now={now}
                typeFilter={alertType}
                deviceFilter={alertDevice}
                onTypeFilter={setAlertType}
                onDeviceFilter={setAlertDevice}
              />
            </div>
          </div>
        </div>

        <NetworkMap devices={devices ?? []} selectedId={selected?.id ?? null} onSelect={setSelectedId} />
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex w-full max-w-350 flex-wrap items-center justify-between gap-2 px-4 py-4 text-xs text-ink-3 sm:px-6 lg:px-8">
          <span>SNMP Monitor</span>
          <span className="tabular">
            SNMP v2c · Device poll every {POLL_INTERVAL_SECONDS}s · Dashboard refresh every {REFRESH_MS / 1000}s · CPU alert above {CPU_THRESHOLD}%
          </span>
        </div>
      </footer>

      <AddDeviceDialog
        open={adding}
        onClose={() => setAdding(false)}
        onAdded={(d) => {
          setSelectedId(d.id);
          refresh();
        }}
      />
    </div>
  );
}

function LivePill({ status }: { status: "live" | "offline" | "connecting" }) {
  const cfg = {
    live: { label: "Live", color: "var(--good)" },
    offline: { label: "API offline", color: "var(--critical)" },
    connecting: { label: "Connecting", color: "var(--ink-3)" },
  }[status];
  return (
    <span
      className="inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-xs font-medium text-ink"
      style={{
        borderColor: `color-mix(in srgb, ${cfg.color} 30%, transparent)`,
        background: `color-mix(in srgb, ${cfg.color} 10%, transparent)`,
      }}
      role="status"
    >
      <span className="relative flex h-2 w-2" aria-hidden="true">
        {status === "live" && (
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: cfg.color }} />
        )}
        <span className="relative inline-flex h-2 w-2 rounded-full" style={{ background: cfg.color }} />
      </span>
      {cfg.label}
    </span>
  );
}

function Kpi({
  label,
  value,
  suffix,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  suffix?: string;
  hint: string;
  icon: (p: IconProps) => React.JSX.Element;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <dt className="text-sm font-medium text-ink-2">{label}</dt>
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg"
          style={{ color: tone, background: `color-mix(in srgb, ${tone} 12%, transparent)` }}
          aria-hidden="true"
        >
          <Icon size={16} />
        </span>
      </div>
      <dd className="mt-2 flex items-baseline gap-1.5">
        <span className="tabular text-3xl font-semibold tracking-tight text-ink">{value}</span>
        {suffix && <span className="text-sm text-ink-3">{suffix}</span>}
      </dd>
      <dd className="mt-1 truncate text-xs text-ink-3">{hint}</dd>
    </div>
  );
}
