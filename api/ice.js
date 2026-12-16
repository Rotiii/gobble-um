// ICE servers for online rooms. STUN lets players find each other; TURN relays the game when
// two networks cannot connect directly (mobile data, campus Wi-Fi, strict routers).
// TURN comes from either:
//  - a provider with a fixed login (ExpressTURN, Metered, ...): set TURN_URL, TURN_USERNAME and
//    TURN_PASSWORD. TURN_URL may be a bare "host:port" or a list of turn:/turns: URLs split by commas.
//  - Cloudflare Realtime TURN: set CF_TURN_KEY_ID and CF_TURN_API_TOKEN.
// With neither set, STUN only.
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const KEY = process.env.CF_TURN_KEY_ID;
const TOKEN = process.env.CF_TURN_API_TOKEN;
const TTL = 24 * 3600;

// "relay.example.com:3478" becomes UDP and TCP turn: URLs; full turn:/turns: URLs pass through
function staticTurn() {
  const raw = process.env.TURN_URL, user = process.env.TURN_USERNAME, pass = process.env.TURN_PASSWORD;
  if (!raw || !user || !pass) return null;
  const urls = raw.split(/[\s,]+/).filter(Boolean).flatMap((u) => {
    u = u.replace(/^(https?:)?\/\//, '');
    if (/^turns?:/.test(u)) return [u];
    if (!/:\d+$/.test(u)) u += ':3478';
    return [`turn:${u}?transport=udp`, `turn:${u}?transport=tcp`];
  });
  return urls.length ? [...STUN, { urls, username: user, credential: pass }] : null;
}
let cache = null; // { iceServers, until } reused while a warm instance lives

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
  const fixed = staticTurn();
  if (fixed) return res.status(200).json({ iceServers: fixed, turn: true });
  if (!KEY || !TOKEN) return res.status(200).json({ iceServers: STUN, turn: false });
  try {
    if (!cache || cache.until < Date.now()) {
      const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${KEY}/credentials/generate-ice-servers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: TTL }),
      });
      if (!r.ok) throw new Error(`cloudflare ${r.status}`);
      const d = await r.json();
      // browsers time out on port 53, so leave those URLs out
      const list = (Array.isArray(d.iceServers) ? d.iceServers : [d.iceServers])
        .filter(Boolean)
        .map((s) => ({ ...s, urls: [].concat(s.urls).filter((u) => !/:53(\?|$)/.test(u)) }))
        .filter((s) => s.urls.length);
      // hand out credentials with at least 12 hours left
      cache = { iceServers: list, until: Date.now() + (TTL / 2) * 1000 };
    }
    return res.status(200).json({ iceServers: cache.iceServers, turn: true });
  } catch (e) {
    console.error('ice', e.message);
    return res.status(200).json({ iceServers: STUN, turn: false });
  }
}
