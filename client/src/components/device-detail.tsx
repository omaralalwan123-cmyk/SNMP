"use client";

import { useState } from "react";
import { api, CPU_THRESHOLD, type Device, type Metric } from "@/lib/api";
import { deviceHealth, formatDateTime, timeAgo } from "@/lib/status";
import { CpuChart } from "./cpu-chart";
import { RefreshIcon, TrashIcon } from "./icons";
import { StatusBadge } from "./status-badge";
import { btn, Panel, Segmented } from "./ui";

const WINDOWS = [
  { key: "1h", label: "1h", ms: 3_600_000 },
  { key: "6h", label: "6h", ms: 6 * 3_600_000 },
  { key: "24h", label: "24h", ms: 24 * 3_600_000 },
] as const;

export function DeviceDetail({
  device,
  metrics,
  now,
  onChanged,
  onDeleted,
}: {
  device: Device;
  /** newest first, as returned by the API */
  metrics: Metric[] | null;
  now: number | null;
  onChanged: () => void;
  onDeleted: () => void;
}) {
  const [windowKey, setWindowKey] = useState<(typeof WINDOWS)[number]["key"]>("1h");
  const [view, setView] = useState<"chart" | "table">("chart");
  const [busy, setBusy] = useState<"poll" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);

  const span = WINDOWS.find((w) => w.key === windowKey)!.ms;
  const end = now ?? 0;
  const inWindow = (metrics ?? []).filter((m) => new Date(m.timestamp).getTime() >= end - span);
  const chronological = [...inWindow].reverse();
  const cpuValues = inWindow.map((m) => m.cpu_usage).filter((v): v is number => v !== null);
  const stats = cpuValues.length
    ? {
        avg: cpuValues.reduce((a, b) => a + b, 0) / cpuValues.length,
        max: Math.max(...cpuValues),
        breaches: cpuValues.filter((v) => v > CPU_THRESHOLD).length,
        unreachable: inWindow.length - cpuValues.length,
      }
    : null;

  async function pollNow() {
    setBusy("poll");
    setError(null);
    try {
      await api.pollNow(device.id);
      onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Poll failed");
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    if (!confirm(`Stop monitoring ${device.ip_address}? Its metrics and alerts will be deleted.`)) return;
    setBusy("delete");
    setError(null);
    try {
      await api.deleteDevice(device.id);
      onDeleted();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Delete failed");
      setBusy(null);
    }
  }

  const latest = device.latest_metric;

  return (
    <Panel
      id="detail-heading"
      title={
        <span className="flex flex-wrap items-center gap-2.5">
          <span className="font-mono text-base">{device.ip_address}</span>
          <StatusBadge health={deviceHealth(device)} size="sm" />
        </span>
      }
      description={
        latest && now
          ? `Last polled ${timeAgo(latest.timestamp, now)} · ${formatDateTime(latest.timestamp)}`
          : "No data collected yet"
      }
      actions={
        <>
          <button type="button" onClick={pollNow} disabled={busy !== null} className={btn.secondary}>
            <RefreshIcon size={15} className={busy === "poll" ? "animate-spin" : undefined} />
            {busy === "poll" ? "Polling…" : "Poll now"}
          </button>
          <button
            type="button"
            onClick={remove}
            disabled={busy !== null}
            aria-label={`Remove ${device.ip_address}`}
            title="Remove device"
            className={`${btn.icon} hover:text-critical`}
          >
            <TrashIcon size={15} />
          </button>
        </>
      }
    >
      {error && (
        <p role="alert" className="mx-5 mt-4 rounded-lg border px-3 py-2 text-sm text-ink" style={{ borderColor: "color-mix(in srgb, var(--critical) 35%, transparent)", background: "color-mix(in srgb, var(--critical) 8%, transparent)" }}>
          {error}
        </p>
      )}

      <div className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold text-ink">CPU usage</h3>
            <p className="text-xs text-ink-3">Average processor load across all cores (hrProcessorLoad)</p>
          </div>
          <div className="flex gap-2">
            <Segmented
              label="Time range"
              options={WINDOWS.map((w) => ({ key: w.key, label: w.label }))}
              value={windowKey}
              onChange={setWindowKey}
            />
            <Segmented
              label="View"
              options={[{ key: "chart", label: "Chart" }, { key: "table", label: "Table" }]}
              value={view}
              onChange={setView}
            />
          </div>
        </div>

        <dl className="mt-4 grid grid-cols-2 divide-border rounded-lg border border-border sm:grid-cols-4 sm:divide-x">
          <Stat label="Average" value={stats ? `${stats.avg.toFixed(1)}%` : "—"} />
          <Stat label="Peak" value={stats ? `${stats.max.toFixed(1)}%` : "—"} />
          <Stat label={`Polls above ${CPU_THRESHOLD}%`} value={stats ? String(stats.breaches) : "—"} />
          <Stat label="Failed polls" value={stats ? String(stats.unreachable) : inWindow.length ? String(inWindow.length) : "—"} />
        </dl>

        <div className="mt-5">
          {metrics === null || now === null ? (
            <div className="grid h-60 place-items-center text-sm text-ink-3">Loading metrics…</div>
          ) : inWindow.length === 0 ? (
            <div className="grid h-60 place-items-center rounded-lg border border-dashed border-border px-6 text-center">
              <div>
                <p className="text-sm font-medium text-ink">No samples in the last {windowKey}</p>
                <p className="mt-1 text-xs text-ink-3">
                  Click “Poll now” to collect a reading, or generate demo data with{" "}
                  <code className="rounded bg-surface-2 px-1 font-mono">python manage.py simulate_scenario normal --device all --continuous</code>
                </p>
              </div>
            </div>
          ) : view === "chart" ? (
            <CpuChart metrics={chronological} domain={[end - span, end]} />
          ) : (
            <MetricsTable metrics={inWindow} />
          )}
        </div>
      </div>
    </Panel>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="px-4 py-3">
      <dt className="text-xs text-ink-3">{label}</dt>
      <dd className="tabular mt-0.5 text-lg font-semibold text-ink">{value}</dd>
    </div>
  );
}

function MetricsTable({ metrics }: { metrics: Metric[] }) {
  return (
    <div className="max-h-64 overflow-auto rounded-lg border border-border">
      <table className="w-full text-left text-sm">
        <thead className="sticky top-0 bg-surface-2 text-xs uppercase tracking-wide text-ink-3">
          <tr>
            <th className="px-3 py-2 font-medium">Timestamp</th>
            <th className="px-3 py-2 text-right font-medium">CPU</th>
            <th className="px-3 py-2 text-right font-medium">RAM</th>
            <th className="px-3 py-2 font-medium">Interface status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {metrics.map((m) => (
            <tr key={m.id}>
              <td className="tabular px-3 py-1.5 text-ink-2">{formatDateTime(m.timestamp)}</td>
              <td className="tabular px-3 py-1.5 text-right text-ink">
                {m.cpu_usage === null ? "—" : `${m.cpu_usage.toFixed(1)}%`}
              </td>
              <td className="tabular px-3 py-1.5 text-right text-ink">
                {m.memory_usage === null ? "—" : `${m.memory_usage.toFixed(1)}%`}
              </td>
              <td className="px-3 py-1.5 text-ink">
                {m.interface_status}
                {m.interfaces_total ? (
                  <span className="text-ink-3"> ({m.interfaces_up}/{m.interfaces_total} up)</span>
                ) : null}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
