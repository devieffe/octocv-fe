# Tests and local verification

Run the frontend commands from the project root and the Django commands from `backend/`. Do not put Neon credentials in commands, logs, or tracked files. The backend loads Neon variables from the ignored root `.env.local`.

> The email/registration changes made on 2026-12-05 were not followed by a test run. The results below are the last recorded checks from before those changes and should not be treated as verification of the current auth/email behavior.

## Automated checks

```bash
# Project root
npm run build
npm test -- --run

# backend/
USE_SQLITE=True .venv/bin/python manage.py test
```

Results on 2026-12-05:

- `npm run build`: passed; Vite reported a chunk-size warning above 500 kB.
- `npm test -- --run`: 2 test files, 5 tests passed.
- `USE_SQLITE=True .venv/bin/python manage.py test`: 12 tests passed. The test database is isolated from Neon.
- Frontend build checked for the configured Neon database, storage, Realtime, function, and gateway secrets: none found.

Latest CV pipeline verification on 2026-12-05:

- `npm run build`: passed; Vite reports the existing large-chunk warning (the main JS bundle is about 924 kB uncompressed).
- `USE_SQLITE=True backend/.venv/bin/python backend/manage.py test api.tests.CVEndpointTests`: 10 tests passed. Coverage includes local PDF/DOCX reading, sparse-CV suggestions, DOCX and PDF generation, and profile persistence during generation.
- Django system checks passed. The test run emitted only the expected local `staticfiles/`-directory warning and request logs for invalid/forbidden endpoint cases.
- The full Django suite and frontend unit tests were not rerun for this change.

Backend tests cover registration and login, assessments, local CV reading, evidence-based improvement suggestions, DOCX/PDF output, staff permissions and account/record management, and privilege boundaries. Frontend tests cover token refresh and the admin account list when Realtime is unavailable.

## Live Neon smoke test

Start the backend against the intended Neon database and the frontend locally first; see [backend/README.md](backend/README.md). From `backend/`:

```bash
.venv/bin/python scripts/neon_smoke.py
```

This test creates disposable staff and user accounts in the configured PostgreSQL database, signs in through local HTTP, lists and edits account data, subscribes through the authenticated Neon Function to Realtime, verifies a committed update, and deletes its test records in a `finally` block. Do not interrupt it during cleanup.

Latest result:

```text
Local login and admin list: HTTP 200
Account record create/edit: HTTP 201/200
Neon Function and Realtime update: passed
Account delete and cascade: HTTP 204
```

Additional live checks: frontend and backend HTTP 200; Neon Storage upload and signed download HTTP 200 with matching content, followed by deletion of the temporary object; unauthenticated Function request HTTP 401; Neon Auth JWKS HTTP 200. No browser/visual test was run.

## Migration verification

The original SQLite database remains at `backend/db.sqlite3`; consistent snapshots were also created in the private temporary migration directory. The import was first tested on a disposable Neon branch, then imported into the empty production application schema. All 21 application-table counts matched, SQLite foreign-key checks passed, and all 38 exported serialized records matched field for field, including user password hashes and relationships. The disposable branch was removed afterward.

## Known limitations

- Neon Auth is provisioned and its signing-key endpoint responds, but the application still uses Django authentication; a Neon Auth sign-in migration has not been completed.
- CV generation no longer uses an AI provider. The Neon AI Gateway remains provisioned but is unused by application code. The focused CV suite and frontend production build passed; broader test suites were not rerun.
- Email notifications and verification are currently disabled by default with `EMAIL_NOTIFICATIONS_ENABLED=False` and `EMAIL_VERIFICATION_REQUIRED=False`; registrations need no confirmation and email changes apply immediately. Password reset by email is unavailable until notifications are re-enabled. End-to-end email delivery has not been verified for the current state.
