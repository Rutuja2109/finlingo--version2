# Keeping the app fast on the free tier

## Why the app used to say "Waking things up..."

The backend runs on a free Render web service. Render spins a free service down after 15 minutes
without traffic, and the next request has to wait roughly a minute while it starts again. For a
learner opening the app that minute felt like the app was broken.

Two things fix it: the app no longer waits for the server before it shows anything, and the
server is kept awake during the hours people actually use it.

## 1. In the app (already done, in the code)

- **Opens from the last session.** The signed-in learner, their stats and their plan are kept on
  the device and shown at once, then refreshed in the background. A sleeping server no longer
  holds anyone on a "Loading..." screen. Only a real 401 signs anyone out.
- **Wakes the server on launch.** `warmUp()` in `frontend/src/lib/api.js` pings `/api/health` as
  the app starts, before React mounts, so the server is already waking while the learner looks at
  the first screen.
- **Quiet background refresh.** The "Waking things up..." banner no longer appears over a screen
  that already works; it is kept for requests the learner is actually waiting on.

## 2. Keep the server awake (free, pick one — both if you like)

Ping `https://finlingo-api.onrender.com/api/health/deep` every **10 minutes**, but only between
**05:00 and 00:59 India time**. The window matters: Render gives one workspace **750 free
instance hours a month**, and a service kept awake 24/7 uses about **744** in a 31-day month. Go
over and every free service in the workspace is suspended until the 1st. Pinging 20 hours a day
uses about 620 and leaves headroom.

Ping a real path such as `/api/health` or `/api/health/deep`. While a free service is asleep
Render answers `/robots.txt` itself, so pinging that never wakes anything.

### Option A — cron-job.org (recommended, no code)

1. Sign up free at <https://cron-job.org>, then **Create cronjob**.
2. URL: `https://finlingo-api.onrender.com/api/health/deep`
3. Schedule: **Every 10 minutes**, and under the hours list select **5 to 23 and 0** (that is
   05:00 to 00:59). Set the job's timezone to **Asia/Kolkata**.
4. Leave failure notifications on, so an email arrives if the API really is down.

### Option B — the GitHub Action in this repo

`.github/workflows/keep-awake.yml` does the same thing (its window is 05:30-00:30 India time)
and costs nothing on a public repo. Two conditions:

- Scheduled workflows only run from the **default branch**, so the file must be on `main`.
- GitHub disables scheduled workflows after **60 days with no commits** to the repo, and
  scheduled runs can be delayed under load.

For those two reasons, treat the Action as a backup to Option A rather than the only ping.

## 3. What is still worth knowing

- Render says it **may restart a free service at any time**, so an occasional cold start will
  still happen. That is why the app-side fix above matters more than the ping.
- Render support has called keep-alive pinging on the free tier an abuse of it. The honest fix is
  the **Starter instance at about $7 a month**, which never sleeps. Worth doing before the app is
  promoted in earnest.
- A cold start is now invisible to a returning learner, but a **brand-new** learner signing up
  during one still waits for the server. The launch ping shortens that; only a paid instance
  removes it.
