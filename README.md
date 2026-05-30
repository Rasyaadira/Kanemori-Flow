# HabitFlow — Personal Habit Tracker

A minimalist, dark-mode habit tracker web app built with vanilla HTML/CSS/JS and Supabase. Track daily habits across morning, afternoon, and night sessions with a beautiful GitHub-style heatmap.

## Features

- 🔐 Authentication via Google OAuth & Email/Password (Supabase Auth)
- 📊 Interactive habit grid with daily tracking
- 🗓️ Month-by-month navigation
- 🔥 GitHub-style contribution heatmap
- 📈 Statistics: streaks, success rates, perfect days, weekly charts
- 📤 CSV export
- 📱 Fully responsive (mobile, tablet, desktop)
- 🌙 Dark mode by default

---

## Tech Stack

| Layer      | Technology                     |
|------------|--------------------------------|
| Frontend   | HTML + CSS + Vanilla JavaScript|
| Database   | Supabase (PostgreSQL)          |
| Auth       | Supabase Auth (Google + Email) |
| Hosting    | Netlify (static files)         |

---

## Setup Instructions

### 1. Create a Supabase Project

1. Go to [https://supabase.com](https://supabase.com) and create a free account.
2. Click **"New Project"** — choose a name and region.
3. Wait for the project to finish provisioning.

### 2. Run the Database Schema

1. In your Supabase dashboard, go to **SQL Editor**.
2. Click **"New Query"** and paste the following SQL:

```sql
-- ============================================
-- HabitFlow Database Schema
-- ============================================

-- Habits table: stores each user's habits
CREATE TABLE habits (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  session TEXT CHECK (session IN ('pagi', 'siang', 'malam')),
  target INTEGER DEFAULT 1,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP DEFAULT now()
);

-- Habit logs table: daily completion records
CREATE TABLE habit_logs (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  habit_id UUID REFERENCES habits(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  log_date DATE NOT NULL,
  count INTEGER DEFAULT 0,
  UNIQUE(habit_id, log_date)
);

-- Enable Row Level Security
ALTER TABLE habits ENABLE ROW LEVEL SECURITY;
ALTER TABLE habit_logs ENABLE ROW LEVEL SECURITY;

-- RLS Policies: users can only access their own data
CREATE POLICY "Users own habits" ON habits
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Users own logs" ON habit_logs
  FOR ALL USING (auth.uid() = user_id);

-- Create indexes for faster queries
CREATE INDEX idx_habits_user ON habits(user_id);
CREATE INDEX idx_logs_user_date ON habit_logs(user_id, log_date);
CREATE INDEX idx_logs_habit ON habit_logs(habit_id);
```

3. Click **"Run"** to execute.

### 3. Configure Authentication

#### Email/Password Auth
- In Supabase dashboard → **Authentication** → **Providers**.
- Email provider is enabled by default. Optionally disable "Confirm email" for easier dev testing.

#### Google OAuth
1. Go to [Google Cloud Console](https://console.cloud.google.com/).
2. Create a new project (or use an existing one).
3. Navigate to **APIs & Services** → **Credentials**.
4. Create an **OAuth 2.0 Client ID** (Web application).
5. Add your Supabase callback URL as an authorized redirect URI:
   ```
   https://<your-project-ref>.supabase.co/auth/v1/callback
   ```
6. Copy the **Client ID** and **Client Secret**.
7. In Supabase → **Authentication** → **Providers** → **Google**:
   - Enable it
   - Paste the Client ID and Client Secret
   - Save

### 4. Configure the App

1. Open `supabase.js` in the project.
2. Replace the placeholder values with your Supabase credentials:
   ```javascript
   const SUPABASE_URL = 'https://your-project-ref.supabase.co';
   const SUPABASE_ANON_KEY = 'your-anon-key-here';
   ```
3. Find these values in Supabase → **Settings** → **API**.

### 5. Add Redirect URLs

In Supabase → **Authentication** → **URL Configuration**:
- **Site URL**: `http://localhost:5500/app.html` (for local dev)
- **Redirect URLs**: Add both:
  - `http://localhost:5500/app.html`
  - `https://your-netlify-site.netlify.app/app.html`

---

## Local Development

You can serve the files with any static server:

```bash
# Using Python
python3 -m http.server 5500

# Using Node.js (npx)
npx serve -l 5500

# Using VS Code Live Server extension
# Right-click index.html → "Open with Live Server"
```

Then open `http://localhost:5500` in your browser.

---

## Netlify Deployment

### Option A: Deploy via Netlify CLI

```bash
# Install Netlify CLI
npm install -g netlify-cli

# Login to Netlify
netlify login

# Deploy (from the habitflow/ directory)
netlify deploy --prod --dir=.
```

### Option B: Deploy via GitHub

1. Push this folder to a GitHub repository.
2. Go to [https://app.netlify.com](https://app.netlify.com).
3. Click **"Add new site"** → **"Import an existing project"**.
4. Connect your GitHub repo.
5. Set:
   - **Build command**: *(leave empty)*
   - **Publish directory**: `/` or `.`
6. Click **"Deploy site"**.

### Post-Deployment

1. Copy your Netlify site URL (e.g. `https://habitflow.netlify.app`).
2. Go to Supabase → **Authentication** → **URL Configuration**.
3. Update **Site URL** to your Netlify URL.
4. Add `https://your-site.netlify.app/app.html` to **Redirect URLs**.
5. If using Google OAuth, add the Netlify URL to Google Cloud Console's authorized redirect URIs.

---

## File Structure

```
habitflow/
├── index.html         → Login page
├── app.html           → Main app shell with sidebar
├── style.css          → All styles (dark mode)
├── supabase.js        → Supabase client initialization
├── auth.js            → Login/logout/session logic
├── habits.js          → CRUD operations for habits
├── logs.js            → Toggle/update daily habit logs
├── dashboard.js       → Render habit grid + heatmap
├── stats.js           → Statistics + CSV export
└── README.md          → This file
```

---

## Default Habits

On first login, these habits are automatically created:

| Session        | Habits                          |
|----------------|---------------------------------|
| Pagi (Morning) | Olahraga, Minum air, Ibadah/Sholat |
| Siang (Afternoon) | Belajar/Kuliah, Minum air    |
| Malam (Night)  | Baca buku, Ibadah/Sholat, Belajar/Kuliah |

---

## License

MIT — free to use, modify, and distribute.
