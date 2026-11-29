"use client";

import { useEffect, useRef, useState } from "react";
import { api, type Device } from "@/lib/api";
import { PlusIcon, XIcon } from "./icons";
import { btn, inputClass } from "./ui";

export function AddDeviceDialog({
  open,
  onClose,
  onAdded,
}: {
  open: boolean;
  onClose: () => void;
  onAdded: (device: Device) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [ip, setIp] = useState("");
  const [community, setCommunity] = useState("public");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);

  function close() {
    setIp("");
    setCommunity("public");
    setError(null);
    onClose();
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!ip.trim()) return;
    setPending(true);
    setError(null);
    try {
      const device = await api.addDevice(ip.trim(), community);
      onAdded(device);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add device");
    } finally {
      setPending(false);
    }
  }

  return (
    <dialog
      ref={ref}
      onClose={close}
      onClick={(e) => e.target === ref.current && close()}
      aria-labelledby="add-device-title"
      className="m-auto w-[min(440px,calc(100vw-2rem))] rounded-xl border border-border bg-surface p-0 text-ink shadow-2xl backdrop:bg-slate-950/40 backdrop:backdrop-blur-[2px]"
    >
      <form onSubmit={submit}>
        <div className="flex items-start justify-between gap-4 border-b border-border px-5 py-4">
          <div>
            <h2 id="add-device-title" className="text-base font-semibold text-ink">Add device</h2>
            <p className="mt-0.5 text-[13px] text-ink-3">The device will be polled over SNMP v2c on UDP port 161.</p>
          </div>
          <button type="button" onClick={close} aria-label="Close" className="-mr-1 rounded-md p-1 text-ink-3 hover:bg-surface-2 hover:text-ink">
            <XIcon size={18} />
          </button>
        </div>

        <div className="space-y-4 px-5 py-5">
          <div>
            <label htmlFor="new-ip" className="text-sm font-medium text-ink">IP address</label>
            <input
              id="new-ip"
              value={ip}
              onChange={(e) => setIp(e.target.value)}
              placeholder="192.168.1.1"
              inputMode="decimal"
              autoComplete="off"
              autoFocus
              aria-invalid={!!error}
              aria-describedby={error ? "new-ip-error" : "new-ip-help"}
              className={inputClass}
            />
            <p id="new-ip-help" className="mt-1.5 text-xs text-ink-3">IPv4 address of the router, switch or server.</p>
          </div>
          <div>
            <label htmlFor="new-community" className="text-sm font-medium text-ink">Community string</label>
            <input
              id="new-community"
              type="password"
              value={community}
              onChange={(e) => setCommunity(e.target.value)}
              placeholder="public"
              autoComplete="new-password"
              aria-describedby="new-community-help"
              className={inputClass}
            />
            <p id="new-community-help" className="mt-1.5 text-xs text-ink-3">Must match the device’s read-only community. Default is “public”.</p>
          </div>
          {error && (
            <p id="new-ip-error" role="alert" className="rounded-lg border px-3 py-2 text-sm text-ink" style={{ borderColor: "color-mix(in srgb, var(--critical) 35%, transparent)", background: "color-mix(in srgb, var(--critical) 8%, transparent)" }}>
              {error}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-border bg-surface-2/50 px-5 py-3.5">
          <button type="button" onClick={close} className={btn.secondary}>Cancel</button>
          <button type="submit" disabled={pending || !ip.trim() || !community.trim()} className={btn.primary}>
            <PlusIcon size={15} />
            {pending ? "Adding…" : "Add device"}
          </button>
        </div>
      </form>
    </dialog>
  );
}
