import { createServer } from "node:http";
import { attachSignalRelay } from "./signal-relay.mjs";
import { getTurnUsage } from "./turn-usage.mjs";

const PORT = Number(process.env.PORT || 10000);
const API_KEY = process.env.GEMINI_API_KEY;
const ALLOWED_ORIGIN = process.env.ALLOWED_ORIGIN || "https://mirotalksls.onrender.com";
const MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
const TURN_KEY_ID = process.env.TURN_KEY_ID;
const TURN_KEY_API_TOKEN = process.env.TURN_KEY_API_TOKEN;
const CLOUDFLARE_ACCOUNT_ID = process.env.CLOUDFLARE_ACCOUNT_ID;
const CLOUDFLARE_ANALYTICS_API_TOKEN = process.env.CLOUDFLARE_ANALYTICS_API_TOKEN;
const turnBuckets = new Map();
const buckets = new Map();

function send(res, status, body, origin = ALLOWED_ORIGIN) {
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": origin,
    "Vary": "Origin",
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(body));
}

function allowed(ip) {
  const now = Date.now();
  const bucket = buckets.get(ip) || { start: now, count: 0 };
  if (now - bucket.start > 60_000) {
    bucket.start = now;
    bucket.count = 0;
  }
  bucket.count += 1;
  buckets.set(ip, bucket);
  return bucket.count <= 12;
}

const server = createServer(async (req, res) => {
  const origin = req.headers.origin || "";
  if (req.method === "OPTIONS") {
    if (origin !== ALLOWED_ORIGIN) return send(res, 403, { error: "Origin not allowed." });
    res.writeHead(204, {
      "Access-Control-Allow-Origin": origin,
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "600",
      "Vary": "Origin",
    });
    return res.end();
  }
  if (req.url === "/healthz" && req.method === "GET") return send(res, 200, { ok: true });
  if (req.url === "/api/turn-usage" && req.method === "GET") {
    if (origin !== ALLOWED_ORIGIN) return send(res, 403, { error: "Origin not allowed." });
    try {
      const usage = await getTurnUsage({
        accountId: CLOUDFLARE_ACCOUNT_ID,
        apiToken: CLOUDFLARE_ANALYTICS_API_TOKEN,
      });
      return send(res, 200, usage);
    } catch (error) {
      console.error("Cloudflare TURN usage check failed:", error instanceof Error ? error.message : "unknown error");
      return send(res, 503, { error: "TURN usage cannot be verified right now." });
    }
  }
  if (req.url === "/api/turn-credentials" && req.method === "GET") {
    if (origin !== ALLOWED_ORIGIN) return send(res, 403, { error: "Origin not allowed." });
    if (!TURN_KEY_ID || !TURN_KEY_API_TOKEN) return send(res, 503, { error: "TURN is not configured on the server yet." });
    const forwarded = req.headers["x-forwarded-for"];
    const ip = (typeof forwarded === "string" ? forwarded.split(",")[0].trim() : req.socket.remoteAddress) || "unknown";
    const now = Date.now();
    const bucket = turnBuckets.get(ip) || { start: now, count: 0 };
    if (now - bucket.start > 60_000) { bucket.start = now; bucket.count = 0; }
    bucket.count += 1;
    turnBuckets.set(ip, bucket);
    if (bucket.count > 6) return send(res, 429, { error: "Too many TURN credential requests. Please wait a minute." });
    let usage;
    try {
      usage = await getTurnUsage({
        accountId: CLOUDFLARE_ACCOUNT_ID,
        apiToken: CLOUDFLARE_ANALYTICS_API_TOKEN,
      });
    } catch (error) {
      console.error("TURN credential issuance blocked because usage could not be verified:", error instanceof Error ? error.message : "unknown error");
      return send(res, 503, { error: "TURN is temporarily paused because monthly usage cannot be verified." });
    }
    if (usage.blocked) {
      return send(res, 429, { error: "The monthly 800 GB TURN safety limit has been reached. TURN credentials are paused until next month.", usage });
    }
    try {
      const response = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${encodeURIComponent(TURN_KEY_ID)}/credentials/generate-ice-servers`, {
        method: "POST",
        headers: { Authorization: `Bearer ${TURN_KEY_API_TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify({ ttl: 1800 }),
        signal: AbortSignal.timeout(10_000),
      });
      const data = await response.json();
      if (!response.ok || !Array.isArray(data?.iceServers)) {
        console.error("Cloudflare TURN credential request failed:", response.status);
        return send(res, 502, { error: "Could not generate TURN credentials." });
      }
      return send(res, 200, { iceServers: data.iceServers });
    } catch {
      return send(res, 502, { error: "Could not reach the TURN service." });
    }
  }
  if (req.url !== "/api/gemini" || req.method !== "POST") return send(res, 404, { error: "Not found." });
  if (origin !== ALLOWED_ORIGIN) return send(res, 403, { error: "Origin not allowed." });
  if (!API_KEY) return send(res, 503, { error: "Gemini is not configured on the server yet." });

  const ip = req.socket.remoteAddress || "unknown";
  if (!allowed(ip)) return send(res, 429, { error: "Too many requests. Please wait a minute." });

  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 24_000) return send(res, 413, { error: "Request is too large." });
  }
  let input;
  try { input = JSON.parse(raw); } catch { return send(res, 400, { error: "Invalid JSON." }); }
  if (!Array.isArray(input.messages) || input.messages.length < 1 || input.messages.length > 12) {
    return send(res, 400, { error: "Please send between 1 and 12 messages." });
  }

  const contents = [];
  for (const item of input.messages) {
    if (!item || !["user", "model"].includes(item.role) || typeof item.text !== "string" || !item.text.trim() || item.text.length > 3000) {
      return send(res, 400, { error: "A message is invalid or too long." });
    }
    contents.push({ role: item.role, parts: [{ text: item.text.trim() }] });
  }

  try {
    const conversation = [
      "System: You are the private MiroTalk SLS meeting assistant. Help the current user with clear, concise answers. Do not claim to hear or see the meeting unless the user provides that information.",
      ...contents.map((item) => `${item.role === "model" ? "Assistant" : "User"}: ${item.parts[0].text}`),
      "Assistant:",
    ].join("\n\n");

    const response = await fetch(
      "https://generativelanguage.googleapis.com/v1beta/interactions",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": API_KEY,
        },
        body: JSON.stringify({
          model: MODEL,
          input: conversation,
          generation_config: { max_output_tokens: 1200, temperature: 0.6 },
        }),
        signal: AbortSignal.timeout(30_000),
      },
    );
    const data = await response.json();
    if (!response.ok) {
      const message = data?.error?.message || "Gemini request failed.";
      return send(res, response.status === 429 ? 429 : 502, { error: message });
    }
    const answer = (
      data?.output_text ||
      data?.outputs?.flatMap((output) => output.type === "model_output" ? (output.content || []) : [output]).filter((part) => part.type === "text").map((part) => part.text || "").join("") ||
      data?.steps?.flatMap((step) => step.content || []).filter((part) => part.type === "text").map((part) => part.text || "").join("")
    )?.trim();
    if (!answer) return send(res, 502, { error: "Gemini returned an empty response." });
    return send(res, 200, { answer });
  } catch {
    return send(res, 502, { error: "Could not reach Gemini. Please try again." });
  }
});

attachSignalRelay(server, { allowedOrigin: ALLOWED_ORIGIN });

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Gemini API listening on ${PORT}`);
});
