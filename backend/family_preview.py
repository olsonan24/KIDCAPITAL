"""Disposable family demo. Run as its own process with synthetic data only."""

import argparse
from contextlib import nullcontext
import os
import sys
from unittest.mock import patch
from mongomock_motor import AsyncMongoMockClient
from pathlib import Path

import uvicorn
from starlette.staticfiles import StaticFiles
from starlette.responses import HTMLResponse

root = Path(__file__).resolve().parents[1] / "frontend/build"


class Session:
    """mongomock has no transactions. This covers application behavior only."""

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass

    def start_transaction(self):
        return nullcontext()

    def __bool__(self):
        return False


class MockClient(AsyncMongoMockClient):
    async def start_session(self):
        return Session()


def isolated_app():
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "frontend"))
    with patch("motor.motor_asyncio.AsyncIOMotorClient", return_value=MockClient()):
        from api.index import app
    return app


def preview():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", default="127.0.0.1")
    parser.add_argument("--port", type=int, default=8732)
    args = parser.parse_args()
    os.environ.update(
        KC_HOSTED="1", VERCEL_ENV="production", MONGODB_URI="mongodb://localhost"
    )
    os.environ.pop("JWT_SECRET", None)
    api = isolated_app()
    static = StaticFiles(directory=root)

    def index():
        html = (root / "index.html").read_text(encoding="utf-8")
        if args.host != "127.0.0.1":
            html = html.replace(
                "<body>",
                '<body><aside style="padding:6px;text-align:center;background:#ffda43;color:#142c46;font:600 14px sans-serif">Private preview · Use fictional accounts only. Online data clears when the preview restarts.</aside>',
            )
        return HTMLResponse(html, headers={"Cache-Control": "no-store"})

    async def serve(scope, receive, send):
        if scope["type"] != "http" or scope["path"].startswith("/api/"):
            return await api(scope, receive, send)
        if scope["path"].startswith("/static/") or scope["path"].endswith(
            (".svg", ".json", ".js", ".html")
        ):
            return await static(scope, receive, send)
        return await index()(scope, receive, send)

    uvicorn.run(serve, host=args.host, port=args.port, access_log=False)


if __name__ == "__main__":
    preview()
