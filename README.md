# FitTrack · Fitness dashboard

[Open FitTrack](https://fittrack-pulse.vercel.app) · [Web setup](README_WEB.md) · [Activity tests](backend/tests/test_activity_tracking.py)

Track daily steps, workouts and weight against a personal goal. The project pairs a React dashboard with a Flask API and MySQL. The [original console version](#original-console-application) is still available.

![FitTrack preview cycling between the landing page and a sample activity dashboard](docs/screens/tour.gif)

## Project notes

I used AI to generate the implementation for this personal project. My learning focus is how a Python application changes when it has to serve multiple users.

**Keeping activity histories separate.** A history request needs to return only the signed-in account’s records, even when the date range or page changes. The API takes the account ID from the session and applies it to the query. See the [authentication code](backend/app/auth.py) and [API tests](backend/tests/test_api.py).

<details>
<summary>View individual screenshots</summary>

| Landing Page | Overview Dashboard |
| :---: | :---: |
| ![FitTrack Landing](docs/screens/landing.webp) | ![FitTrack Overview](docs/screens/overview.webp) |

---

</details>

## Key Features

- **Account Authentication & Onboarding:** Email/password registration and login, plus guided profile onboarding (age, gender, height, weight, activity level).
- **Health Baseline Calculations:** Automatic calculation of **BMI** (with category), **BMR** (Mifflin-St Jeor equation), and **TDEE** (activity-level multipliers).
- **Fitness Goals:** Supports **Weight Loss**, **Maintenance**, **Weight Gain**, and **Muscle Building** with calorie target confirmation and automatic goal completion tracking.
- **Activity Tracking:** Log daily steps, cardio sessions (walking, running, jogging, cycling with pace/speed calculation), and named workouts.
- **Weight Tracking:** Log timestamped weight entries, view weekly/monthly weight trends, and keep profile weight synchronized.
- **Paginated History & Filtering:** Bounded pagination and date-range filtering on activity history.
- **Account Settings:** Profile updates, password management, and account deletion.

---

## Technology Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite, JavaScript (JSX), CSS custom properties, React Router, Axios, Recharts, Lucide React |
| **Backend** | Python, Flask, Flask-CORS, Authlib, Argon2-cffi, Flask-Limiter, Gunicorn, MySQL Connector/Python |
| **Database & Cache** | MySQL 8 (local/integration), TiDB Cloud Serverless (production MySQL-compatible), Upstash Redis (rate limiting) |
| **Testing** | Pytest, Node.js native test runner (`node --test`), Playwright |
| **Deployment** | Vercel (Frontend + `/api` proxy), Render (Backend), TiDB Cloud, Upstash, cron-job.org (keep-alive) |

---

## System Architecture

```text
Browser
  │
  ▼
Vercel (React 18 + Vite SPA)
  │  /api/* rewrite proxy
  ▼
Render (Gunicorn + Flask API) ──▶ Upstash Redis (Rate Limiting)
  │
  ▼
TiDB Cloud Serverless (MySQL-compatible, TLS)
```

- **Same-Origin API Proxy:** Vercel rewrites `/api/:path*` to the Render backend, avoiding cross-origin cookie issues.
- **Layered Backend:** Routes (`backend/app/routes/`) → Services (`backend/app/services/`) → Database context manager (`backend/app/database.py`).

---

## Authentication & Security

- **Password Hashing:** Argon2id (`argon2-cffi`).
- **Session Security:** Signed Flask `HttpOnly`, `Secure`, `SameSite` session cookies with `session_version` revocation.
- **CSRF Protection:** `X-CSRF-Token` header validation on state-changing requests.
- **Rate Limiting:** `Flask-Limiter` backed by Upstash Redis.
- **Account-Level Data Isolation:** All queries derive `account_id` strictly from the authenticated session (`g.account_id`), ignoring any client-supplied `account_id` or `user_id`.

---

## Database Design & Migrations

- **Core Tables:** `accounts`, `users` (personal profiles), `fitness_records`, `fitness_goals`, `weight_records`, and `schema_migrations`.
- **Migrations:** Ordered SQL migrations in `backend/migrations/` executed via `backend/migrate.py` with schema-version tracking and idempotency checks.
- *(Legacy nutrition migrations remain in history for schema compatibility; nutrition UI/routes have been removed.)*

---

## Local Setup Instructions

### 1. Backend Setup
```powershell
cd E:\My_Projects\FitTrack
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r backend\requirements.txt
copy .env.example .env
# Edit .env with your local MySQL credentials and SECRET_KEY
python backend\migrate.py
python backend\run.py
```

### 2. Frontend Setup
```powershell
cd E:\My_Projects\FitTrack\frontend
npm install
npm run dev
```

---

## Environment Variables (Template)

Never commit `.env` or real credentials. Use `.env.example` as your template:

| Variable | Purpose | Example Placeholder |
| :--- | :--- | :--- |
| `FITTRACK_ENV` | Environment mode (`development` / `production`) | `development` |
| `SECRET_KEY` | Flask session signing key | `replace-with-strong-random-key` |
| `DB_HOST` | MySQL / TiDB hostname | `127.0.0.1` |
| `DB_PORT` | Database port (`3306` local, `4000` TiDB) | `3306` |
| `DB_NAME` | Database name | `fittrack` |
| `DB_USER` | Database username | `your_db_user` |
| `DB_PASSWORD` | Database password | `your_db_password` |
| `RATELIMIT_STORAGE_URI` | Redis URL for rate limiting | `rediss://default:password@host:port` |
| `FRONTEND_URL` / `FRONTEND_ORIGINS` | Allowed frontend origin(s) | `http://localhost:5173` |
| `RENDER_API_ORIGIN` | Backend HTTPS origin for Vercel proxy | `https://your-backend.onrender.com` |

---

## Testing & Verified Results

### Run Backend Tests
```powershell
cd E:\My_Projects\FitTrack\backend
..\.venv\Scripts\python.exe -m pytest -q
```
The redesign passed 345 backend tests with the opt-in two-account isolation test enabled on disposable MySQL 8.0.46. Leave database tests disabled unless you have a dedicated test schema. See [web setup](README_WEB.md) for configuration.

### Run Frontend Tests & Build
```powershell
cd E:\My_Projects\FitTrack\frontend
npm test
npm run build
```
- **Frontend tests** passed all 30 checks.
- **Production build** passed. The public entry loads 280 KB of JavaScript before compression (94 KB gzip), down from 872 KB (259 KB gzip) on commit `6b28dad`. These are local Vite bundle sizes. Photos, fonts and later page loads are separate.
- **Chrome** passed the Playwright journey from registration through account deletion. The guarded end-to-end runner is tied to a specific disposable database. This run used an isolated copy with the database port set to 3379.

### Implementation notes

- Route-level loading keeps Recharts out of the public pages. The [design guide](DESIGN.md) covers shared components and responsive behavior.
- Identical pending reads share a request. Writes invalidate that work, and settled responses leave the map.
- A partial first page needs no separate count query. A weight edit reads back just the owned row within its transaction.

---

## Deployment Architecture

- **Frontend:** Vercel (`frontend/vercel.ts` + `frontend/vercelConfig.js`)
- **Backend:** Render (`render.yaml`, Gunicorn WSGI)
- **Database:** TiDB Cloud Serverless (TLS-verified)
- **Rate Limiting:** Upstash Redis (`rediss://`)
- **Keep-Alive:** `cron-job.org` periodic health check on `/api/health`

---

## Future Improvements

- Automated CI/CD workflow (GitHub Actions) for running backend and frontend test suites on pull requests.
- Optional email-based password reset delivery once an SMTP provider is configured.

---

## Original Console Application

### Features

- Add a new user
- View all users
- Search user by ID
- Update user information
- Delete user
- Calculate BMI
- Calculate estimated daily calorie requirement
- Add fitness records
- View all fitness records
- View fitness records for a specific user
- Basic input validation
- MySQL database integration

### Technologies Used

- Python
- MySQL
- MySQL Connector for Python
- python-dotenv

### Database

FitTrack uses MySQL to store user information and fitness records.

#### Tables

- **users:** User ID, Name, Age, Gender, Height, Weight, BMI, Estimated daily calories
- **fitness_records:** Record ID, User ID, Record date, Steps, Distance, Workout minutes, Calories burned

The `user_id` connects fitness records with the corresponding user.

### Original Console Project Structure

```text
FitTrack/
│
├── .gitignore
├── database.py
├── main.py
├── README.md
├── requirements.txt
└── .env
```
