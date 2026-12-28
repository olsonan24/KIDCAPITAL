"""Loopback only, synthetic ephemeral data. Run as a standalone script."""

import os, sys, asyncio, secrets, time
from pathlib import Path
from unittest.mock import patch
from mongomock_motor import AsyncMongoMockClient
import uvicorn
from starlette.responses import FileResponse
from fastapi.staticfiles import StaticFiles


def preview():
    sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
    os.environ.update(
        JWT_SECRET=secrets.token_hex(32),
        MONGO_URL="mongodb://localhost",
        DB_NAME="synthetic",
        STRIPE_API_KEY="",
        KC_TEST_PLANS="off",
        STRIPE_WEBHOOK_SECRET="",
        PLAN_WEBHOOK_SECRET="",
    )
    with patch("motor.motor_asyncio.AsyncIOMotorClient", AsyncMongoMockClient):
        import server
    app = server.app

    async def seed():
        for i, email in enumerate(
            ["test_parent@test.com", "grow@example.org", "scale@example.org"]
        ):
            acct = await server.parent_register(
                server.ParentRegister(name="Owner", password="testpass123", email=email)
            )
            p = acct.user.model_dump()
            b = await server.create_business(
                server.BusinessCreate(
                    name=["TrashNinjas", "Garden", "Wash"][i],
                    description="A weekly service",
                    service_type="Trash",
                    weekly_price=5,
                    kid_name="Max",
                    kid_username=["maxninja", "sprout", "bubbles"][i],
                    kid_pin="1234",
                    consent=True,
                ),
                p,
            )
            await server.settings(
                b.id, server.Settings(published=True, supervised=True), p
            )
            if i:
                await server.db.memberships.insert_one(
                    {"_id": p["id"], "tier": i, "until": time.time() + 86400}
                )

    asyncio.run(seed())
    public = Path(__file__).resolve().parents[2] / "frontend/build"
    if (public / "index.html").exists():
        app.mount("/static", StaticFiles(directory=public / "static"))

        @app.get("/{path:path}")
        async def spa(path: str):
            if path.startswith("api/"):
                raise server.HTTPException(404)
            return FileResponse(
                public
                / (
                    path
                    if path
                    in {
                        "learn-worker.js",
                        "icon-192.png",
                        "icon-512.png",
                        "logo.svg",
                        "stand.svg",
                        "stand-wide.svg",
                        "manifest.json",
                    }
                    else "index.html"
                )
            )

    uvicorn.run(app, host="127.0.0.1", port=8731, access_log=False)


if __name__ == "__main__":
    preview()
