// All-time leaderboard: best single round per nickname, stored in Upstash Redis.
const URL_ = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const MODES = ['solo', 'online'];
const MAX_SCORE = 50000; // far above any real 2-minute round; drops obviously fake posts

async function redis(commands) {
  const r = await fetch(`${URL_}/pipeline`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(commands),
  });
  if (!r.ok) throw new Error(`redis ${r.status}`);
  const out = await r.json();
  const bad = out.find((x) => x.error);
  if (bad) throw new Error(bad.error);
  return out.map((x) => x.result);
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (!URL_ || !TOKEN) return res.status(503).json({ error: 'database not connected' });
  try {
    if (req.method === 'GET') {
      const mode = req.query.mode;
      if (!MODES.includes(mode)) return res.status(400).json({ error: 'bad mode' });
      const [flat] = await redis([['ZREVRANGE', `lb:${mode}`, 0, 19, 'WITHSCORES']]);
      const top = [];
      for (let i = 0; i < flat.length; i += 2) top.push({ name: flat[i], score: Number(flat[i + 1]) });
      return res.status(200).json({ top });
    }
    if (req.method === 'POST') {
      const { mode, name, score } = req.body || {};
      const clean = String(name ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, 12);
      const pts = Math.floor(Number(score));
      if (!MODES.includes(mode)) return res.status(400).json({ error: 'bad mode' });
      if (!clean || clean.toLowerCase() === 'you') return res.status(400).json({ error: 'bad name' });
      if (!Number.isFinite(pts) || pts < 1 || pts > MAX_SCORE) return res.status(400).json({ error: 'bad score' });
      // GT: keep only each name's best round
      await redis([['ZADD', `lb:${mode}`, 'GT', pts, clean]]);
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'method not allowed' });
  } catch (e) {
    console.error('scores', e.message);
    return res.status(500).json({ error: 'leaderboard unavailable' });
  }
}
