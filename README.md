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
| `TURN_URL`, `TURN_USERNAME`, `TURN_PASSWORD` | TURN server with a fixed login (ExpressTURN, Metered, ...). `TURN_URL` can be `host:port` |
| `CF_TURN_KEY_ID`, `CF_TURN_API_TOKEN` | Or a Cloudflare Realtime TURN key |

TURN is optional, but without it players on different networks, or on iPhones, may not be able to join each other.
