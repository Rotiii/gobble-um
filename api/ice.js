// ICE servers for online rooms. STUN lets players find each other; TURN relays the game when
// two networks cannot connect directly (mobile data, campus Wi-Fi, strict routers).
// TURN credentials come from Cloudflare Realtime TURN (free up to 1,000 GB a month).
// Set CF_TURN_KEY_ID and CF_TURN_API_TOKEN in the Vercel project; without them, STUN only.
const STUN = [{ urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] }];
const KEY = process.env.CF_TURN_KEY_ID;
const TOKEN = process.env.CF_TURN_API_TOKEN;
const TTL = 24 * 3600;
let cache = null; // { iceServers, until } reused while a warm instance lives

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'GET') return res.status(405).json({ error: 'GET only' });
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
