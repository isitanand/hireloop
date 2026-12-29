// PulseTrack SDK: anonymous page views and opted-in login analytics.
type EventName = "page_view" | "login_success";
type Event = { event_id: string; project_id: string; anonymous_id: string; user_id: string | null; event_name: EventName; properties: Record<string, string>; timestamp: string };
const queueKey = "hireloop_pulsetrack_queue";
const anonymousKey = "hireloop_pulsetrack_anonymous";
const identityKey = "hireloop_pulsetrack_identities";
function read<T>(key: string, fallback: T): T {
  try { return JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback; } catch { return fallback; }
}
function save(key: string, value: unknown) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* tracking is optional */ }
}
class Analytics {
  private projectId = "";
  private apiUrl = "";
  private anonymousId = "";
  private queue: Event[] = [];
  private timer: ReturnType<typeof setTimeout> | undefined;
  private flushing = false;
  private retries = 0;
  init(projectId: string, options: { apiUrl: string }) {
    if (this.projectId || !crypto.randomUUID) return;
    this.projectId = projectId;
    this.apiUrl = options.apiUrl;
    this.anonymousId = read(anonymousKey, "") || crypto.randomUUID();
    save(anonymousKey, this.anonymousId);
    this.queue = read<Event[]>(queueKey, []).filter(e => e.project_id === projectId);
    if (this.queue.length) this.schedule();
  }
  isEnabled() { return Boolean(this.projectId); }
  disable() {
    this.projectId = "";
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.queue = [];
    this.retries = 0;
    try { [queueKey, anonymousKey, identityKey].forEach(key => localStorage.removeItem(key)); } catch { /* optional analytics */ }
  }
  track(eventName: EventName, userId: string | null = null) {
    if (!this.projectId) return;
    if (this.queue.length >= 1000) this.queue.shift();
    this.queue.push({ event_id: crypto.randomUUID(), project_id: this.projectId,
      anonymous_id: this.anonymousId, user_id: userId, event_name: eventName,
      properties: eventName === "login_success" ? { method: "email_password" } : {},
      timestamp: new Date().toISOString() });
    save(queueKey, this.queue);
    this.schedule();
  }
  trackLogin(localAccountId: number) {
    if (!this.projectId) return;
    // Stable random UUID per account in this test browser. No raw account ID or credentials sent.
    const identities = read<Record<string, string>>(identityKey, {});
    const account = String(localAccountId);
    const opaqueId = identities[account] ?? crypto.randomUUID();
    identities[account] = opaqueId;
    save(identityKey, identities);
    this.track("login_success", opaqueId);
  }
  private schedule(delay = 3000) {
    if (!this.timer && !this.flushing) this.timer = setTimeout(() => { this.timer = undefined; void this.flush(); }, delay);
  }
  async flush() {
    if (this.flushing || !this.queue.length) return;
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    this.flushing = true;
    const batch = this.queue.slice(0, 100);
    let delay = 3000;
    try {
      const response = await fetch(this.apiUrl + "/track/batch", {
        method: "POST", headers: { "Content-Type": "application/json" }, credentials: "omit", referrerPolicy: "no-referrer",
        body: JSON.stringify({ events: batch }), keepalive: true,
      });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const sent = new Set(batch.map(e => e.event_id));
      this.queue = this.queue.filter(e => !sent.has(e.event_id));
      save(queueKey, this.queue);
      this.retries = 0;
    } catch {
      this.retries++;
      delay = Math.min(500 * 2 ** this.retries, 8000);
    } finally {
      this.flushing = false;
      if (this.projectId && this.queue.length && this.retries < 5) this.schedule(delay);
    }
  }
}
export const analytics = new Analytics();
