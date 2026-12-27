"""Same-origin entry point for the React project on Vercel."""
import os

# Never use production data on a branch, even if a variable is shared by mistake.
os.environ["KC_HOSTED"] = "1"
from kc_api.server import app
