# Running Blind Build for free

Everything below costs nothing. Free-tier terms change, so check each provider's current page before you rely on it. (Checked 2026-12-25.)

## 1. Deploy on Render (free plan)

1. Push the repo to GitHub. On Render: **New → Blueprint**, pick the repo. `render.yaml` already uses the free plan.
2. When asked for the `sync: false` values:
   - `PUBLIC_URL`: `https://<your-service>.onrender.com` (you can fill it in after the first deploy and redeploy)
   - `ANTHROPIC_API_KEY`: leave empty. Debriefs use the free built-in template.
   - `TURN_URL` / `TURN_USERNAME` / `TURN_CREDENTIAL`: optional, see section 4.
3. Render generates `TEACHER_SECRET_SALT` and `ADMIN_TOKEN` for you (Dashboard → your service → **Environment** to read `ADMIN_TOKEN`).
4. Wait for `https://<your-service>.onrender.com/api/health` to return `{"ok":true,...}`.

**Free-plan limits you will notice**

- The service **sleeps after 15 minutes** with no traffic. The next visit takes about a minute to wake it.
- **Saved data resets** on every restart, redeploy or sleep (no disk on the free plan). Live games are not affected, and the demo class is re-seeded on boot, so the teacher dashboard always has data. Real playtest rounds and surveys are lost unless you download them first (section 3).

## 2. Keep it awake for judging (UptimeRobot)

A free uptime monitor that pings the site every 5 minutes stops it from sleeping.

1. Create a free account at uptimerobot.com.
2. **Add New Monitor** → type **HTTP(s)** → URL `https://<your-service>.onrender.com/api/health` → interval **5 minutes**.

Render gives each workspace 750 free instance hours a month, and one service awake all month uses about 744, so this only works for **one** always-on free service. If you skip this, open the site a few minutes before any demo.

Because the server then rarely restarts, saved data also lasts longer (but still resets on every redeploy).

## 3. Download playtest results before they are wiped

```bash
TOKEN=<ADMIN_TOKEN from the Render dashboard>
URL=https://<your-service>.onrender.com

# Human-readable report (same as `npm run -w server playtest:report`)
curl -H "Authorization: Bearer $TOKEN" "$URL/api/admin/playtest-report?format=text" -o playtest.txt
# Full numbers as JSON, only rounds since a date
curl -H "Authorization: Bearer $TOKEN" "$URL/api/admin/playtest-report?since=2026-12-26" -o playtest.json
```

The endpoint is off (404) when `ADMIN_TOKEN` is unset, and returns 401 for a wrong token. Seeded demo classes are excluded. **Run it before every redeploy.** Paste the numbers into `docs/PLAYTESTS.md` and the Devpost write-up.

## 4. Voice on strict networks (free TURN relay, optional)

The in-game voice call is peer-to-peer. Most home Wi-Fi works with the default STUN server. Some school, office and mobile networks block direct connections, and players then see "Voice failed". A TURN relay fixes that. Free options:

- **Metered Open Relay**: free account; about 20 GB of relay traffic a month on the free allowance (plenty for a hackathon, since voice only uses TURN when a direct link fails). Copy the TURN URL, username and credential from their dashboard.
- **Cloudflare Realtime TURN**: larger free allowance, but you need a Cloudflare account and its TURN credentials are short-lived, so it needs a small token-minting step not built here.

Set on Render (Environment):

```
TURN_URL=turn:<host>:80,turn:<host>:443?transport=tcp
TURN_USERNAME=<username>
TURN_CREDENTIAL=<credential>
```

The app serves them from `/api/rtc-config`. If voice still fails, players can use a phone call and keep playing. Typing always works.

## 5. Free AI debriefs (local only)

See the README section "Free local AI debriefs (Ollama)". It runs on your own computer, which is good for LAN playtests and recording the demo video. A free host is too small to run a model, so the deployed site uses the template.
