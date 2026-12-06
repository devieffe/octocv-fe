"""Exercise local HTTP admin and Neon Realtime with disposable test accounts."""
import json
import os
import secrets
import subprocess
import sys
import uuid
from pathlib import Path

import django
import httpx

BASE_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BASE_DIR))
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'backend.settings')
django.setup()

from django.contrib.auth import get_user_model  # noqa: E402
from django.db import connection  # noqa: E402


def main():
    if connection.vendor != 'postgresql':
        raise RuntimeError('This smoke test requires the Neon PostgreSQL database.')
    User = get_user_model()
    marker = uuid.uuid4().hex
    password = secrets.token_urlsafe(24)
    created = []
    try:
        staff = User.objects.create_user(email=f'smoke-staff-{marker}@example.invalid', password=password,
                                         is_staff=True, is_email_verified=True)
        created.append(staff.pk)
        target = User.objects.create_user(email=f'smoke-user-{marker}@example.invalid', password=password)
        created.append(target.pk)
        with httpx.Client(base_url='http://127.0.0.1:8000', timeout=30) as client:
            login = client.post('/api/login/', json={'email': staff.email, 'password': password})
            login.raise_for_status()
            token = login.json()['access']
            client.headers['Authorization'] = f'Bearer {token}'
            listing = client.get('/api/admin/users/')
            listing.raise_for_status()
            assert target.pk in [row['id'] for row in listing.json()['results']]
            print('Local login and admin list: HTTP 200')
            record = client.post(f'/api/admin/users/{target.pk}/records/projects/', json={'title': 'Smoke test', 'features': []})
            record.raise_for_status()
            record_url = f'/api/admin/users/{target.pk}/records/projects/{record.json()["id"]}/'
            update = client.patch(record_url, json={'title': 'Updated'})
            update.raise_for_status()
            assert update.json()['title'] == 'Updated'
            print('Account record create/edit: HTTP 201/200')
            live = client.post('/api/admin/live-accounts/')
            live.raise_for_status()
            payload = {**live.json(), 'token': token, 'target': target.pk}
            result = subprocess.run(['node', str(BASE_DIR / 'scripts' / 'realtime_smoke.mjs')],
                                    input=json.dumps(payload), text=True, capture_output=True, timeout=40)
            if result.returncode:
                raise RuntimeError(f'Realtime smoke failed: {result.stderr.strip()}')
            print(result.stdout.strip())
            deletion = client.delete(f'/api/admin/users/{target.pk}/')
            deletion.raise_for_status()
            assert not User.objects.filter(pk=target.pk).exists()
            print('Account delete and cascade: HTTP 204')
    finally:
        User.objects.filter(pk__in=created).delete()


if __name__ == '__main__':
    main()
