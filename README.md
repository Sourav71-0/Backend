# FairShare backend

This turns your FairShare site from a "data stuck in one browser" demo into a real
shared app: one Node.js server holds the group data, and everyone's desktop just
talks to it. Sign in with the same **Group ID + password** from any machine and
you're in the same group, seeing the same members and expenses.

No `npm install` needed — the server only uses Node's built-in modules.

## 1. Run it

```bash
node server.js
```

You'll see:

```
FairShare backend running at http://localhost:3000
```

Open that URL in your browser — it's the same FairShare site as before, just now
talking to the server instead of localStorage.

## 2. Let other desktops join the same group

Anyone who can reach this server's address can create/join the same group by
using the same Group ID + password. Three ways to make it reachable:

**A. Same WiFi / office network (easiest for a hackathon demo)**
1. Find this machine's LAN IP:
   - Mac/Linux: `ifconfig | grep inet` (or `ip addr`)
   - Windows: `ipconfig` → look for "IPv4 Address"
   - Looks like `192.168.x.x` or `10.x.x.x`
2. Make sure `PORT 3000` isn't blocked by a firewall.
3. Other people on the same network open `http://<that-IP>:3000` in their browser.

**B. Different networks — tunnel it (e.g. with ngrok)**
```bash
ngrok http 3000
```
Share the `https://....ngrok-free.app` URL it gives you — that works from anywhere.

**C. Deploy it properly**
Push this folder to a small host (Render, Railway, Fly.io, a VPS, etc.), run
`node server.js` there, and everyone just uses that public URL. This is the way
to go once the hackathon demo is over and you want it always-on.

## 3. How it works

- `server.js` — the whole backend. Plain `http` server, no framework.
  - `POST /api/signup` — create a group (Group ID, password, member names)
  - `POST /api/signin` — join an existing group, returns a session token
  - `GET /api/group` — get the current members + expenses (requires the token)
  - `POST /api/group/expenses` — log an expense
  - `POST /api/group/members` — add a member
  - `DELETE /api/group/members/:name` — remove a member
- `db.json` — created automatically on first run. All groups live here
  (passwords are hashed with `scrypt`, never stored in plain text).
- `public/index.html` — your original site, updated to call the API above
  instead of `localStorage`. It also polls the server every 4 seconds while
  the dashboard is open, so if someone on another desktop logs an expense,
  you'll see it show up without refreshing.

## Notes / things to know for a hackathon judge Q&A

- Sessions (login tokens) live in memory, so everyone needs to sign in again
  if you restart the server — fine for a demo, swap for a real session store
  (Redis, a DB table) if this becomes a real product.
- `db.json` is a flat file, which is perfectly fine at hackathon scale but
  isn't safe for lots of concurrent writers — the natural next step is
  swapping `loadDB`/`saveDB` for a real database (SQLite/Postgres) without
  touching any of the route logic above them.
- Real-time sync here is simple polling (every 4s). If you want instant
  updates instead, the next step is swapping polling for WebSockets
  (Node's `ws` package) — the API structure already isolates that into
  `startPolling()`/`stopPolling()` on the frontend.
