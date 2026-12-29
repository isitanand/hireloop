// Fixed-purpose analytics relay. Never forwards browser credentials or headers.
const endpoint = "https://pulse-track-tau.vercel.app/api/v1/track/batch";
const projectId = "b442a6c3-d1a3-4162-8b03-4202448d5560"; // Public ingestion ID, not an account token.
const origin = "https://hireloop-bay.vercel.app";
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function clean(event) {
  if (!event || event.project_id !== projectId || !uuid.test(event.event_id ?? "") ||
      !uuid.test(event.anonymous_id ?? "") ||
      !["page_view", "login_success"].includes(event.event_name) ||
      (event.event_name === "login_success" && !uuid.test(event.user_id ?? "")) ||
      !Number.isFinite(Date.parse(event.timestamp))) return null;
  return {
    project_id: projectId, event_id: event.event_id, anonymous_id: event.anonymous_id,
    user_id: event.event_name === "login_success" ? event.user_id : null,
    event_name: event.event_name, timestamp: new Date(event.timestamp).toISOString(),
    properties: event.event_name === "login_success" ? { method: "email_password" } : {},
  };
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  if (req.headers.origin !== origin) return res.status(403).json({ error: "Origin not allowed" });
  let body, events;
  try {
    body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
    if (!Array.isArray(body?.events) || body.events.length < 1 || body.events.length > 100 ||
        JSON.stringify(body).length > 65536) return res.status(400).json({ error: "Invalid batch" });
    events = body.events.map(clean);
    if (events.some(event => !event)) return res.status(400).json({ error: "Invalid event" });
  } catch {
    return res.status(400).json({ error: "Invalid JSON" });
  }
  try {
    const response = await fetch(endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ events }), signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return res.status(502).json({ error: "Analytics unavailable" });
    return res.status(200).json({ accepted: events.length });
  } catch {
    return res.status(502).json({ error: "Analytics unavailable" });
  }
}
