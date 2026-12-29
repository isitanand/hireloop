import { useState } from "react";
import { analytics } from "./analytics";

const key = "hireloop_analytics_consent";
const enabledHost = location.origin === "https://hireloop-bay.vercel.app";
function choice() {
  try { return localStorage.getItem(key); } catch { return null; }
}
function start() {
  analytics.init("b442a6c3-d1a3-4162-8b03-4202448d5560", { apiUrl: "/pulsetrack-api/v1" });
  analytics.track("page_view");
}
export function startProductionAnalytics() {
  if (enabledHost && choice() === "yes") start();
}
export function AnalyticsConsent() {
  const [value, setValue] = useState(choice);
  const [open, setOpen] = useState(!value);
  if (!enabledHost) return null;
  function choose(next: string) {
    try { localStorage.setItem(key, next); } catch { /* optional analytics */ }
    if (next === "yes" && value !== "yes") start();
    if (next === "no") analytics.disable();
    setValue(next);
    setOpen(false);
  }
  return open ? (
    <aside aria-label="Optional analytics" className="fixed bottom-4 right-4 z-50 max-w-xs rounded-xl border border-line bg-surface p-4 shadow-lg text-sm">
      <p>Allow optional PulseTrack analytics? HireLoop records page views and successful login counts using random identifiers, not your email or password.</p>
      <div className="mt-3 flex gap-3">
        <button className="rounded-md border border-line px-3 py-2" onClick={() => choose("yes")}>Allow</button>
        <button className="rounded-md border border-line px-3 py-2" onClick={() => choose("no")}>Decline</button>
      </div>
    </aside>
  ) : <button className="fixed bottom-2 right-2 z-40 text-xs text-muted bg-surface border border-line rounded px-2 py-1" onClick={() => setOpen(true)}>Analytics preferences</button>;
}
