# Kanemori Flow — Technical Documentation
> Last updated: May 2026  
> Purpose: Full technical reference for developers and AI maintaining this project

---

## 1. Project Overview

**Kanemori Flow** is a personal habit tracker web application. Users can track daily habits across three time sessions (Pagi, Siang/Sore, Malam) with a GitHub-style heatmap visualization showing monthly progress. The app syncs across all devices via Supabase cloud database.

**Live URL:** `https://kanemori-flow.vercel.app`  
**Repository:** `https://github.com/[username]/kanemori-flow` (private)

---

## 2. Tech Stack

| Layer | Technology | Purpose |
|---|---|---|
| Frontend | HTML + CSS + Vanilla JavaScript | UI & logic, no frameworks |
| Database | Supabase (PostgreSQL) | Cloud data storage |
| Auth | Supabase Auth | Login via Google OAuth & Email/Password |
| Hosting | Vercel | Static site deployment, auto-deploy from GitHub |

**Why no frameworks?** The project was intentionally built with plain HTML/CSS/JS to keep it simple, easy to maintain, and deployable anywhere without a build step.

---

## 3. File Structure

```
kanemori-flow/
├── index.html       → Login page (entry point)
├── app.html         → Main app shell (all pages live here)
├── style.css        → All styles, dark mode, responsive
├── supabase.js      → Supabase client initialization
├── auth.js          → Login, logout, session handling, default habit seeding
├── habits.js        → CRUD operations for habits
├── logs.js          → Daily log toggling and log map builder
├── dashboard.js     → Habit grid render + GitHub-style heatmap
├── stats.js         → Statistics calculations + CSV export
└── README.md        → Setup guide
```

---

## 4. Architecture & Data Flow

```
User opens app
     ↓
index.html (login page)
     ↓ after login
Supabase Auth → returns session + user.id
     ↓
app.html loads → reads user.id
     ↓
habits.js → fetches habits WHERE user_id = current user
     ↓
logs.js → fetches habit_logs WHERE user_id = current user
     ↓
dashboard.js → renders grid + heatmap using habits + logs data
     ↓
User clicks a cell → logs.js toggles log → updates UI
```

**Important:** Every database query filters by `user_id`. Row Level Security (RLS) on Supabase is also enabled as a second layer — so even if someone manipulates the frontend, they cannot access another user's data.

---

## 5. Supabase Database Schema

### Table: `habits`
Stores the list of habits per user.

```sql
CREATE TABLE habits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  session TEXT CHECK (session IN ('pagi', 'siang', 'malam')),
  target INTEGER DEFAULT 1,
  created_at TIMESTAMP DEFAULT now()
);
```

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key, auto-generated |
| user_id | UUID | References Supabase auth.users — ties habit to a user |
| name | TEXT | Habit name e.g. "Minum air" |
| session | TEXT | Must be one of: `pagi`, `siang`, `malam` |
| target | INTEGER | Daily target count, default 1 (done/not done) |
| created_at | TIMESTAMP | Auto-set on insert |

### Table: `habit_logs`
Stores daily completion records.

```sql
CREATE TABLE habit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  habit_id UUID REFERENCES habits(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  count INTEGER DEFAULT 0,
  UNIQUE(habit_id, log_date)
);
```

| Column | Type | Description |
|---|---|---|
| id | UUID | Primary key, auto-generated |
| habit_id | UUID | References habits.id |
| user_id | UUID | Redundant with habit.user_id but needed for RLS policy |
| log_date | DATE | Format: YYYY-MM-DD e.g. "2026-05-12" |
| count | INTEGER | How many times completed that day (0 = not done) |

**UNIQUE constraint** on `(habit_id, log_date)` — prevents duplicate log entries for the same habit on the same day. Uses UPSERT pattern when toggling.

### Row Level Security (RLS) Policies

```sql
ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE habit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users own habits" ON habits 
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own logs" ON habit_logs 
  FOR ALL USING (auth.uid() = user_id);
```

This means **every query is automatically scoped to the logged-in user** at the database level. Even if a bug in the frontend sends the wrong user_id, Supabase will reject it.

---

## 6. Authentication Flow

### Email/Password Login
```
User fills email + password on index.html
     ↓
auth.js calls supabase.auth.signInWithPassword()
     ↓
Supabase returns session object with access_token
     ↓
auth.js checks if user has habits → if none, seeds default habits
     ↓
window.location redirects to app.html
```

### Google OAuth Login
```
User clicks "Login with Google" on index.html
     ↓
auth.js calls supabase.auth.signInWithOAuth({ provider: 'google' })
     ↓
redirectTo: window.location.origin + '/app.html'
     ↓
User is sent to Google consent screen
     ↓
Google redirects back to Supabase callback URL
     ↓
Supabase processes OAuth → redirects to app.html with session
     ↓
app.html reads session → loads user data
```

### Session Persistence
Supabase stores the session in `localStorage` automatically. When the user reopens the app, `supabase.auth.getSession()` checks if a valid session exists — if yes, skips login page directly to app.html.

### Default Habit Seeding
When a brand new user logs in for the first time (no habits found), `auth.js` automatically inserts these default habits:

| Session | Default Habits |
|---|---|
| Pagi | Olahraga, Minum air, Ibadah/Sholat |
| Siang/Sore | Belajar/Kuliah, Minum air |
| Malam | Baca buku, Ibadah/Sholat, Belajar/Kuliah |

---

## 7. Frontend Pages (inside app.html)

All pages are rendered inside `app.html` — it is a **Single Page Application (SPA)** pattern using `display: none/block` toggling, not actual routing.

### Sidebar Navigation
```
[Kanemori Flow logo]
─────────────────
📊 Dashboard      ← default page on load
📋 Habits
📈 Statistics
⚙️  Settings
─────────────────
[Logout button]
```

Clicking a sidebar item:
1. Hides all page sections
2. Shows the target section
3. Calls the relevant render function

### Dashboard Page
Rendered by `dashboard.js`. Contains:
- Month/year header with `<` `>` navigation buttons
- Habit grid (rows = habits, columns = days)
- GitHub-style heatmap below the grid

**Habit Grid structure:**
```
           | 1 | 2 | 3 | ... | 31 |
─ PAGI ────────────────────────────
Olahraga   | ✓ |   | ✓ | ... |    |
Minum air  | ✓ | ✓ | ✓ | ... | ✓  |
─ SIANG ───────────────────────────
Belajar    |   | ✓ |   | ... |    |
─ MALAM ───────────────────────────
Baca buku  | ✓ |   |   | ... | ✓  |
```

**Cell click behavior:**
- If habit target = 1 → toggle between 0 and 1 (done/not done)
- If habit target > 1 → cycle: 0 → 1 → 2 → ... → target → back to 0
- After toggle → calls `logs.js` to upsert record in Supabase
- Cell color updates immediately (optimistic UI)

### Heatmap
Each day of the month = one colored square. Color intensity based on total habits completed that day:

| Habits completed | Color | Hex |
|---|---|---|
| 0 | Empty dark | `#161b22` |
| 1–2 | Light blue | `#0e4a6e` |
| 3–4 | Medium blue | `#0969a2` |
| 5–6 | Strong blue | `#1d9fd8` |
| 7+ | Bright blue | `#58c8f5` |

### Habits Management Page
Rendered by `habits.js`. Contains:
- List of all habits grouped by session (Pagi / Siang/Sore / Malam)
- Add habit form per session
- Each habit row: name, session badge, target, edit button, delete button
- Inline edit (no modal/popup)

### Statistics Page
Rendered by `stats.js`. Contains 4 stat blocks:
1. **Streak** — consecutive days with at least 1 habit completed (counts backwards from today)
2. **% per habit** — `(days completed / total days this month so far) × 100`
3. **Perfect days** — days where ALL habits were completed
4. **Weekly bar chart** — pure CSS bars, no external library, grouped by week

Also contains **Export CSV** button.

---

## 8. Key Functions Reference

### `supabase.js`
```js
// Initializes Supabase client — imported by all other JS files
const supabase = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY)
```
**If credentials are wrong** → all API calls fail with `"No API key found"` error.

### `auth.js`
| Function | Description |
|---|---|
| `signIn(email, password)` | Email/password login |
| `signInWithGoogle()` | Google OAuth login |
| `signOut()` | Logout + redirect to index.html |
| `getUser()` | Returns current user object |
| `seedDefaultHabits(userId)` | Inserts default habits for new users |
| `checkSession()` | On page load, checks if session exists |

### `habits.js`
| Function | Description |
|---|---|
| `fetchHabits(userId)` | Gets all habits for current user |
| `addHabit(userId, name, session, target)` | Inserts new habit |
| `updateHabit(habitId, name, target)` | Updates habit name/target |
| `deleteHabit(habitId)` | Deletes habit + cascades to habit_logs |

### `logs.js`
| Function | Description |
|---|---|
| `fetchLogs(userId, year, month)` | Gets all logs for a given month |
| `toggleLog(habitId, userId, date, currentCount, target)` | Upserts a log entry |
| `buildLogMap(logs)` | Converts logs array to a map: `{ "habitId_date": count }` for fast lookup |

### `dashboard.js`
| Function | Description |
|---|---|
| `renderDashboard(habits, logs, year, month)` | Main render function |
| `renderGrid(habits, logMap, year, month)` | Builds the habit grid HTML |
| `renderHeatmap(habits, logs, year, month)` | Builds the heatmap HTML |
| `navigateMonth(direction)` | Moves forward/backward one month |

### `stats.js`
| Function | Description |
|---|---|
| `calculateStreak(logs, habits)` | Counts consecutive days |
| `calculateSuccessRate(logs, habits, month)` | Returns % per habit |
| `calculatePerfectDays(logs, habits, month)` | Counts perfect days |
| `renderWeeklyChart(logs, month)` | Builds CSS bar chart |
| `exportCSV(habits, logs, month, year)` | Generates and downloads CSV file |

---

## 9. External Services & Configuration

### Supabase
- **Dashboard:** `https://supabase.com/dashboard`
- **Project settings:** Settings → API → find URL and anon key
- **Auth settings:** Authentication → URL Configuration
  - Site URL must match the live domain
  - Redirect URLs must include `[domain]/app.html`
- **Auth providers:** Authentication → Providers → Google

### Google Cloud Console
- **Dashboard:** `https://console.cloud.google.com`
- **OAuth credentials:** APIs & Services → Credentials
- **Authorized redirect URIs must include:**
  - `https://[supabase-project-id].supabase.co/auth/v1/callback`
  - `https://kanemori-flow.vercel.app/app.html`

### Vercel
- **Dashboard:** `https://vercel.com/dashboard`
- **Auto-deploys** on every push to `main` branch on GitHub
- **Environment variables:** not needed (credentials are in supabase.js)
- **Build settings:** Framework = Other, no build command, output = `.`

---

## 10. Common Issues & Fixes

| Problem | Likely Cause | Fix |
|---|---|---|
| `"No API key found"` | Wrong or missing credentials in supabase.js | Re-copy URL and anon key from Supabase dashboard |
| Login redirects to localhost | Site URL in Supabase still set to localhost | Supabase → Auth → URL Configuration → update Site URL |
| Google login fails | Redirect URI not registered in Google Cloud | Add live URL to Authorized redirect URIs in Google Cloud Console |
| Data not showing after login | RLS policy missing or wrong | Re-run SQL schema in Supabase SQL Editor |
| Changes not live on Vercel | Push not reaching GitHub | Run `git push` and check Vercel dashboard for deploy status |
| Habit deleted but logs remain | Cascade not set up | Check `ON DELETE CASCADE` on habit_logs.habit_id foreign key |

---

## 11. How to Run Locally

```bash
# Clone the repo
git clone https://github.com/[username]/kanemori-flow.git
cd kanemori-flow

# Serve locally (requires Node.js)
npx serve -l 5500

# Open in browser
http://localhost:5500
```

**Note:** Google OAuth will not work on localhost unless `http://localhost:5500/app.html` is added to both Supabase Redirect URLs and Google Cloud authorized URIs.

---

## 12. How to Deploy Updates

```bash
# Make your changes to any file
# Then:
git add .
git commit -m "describe what you changed"
git push
```

Vercel will automatically detect the push and redeploy within ~1 minute. No manual steps needed.

---

## 13. How to Add New Features (Guidelines)

### Adding a new page
1. Add a new `<section id="page-newpage">` inside `app.html`
2. Add a sidebar link that calls `showPage('newpage')`
3. Create `newpage.js` with a `renderNewPage()` function
4. Add `<script src="newpage.js">` to `app.html`

### Adding a new habit field (e.g. color per habit)
1. Add column to `habits` table in Supabase:
   ```sql
   ALTER TABLE habits ADD COLUMN color TEXT DEFAULT '#58c8f5';
   ```
2. Update `habits.js` `addHabit()` and `updateHabit()` to include the new field
3. Update the habits management page UI in `app.html`
4. Update `dashboard.js` to use the color when rendering cells

### Adding a new statistic
1. Write a calculation function in `stats.js`
2. Call it inside `renderStats()` 
3. Add its HTML output block in `app.html` stats section

---

## 14. Security Notes

- **Never commit real Supabase credentials to a public GitHub repo.** The current repo is private, but if it ever becomes public, rotate the anon key immediately from Supabase dashboard.
- The `anon` key is safe to use in frontend code — it is designed to be public. It only allows operations permitted by RLS policies.
- The `service_role` key must **never** be used in frontend code — it bypasses all RLS policies.
- All user data is isolated by RLS policies — users cannot read or write each other's data even if they try to manipulate API calls.

---

*End of documentation. For questions about this project, refer to the conversation history where this app was built.*
