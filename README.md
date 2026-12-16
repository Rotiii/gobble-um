# Gobble UM

A 3D hole game set at Tasik Varsiti and KPS, Universiti Malaya. Map data © OpenStreetMap contributors.

## Files

- `index.html`: the whole game
- `map.json`, `models/`: campus map and Blender models
- `api/scores.js`: all-time leaderboard (Upstash Redis)
- `api/ice.js`: connection servers for online rooms (Cloudflare TURN)

## Deploying on Vercel

No build step. Vercel serves the files as they are and runs `api/` as functions.

Environment variables:

| Name | What it is for |
| --- | --- |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | Leaderboard database (added by the Upstash integration) |
| `CF_TURN_KEY_ID`, `CF_TURN_API_TOKEN` | Cloudflare Realtime TURN key. Optional: without it, players on different networks may not be able to join each other |
