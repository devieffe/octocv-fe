# OctoCV backend

Django uses one application database: Neon PostgreSQL when `DATABASE_URL` is configured, or SQLite when `USE_SQLITE=True`. Existing email/password authentication is unchanged.

## Local setup

From the project root, install frontend dependencies with `npm install`. Neon credentials belong in the ignored root `.env.local`; the backend loads that file before `backend/.env`, while explicitly set process variables take precedence. `backend/.env` supplies Django, email, and provider settings. Never commit connection strings or service credentials.

```bash
cd backend
python3.11 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
cp .env.example .env  # only on a new installation; do not overwrite an existing file
OCTOCV_USE_UNPOOLED=True python manage.py migrate
python manage.py runserver 127.0.0.1:8000
```

In another terminal, run `npm start` in the project root. Open `http://localhost:3000/admin/` and sign in with an existing staff account. A superuser can manage other staff roles; staff can manage regular accounts. For a new installation, `python manage.py createsuperuser` creates a superuser in the selected database.

For a persistent local Django process on macOS, install the per-user LaunchAgent in `scripts/com.octocv.local.django.plist` into `~/Library/LaunchAgents` and bootstrap it with `launchctl`. It starts at login and restarts Django if the process exits. Logs are written to `/tmp/octocv-django.log` and `/tmp/octocv-django-error.log`. To stop it, run `launchctl bootout gui/$(id -u)/com.octocv.local.django`. The VS Code task **Django: Stable local server** remains available for a session-scoped alternative; a plain `runserver` terminal ends when its shell closes.

Use the pooled `DATABASE_URL` for the application and `OCTOCV_USE_UNPOOLED=True` for migrations. Set `USE_SQLITE=True` to use `SQLITE_PATH` or `backend/db.sqlite3` instead. Do not run sample-data seeding on an existing production database.

CV creation offers two engines: Native is active and uses the local Python pipeline to parse uploaded PDF/DOC/DOCX facts, suggest improvements, and render DOCX or PDF. Luna AI is visible but deliberately inactive; its protected account-data endpoint exposes only the signed-in user's saved CV facts for the future generator, and generation requests for the AI engine are rejected before any provider call. The planned AI flow will use those facts, the chosen career path, and selected template while keeping document rendering on the existing local pipeline. Generated files use the private Neon `uploads` bucket when its credentials are configured, with a local-file fallback for development. Transactional emails and email verification are temporarily disabled by default with `EMAIL_NOTIFICATIONS_ENABLED=False` and `EMAIL_VERIFICATION_REQUIRED=False`; new accounts can sign in without confirmation, and email changes apply immediately. To re-enable email confirmation, set both backend flags and `REACT_APP_EMAIL_VERIFICATION_REQUIRED=True` in the root environment, configure `EMAIL_HOST_PASSWORD` with a Resend SMTP API key, and set `DEFAULT_FROM_EMAIL` to an address on a verified sending domain. The API key stays in `backend/.env`. Neon Auth is provisioned but the existing Django login is intentionally retained: existing passwords and sessions are not automatically transferable to Neon Auth.

Neon deployment reads function secrets from the ignored `.env.local`. Because this project already has a tracked root `.env`, use `neon deploy --env .env.local --no-env-pull`, then `neon env pull --file .env.local` when refreshing Neon variables. Do not use the default env pull target here, as it would write secrets into the tracked `.env`. Redeploy the function if its shared key or Realtime secret changes.

See [TESTS.md](../TESTS.md) for test and migration verification commands.
