"""Compatibility entry point. The shared module ships with the Vercel project."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "frontend"))
from kc_api import payments as implementation

sys.modules[__name__] = implementation
