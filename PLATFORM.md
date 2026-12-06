# OctoCV Platform Architecture

This document describes the current source architecture and local development workflow. It is not a claim that every optional Neon service is used for application sign-in or that every provider is configured in every environment.

## At a glance

```mermaid
flowchart LR
  Browser[Browser] --> SPA[React 19 SPA<br/>Vite :3000]
  SPA -->|JSON REST / JWT| Django[Django + DRF API :8000]
  Django --> DB[(Neon PostgreSQL<br/>or local SQLite)]
  Django -->|Local CV read and improvement checks| CV[Single Python CV pipeline]
  CV -->|DOCX or PDF| Objects[Private Neon S3-compatible bucket<br/>or local temporary file]
  Django -->|Staff-authorized query| Function[Neon Function + Realtime]
  Django -. email disabled by default .-> Email[Resend SMTP configuration]
```

The frontend and backend are separate processes during development. The browser talks to Django for data and authentication; React does not connect directly to PostgreSQL.

## Technology

### Frontend

- React 19, React Router 7, and Vite 7.
- Redux Toolkit holds application state; Redux Persist keeps authentication state in browser storage.
- Axios sends REST requests and attaches Django-issued JWT access tokens.
- Tailwind CSS, Framer Motion, Lucide, and React Hook Form provide styling, animation, icons, and forms.
- `npm start` runs Vite on port `3000` (strict port). `npm run build` outputs to the root `build/` directory.

### Backend

- Python 3.11 workflow with Django 5.2 and Django REST Framework.
- Simple JWT provides access and refresh tokens. The custom Django user signs in with email; Django remains the app's identity provider.
- Django Filter and DRF viewsets provide list/filter APIs; CORS Headers supports the local frontend origin.
- WhiteNoise serves built static assets. Gunicorn is included for a WSGI deployment using `backend.wsgi:application`.
- The Native CV engine processes locally and deterministically: Python extracts PDF/DOCX text, identifies common sections, suggests missing or underdeveloped areas, and renders DOCX or PDF. The Luna AI engine is shown in the UI but remains disabled; the backend rejects AI-engine requests before provider calls.

### Data and Neon services

- The application database is Neon PostgreSQL when `DATABASE_URL` is configured. `DATABASE_URL_UNPOOLED` is used for direct migration connections when `OCTOCV_USE_UNPOOLED=True`. SQLite is available with `USE_SQLITE=True` (database path can be set with `SQLITE_PATH`).
- Neon services are declared in [`neon.ts`](./neon.ts): Auth, AI Gateway, a private `uploads` bucket, a Function, and preview Realtime. The AI Gateway remains provisioned but is unused by application code.
- **Neon Auth is provisioned but not used for app sign-in.** Django handles accounts, credentials, JWTs, and OAuth endpoints.
- Generated DOCX and PDF files use the private Neon bucket through its S3-compatible API when storage credentials are present; otherwise the backend uses its local fallback.
- CV parsing and completeness suggestions run locally. The signed-in-only `/api/cv-account-data/` endpoint returns the current user's saved CV facts for the future AI flow. Luna is planned to use those facts, the selected career path, and template, then pass the fact-grounded result to the same native DOCX/PDF renderer. No AI credentials or gateway calls are used while the engine is inactive.
- The Neon Function in [`hello.ts`](./hello.ts) seals a Realtime query for the staff live-accounts UI. Django authorizes the staff request and calls the Function with its shared key and staff ID; the Function rechecks staff status in the query. The frontend renews the subscription periodically.
- Email delivery and verification are temporarily off by default (`EMAIL_NOTIFICATIONS_ENABLED=False`, `EMAIL_VERIFICATION_REQUIRED=False`). New accounts can sign in without confirmation; changing an account email applies immediately. Verification URLs redirect to sign-in while disabled. Password-reset email remains unavailable while notifications are off. To re-enable confirmations, set both backend flags and `REACT_APP_EMAIL_VERIFICATION_REQUIRED` in the root environment to `True`, then configure the Resend SMTP values in `backend/.env`.

## Main application flows

### Authentication and account management

Registration and login requests go to Django REST endpoints. Django issues JWTs; Redux stores the signed-in user and persists authentication state. Protected React routes use the Redux state, while Django permissions protect API data. Explicit logout and an unrecoverable expired JWT clear the session and return to the landing page. Staff and student dashboards are React routes under `/admin` and `/user`; the separate Django admin interface is served by the backend at `/admin/`.

Google and GitHub OAuth endpoints exist in Django, but their buttons are currently disabled in the frontend.

### Assessments and career paths

- Question text/options live in [`src/assets/Questionnaire/questions.json`](./src/assets/Questionnaire/questions.json). [`questionnaireSlice.js`](./src/slices/questionnaireSlice.js) tracks answers and progress in Redux.
- Django validates assessment submissions, calculates grades, and stores them on the user record. The CV-generation permission checks the user's completed assessments.
- Career-path titles, skills, capabilities, example projects, and career stages are Django database records (`Courses`, `Skills`, `Capabilities`, `ProjectExamples`, and `CareerMap`). They are seeded for local development by `python manage.py seed_local_data` and served through REST endpoints.

### CV generation

The React app offers two CV engines. Native is active: it uploads the source CV, selected career path, template, and output format to Django. One Python pipeline extracts PDF/DOC/DOCX text, reports parsed sections and evidence-based improvement suggestions, and uses the same extracted facts to build either DOCX or PDF. Luna AI is visible but inactive: its future flow is designed to use the account's saved profile and career records plus the selected path/template, while preserving only supported facts and reusing the native renderer. The backend returns an explicit inactive response before any AI call. Optional Neon object storage keeps generated documents; the backend retains a local fallback for development.

## Local development

### Environment files

- Keep Neon credentials and frontend API configuration in the ignored root `.env.local`.
- Backend settings load root `.env.local` first and then `backend/.env`; existing files should not be overwritten when setting up the project.
- Copy `backend/.env.example` to `backend/.env` only if no backend environment file exists. Do not commit credentials.
- Set `REACT_APP_SERVER_URL=http://localhost:8000` in the root environment for the Vite frontend to target Django. The Vite configuration exposes `REACT_APP_` and `VITE_` prefixed variables.
- To use an isolated local SQLite database instead of the configured Neon database, run Django commands with `USE_SQLITE=True` (and optionally set `SQLITE_PATH`).

### Start the backend

From the project root, on a fresh setup:

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env  # only if backend/.env does not already exist
```

For SQLite development:

```bash
USE_SQLITE=True .venv/bin/python manage.py migrate
USE_SQLITE=True .venv/bin/python manage.py runserver 127.0.0.1:8000
```

For the configured Neon database, use the pooled `DATABASE_URL` at runtime and the unpooled direct URL for migrations:

```bash
OCTOCV_USE_UNPOOLED=True .venv/bin/python manage.py migrate
.venv/bin/python manage.py runserver 127.0.0.1:8000
```

In a new terminal at the project root, start the frontend:

```bash
npm install
npm start
```

Open `http://localhost:3000`. The backend API is at `http://localhost:8000/api/`. Local Django persistence can be kept alive with the macOS LaunchAgent documented in [`backend/README.md`](./backend/README.md); the VS Code task is the session-scoped alternative.

### Seed and administer local data

On a new, empty development database only, run `python manage.py seed_local_data` from `backend/` to populate sample languages, career paths, and demo users. Do not run sample-data seeding against a shared or production database. Create a Django superuser with `python manage.py createsuperuser` when needed.

## Build and checks

```bash
# Project root
npm run build

# backend/
.venv/bin/python manage.py check
```

Vite writes the frontend bundle to `build/`; Django settings use that build as the frontend template/static source when it exists. For the recorded test commands and last known results, see [`TESTS.md`](./TESTS.md). Test results recorded there may predate current source changes.

## Key source map

| Area | Source |
| --- | --- |
| Frontend routes and app shell | [`src/App.js`](./src/App.js), [`src/index.js`](./src/index.js) |
| Redux store and persistence | [`src/store.js`](./src/store.js), [`src/slices/`](./src/slices/) |
| HTTP client and JWT refresh | [`src/api/axiosInstance.js`](./src/api/axiosInstance.js) |
| Django project configuration | [`backend/backend/settings.py`](./backend/backend/settings.py), [`backend/backend/urls.py`](./backend/backend/urls.py) |
| REST endpoint routing | [`backend/api/urls.py`](./backend/api/urls.py), [`backend/api/views.py`](./backend/api/views.py) |
| Database models | [`backend/api/models.py`](./backend/api/models.py) |
| CV parsing and generation | [`backend/api/cv_processing.py`](./backend/api/cv_processing.py), [`backend/api/create_docx_cv.py`](./backend/api/create_docx_cv.py), [`backend/api/create_pdf_cv.py`](./backend/api/create_pdf_cv.py) |
| Neon configuration and live accounts Function | [`neon.ts`](./neon.ts), [`hello.ts`](./hello.ts) |
