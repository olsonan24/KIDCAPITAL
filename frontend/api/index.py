"""Same-origin entry point for the React project on Vercel."""
import os
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "backend"))

# Never use production data on a branch, even if a variable is shared by mistake.
os.environ["KC_HOSTED"] = "1"
from server import app
