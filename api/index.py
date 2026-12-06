"""Vercel Python entry for the Django API. Neon supplies DATABASE_URL."""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BACKEND = ROOT / "backend"
FUNCTION_DIR = Path(__file__).resolve().parent

sys.path = [entry for entry in sys.path if Path(entry).resolve() != FUNCTION_DIR]
sys.path.insert(0, str(BACKEND))

import os

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "backend.settings")

from backend.wsgi import application

app = application
