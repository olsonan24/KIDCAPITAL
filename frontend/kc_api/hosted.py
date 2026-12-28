"""Private family features exposed by the same-origin deployment."""

import asyncio
import hashlib
import hmac
import os
import secrets
import time
from datetime import datetime, timezone

from fastapi import Depends, HTTPException, Request
from pydantic import BaseModel, Field
from fastapi.exceptions import RequestValidationError
from pymongo import ReturnDocument
from pymongo.errors import DuplicateKeyError, PyMongoError
from starlette.responses import JSONResponse


def atlas_uri():
    if os.getenv("VERCEL_ENV") == "production":
        return os.getenv("MONGODB_URI")


class FamilyStore:
    """One warm function shares a small pool and a key with the other workers."""

    def __init__(self, db):
        self.db = db
        self.ready = False
        self.lock = asyncio.Lock()

    async def initialize(self):
        async with self.lock:
            if self.ready:
                return self.key
            db = self.db
            await db.users.create_index("email", unique=True, sparse=True)
            await db.users.create_index("username", unique=True, sparse=True)
            await db.users.create_index("id", unique=True)
            await db.receipts.create_index([("owner", 1), ("bid", 1)])
            await db.extras.create_index("owner")
            await db.users.create_index("parent_id")
            await db.businesses.create_index("parent_id")
            await db.businesses.create_index("kid_id")
            await db.businesses.create_index("id", unique=True)
            await db.login_limits.create_index("expires", expireAfterSeconds=0)
            # Only the backend accesses this collection. Use a supplied secret if
            # present, otherwise generate once, atomically, across cold starts.
            key = os.getenv("JWT_SECRET")
            if not key:
                row = await db.configuration.find_one_and_update(
                    {"_id": "family-signing-key"},
                    {"$setOnInsert": {"key": secrets.token_urlsafe(64)}},
                    upsert=True,
                    return_document=ReturnDocument.AFTER,
                )
                key = row["key"]
            if len(key) < 32:
                raise RuntimeError("Family service configuration incomplete")
            self.key = key
            self.ready = True
            return key

    def limit_query(self, label, seconds=900):
        window = int(time.time()) // seconds
        digest = hmac.new(
            self.key.encode(), f"{window}:{label}".encode(), hashlib.sha256
        )
        return {"_id": digest.hexdigest()}

    async def throttle(self, label, maximum, seconds=900):
        query = self.limit_query(label, seconds)
        window = int(time.time()) // seconds
        until = (window + 1) * seconds
        update = {
            "$inc": {"attempts": 1},
            "$setOnInsert": {"expires": datetime.fromtimestamp(until, timezone.utc)},
        }
        try:
            row = await self.db.login_limits.find_one_and_update(
                query, update, upsert=True, return_document=ReturnDocument.AFTER
            )
        except DuplicateKeyError:
            row = await self.db.login_limits.find_one_and_update(
                query, update, return_document=ReturnDocument.AFTER
            )
        if not row or row["attempts"] > maximum:
            raise HTTPException(429, "Too many tries. Wait 15 minutes and try again.")
        return query


def install(app, store, configure):
    @app.exception_handler(RequestValidationError)
    async def validation(request, exc):
        # Never reflect passwords, PINs or a full submitted object.
        return JSONResponse(
            {"detail": [{"loc": list(e["loc"])} for e in exc.errors()]}, 422
        )

    @app.exception_handler(DuplicateKeyError)
    async def duplicate(request, exc):
        return JSONResponse({"detail": "That login is taken. Choose another."}, 409)

    @app.middleware("http")
    async def private_api(request: Request, call_next):
        path = request.url.path
        if not atlas_uri():
            return JSONResponse({"status": "unconfigured"}, 503)
        if not path.startswith("/api/"):
            return JSONResponse({"detail": "Not found"}, 404)
        length = request.headers.get("content-length", "0")
        if not length.isdigit() or int(length) > (
            2500000
            if path.startswith("/api/receipts/") and request.method == "PUT"
            else 32768
        ):
            return JSONResponse({"detail": "Please send a smaller entry."}, 413)
        try:
            configure(await store.initialize())
            if request.method == "POST" and path.startswith("/api/auth/"):
                address = request.headers.get(
                    "x-vercel-forwarded-for"
                ) or request.headers.get("x-forwarded-for", "")
                await store.throttle("address:" + address.split(",")[0], 40)
            response = await call_next(request)
        except PyMongoError:
            return JSONResponse({"status": "offline"}, 503)
        except HTTPException as e:
            return JSONResponse({"detail": e.detail}, e.status_code)
        response.headers["Cache-Control"] = "private, no-store"
        return response


class ParentPassword(BaseModel):
    password: str = Field(min_length=1, max_length=72)


class ChangePin(ParentPassword):
    pin: str = Field(pattern=r"^[0-9]{6}$")


def bind(api, client, store, adult, verify, encode):
    db = store.db

    async def confirm(parent, password):
        limit = await store.throttle("confirm:" + parent["id"], 5)
        if len(password.encode()) > 72 or not verify(password, parent["password_hash"]):
            raise HTTPException(403, "Check your adult password and try again.")
        await db.login_limits.delete_one(limit)

    @api.put("/family/pin/{bid}")
    async def pin(bid: str, body: ChangePin, parent=Depends(adult)):
        await confirm(parent, body.password)
        business = await db.businesses.find_one({"id": bid, "parent_id": parent["id"]})
        if not business and await db.users.find_one(
            {"id": bid, "role": "kid", "parent_id": parent["id"], "pocket_only": True}
        ):
            business = {"kid_id": bid}
        if not business or not business.get("kid_id"):
            raise HTTPException(404, "No child on this business.")
        kid = await db.users.find_one_and_update(
            {"id": business["kid_id"], "parent_id": parent["id"], "role": "kid"},
            {"$set": {"pin_hash": encode(body.pin)}, "$inc": {"version": 1}},
        )
        if not kid:
            raise HTTPException(404, "Login missing.")
        await db.login_limits.delete_one(store.limit_query("kid:" + kid["username"]))
        return {"ok": True}

    @api.post("/family/remove")
    async def remove(body: ParentPassword, parent=Depends(adult)):
        await confirm(parent, body.password)
        owner = parent["id"]
        async with await client.start_session() as session:
            async with session.start_transaction():
                items = await db.businesses.find(
                    {"parent_id": owner}, {"id": 1}, session=session
                ).to_list(500)
                ids = [b["id"] for b in items]
                await db.extras.delete_many({"owner": owner}, session=session)
                await db.receipts.delete_many({"owner": owner}, session=session)
                await db.books.delete_many({"_id": {"$in": ids}}, session=session)
                await db.businesses.delete_many({"parent_id": owner}, session=session)
                await db.users.delete_many(
                    {"$or": [{"id": owner}, {"parent_id": owner}]}, session=session
                )
        return {"ok": True}
