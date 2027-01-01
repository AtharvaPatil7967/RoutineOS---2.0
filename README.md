# RoutineOS 2.0

RoutineOS is a personal workspace for planning your day, logging what you actually did, and reviewing your progress over time. It brings study sessions, habits, sleep, exercise, and goals into one place.

**[Open the RoutineOS staging preview](https://routineos-staging.vercel.app)** · Requires authorized Vercel access before you can reach the RoutineOS sign-in screen. The public release is pending a review of production Supabase permissions. Use sample data when trying the preview.

## What you can do

| Area | What it helps you do |
| --- | --- |
| Dashboard and Calendar | See today's plan, habits, goals, and recent activity. Open a date to review or edit its entries. |
| Planner and Daily Log | Plan study blocks, reuse named templates, and record study, sleep, and exercise. Preview and edit a written entry before saving. |
| Habits and Focus | Schedule recurring habits, mark them done or missed, and time study sessions with optional notes. |
| Goals and Analytics | Set targets and compare progress in weekly or monthly reviews. Check how many observations back up a chart or comparison. |
| Coach and review tools | Ask questions about your recorded activity. The release candidate also includes journaling, personal experiments, and hypothetical schedules in Simulation Studio. |

## How to use RoutineOS

1. **Open the preview and sign in.** Open the staging link above. If you reach Vercel sign-in, use an account with access to the preview. Once the RoutineOS page loads, sign in with your RoutineOS account or choose Register if registration is available. The local demo is available using the setup below.
2. **Set a goal and make a plan.** Open **Goals** and set a target, such as a monthly study total. Go to **Planner**, select your date, add a study block, and save it. Save a schedule as a named template if you expect to reuse it.
3. **Track your day.** In **Habits**, choose the days when a habit is due and record whether you completed it. In **Focus**, start a timer for a study block and add an optional note. At the end, review the session before adding its time to your daily study total.
4. **Log what happened.** Open **Daily Log** and select the date. Enter your actual study, sleep, or exercise. In the study duration field, `1.30` means 1 hour and 30 minutes. If you use text entry, try “I studied for 90 minutes,” then check the date and duration in the editable preview before saving. Leave unavailable measurements blank and enter zero when you specifically recorded none. Use **Calendar** to revisit an older entry.
5. **Review a week or month.** Open **Analytics** or the weekly or monthly review. Look at the recorded days and totals, then compare them with your goals. Use **Settings** to review privacy controls and export your records.
6. **Ask the coach a follow-up.** Open **Assistant** and try “How much did I study last week?” followed by “What about the week before?” Review the reported date range and use source links when available. Optional language-model features depend on server configuration. Proposed edits require confirmation.

## Run the local demo

The Windows setup was verified with Node.js 22.19.0, npm 10.9.3, and Python 3.11.0. Start from the root of a clean checkout or extracted release archive with no hosted database or AI credentials in your environment.

```powershell
python -m venv scratch/venv
$env:ROUTINEOS_PYTHON=(Resolve-Path scratch/venv/Scripts/python.exe).Path
& $env:ROUTINEOS_PYTHON -m pip install -r intelligence-service/requirements.txt
& $env:ROUTINEOS_PYTHON -m pip check
$env:NEXT_TELEMETRY_DISABLED='1'
npm.cmd ci --ignore-scripts --no-audit --no-fund
node node_modules/prisma/build/index.js generate
node scripts/check-release.mjs
node scripts/dev-isolated.mjs --intelligence --check
node scripts/dev-isolated.mjs --intelligence
```

Open the [local sign-in page](http://127.0.0.1:3000/login) and select **One-Click Demo Login**. The launcher creates an isolated local database and generates its own credentials. Keep `scratch/local-intelligence` private. Press Ctrl+C in the terminal to stop the app. On Linux, use the virtual environment's `bin/python` and `npm` in place of `npm.cmd`. Use `PORT` and `ROUTINEOS_COMPUTE_PORT` if you need to change the default ports of 3000 and 41840.

## Technical details

The app uses Next.js and React, with Prisma and PostgreSQL for private account records. Advanced analysis can run through a FastAPI worker on the local machine. See the [architecture](docs/routineos-3.0/FINAL_SYSTEM_ARCHITECTURE.md), [verification guide](docs/routineos-3.0/CI_CD_GUIDE.md), and [release report](docs/routineos-3.0/ROUTINEOS_3_0_FINAL_REPORT.md).

Local acceptance used sample data. See the [production security release gate](docs/routineos-3.0/PRODUCTION_SECURITY_RELEASE_GATE.md) for hosted release requirements.
