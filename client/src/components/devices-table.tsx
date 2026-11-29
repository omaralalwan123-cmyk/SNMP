"use client";

import type { KeyboardEvent } from "react";
import { CPU_THRESHOLD, MAX_DEVICES, type Device } from "@/lib/api";
import { deviceHealth, timeAgo } from "@/lib/status";
import { PlusIcon, ServerIcon } from "./icons";
import { StatusBadge } from "./status-badge";
import { btn, Meter, Panel } from "./ui";

export function DevicesTable({
  devices,
  selectedId,
  now,
  onSelect,
  onAdd,
}: {
  devices: Device[] | null;
  selectedId: number | null;
  now: number | null;
  onSelect: (id: number) => void;
  onAdd: () => void;
}) {
  const full = (devices?.length ?? 0) >= MAX_DEVICES;

  return (
    <Panel
      id="devices-heading"
      title="Devices"
      description={
        devices
          ? `${devices.length} of ${MAX_DEVICES} monitored · select a device to see its history`
          : "Loading devices…"
      }
      actions={
        devices && devices.length > 0 ? (
          <button
            type="button"
            className={btn.secondary}
            onClick={onAdd}
            disabled={full}
            title={full ? `Limit of ${MAX_DEVICES} devices reached` : undefined}
          >
            <PlusIcon size={15} />
            Add device
          </button>
        ) : undefined
      }
    >
      {devices === null ? (
        <div className="space-y-3 p-5">
          {[0, 1].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-surface-2" />
          ))}
        </div>
      ) : devices.length === 0 ? (
        <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
          <div className="grid h-12 w-12 place-items-center rounded-full bg-surface-2 text-ink-3">
            <ServerIcon size={22} />
          </div>
          <div>
            <p className="font-medium text-ink">No devices yet</p>
            <p className="mt-1 max-w-sm text-sm text-ink-3">
              Add a router, switch or server by IP address to start collecting CPU, memory and interface data over SNMP.
            </p>
          </div>
          <button type="button" className={btn.primary} onClick={onAdd}>
            <PlusIcon size={15} />
            Add your first device
          </button>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] text-left text-sm">
            <thead>
              <tr className="border-b border-border bg-surface-2/50 text-xs uppercase tracking-wide text-ink-3">
                <th scope="col" className="px-5 py-2.5 font-medium">Device</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                <th scope="col" className="px-4 py-2.5 font-medium">CPU</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Memory</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Interfaces</th>
                <th scope="col" className="px-4 py-2.5 font-medium">Last poll</th>
                <th scope="col" className="px-5 py-2.5 text-right font-medium">Alerts</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {devices.map((d, i) => {
                const m = d.latest_metric;
                const selected = d.id === selectedId;
                const onKeyDown = (e: KeyboardEvent<HTMLTableRowElement>) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    onSelect(d.id);
                  }
                };
                return (
                  <tr
                    key={d.id}
                    tabIndex={0}
                    aria-selected={selected}
                    onClick={() => onSelect(d.id)}
                    onKeyDown={onKeyDown}
                    className={`cursor-pointer transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                      selected ? "bg-accent-soft/50" : "hover:bg-surface-2/60"
                    }`}
                  >
                    <td className="relative px-5 py-3">
                      {selected && <span className="absolute inset-y-0 left-0 w-0.5 bg-accent" aria-hidden="true" />}
                      <div className="font-mono font-medium text-ink">{d.ip_address}</div>
                      <div className="text-xs text-ink-3">Device {i + 1}</div>
                    </td>
                    <td className="px-4 py-3"><StatusBadge health={deviceHealth(d)} size="sm" /></td>
                    <td className="px-4 py-3"><Meter value={m?.cpu_usage ?? null} threshold={CPU_THRESHOLD} /></td>
                    <td className="px-4 py-3"><Meter value={m?.memory_usage ?? null} /></td>
                    <td className="tabular px-4 py-3 text-ink-2">
                      {m?.interfaces_total
                        ? `${m.interfaces_up} / ${m.interfaces_total} up`
                        : m?.interface_status === "Unreachable"
                          ? "No response"
                          : m ? m.interface_status : "—"}
                    </td>
                    <td className="tabular px-4 py-3 text-ink-2">{m && now ? timeAgo(m.timestamp, now) : "Not polled"}</td>
                    <td className="tabular px-5 py-3 text-right font-medium text-ink">{d.alert_count}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
