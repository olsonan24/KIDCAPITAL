"""Optional tools. No operation here writes to the cash journal."""

from datetime import date, datetime, timezone, timedelta
from io import BytesIO
from uuid import uuid4
from fastapi import Depends, HTTPException, Request, Response
from pydantic import BaseModel, Field, ConfigDict
from pymongo.errors import DuplicateKeyError
from .books import need, get_book, today


class Child(BaseModel):
    name: str = Field(min_length=1, max_length=30)
    username: str = Field(pattern=r"^[A-Za-z0-9_-]{3,45}$")
    pin: str = Field(pattern=r"^\d{6}$")
    consent: bool


class Action(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    id: str = Field(pattern=r"^[a-zA-Z0-9_-]{8,60}$")
    rev: int = Field(ge=0)
    op: str = Field(max_length=20)
    name: str = Field(default="", max_length=70)
    note: str = Field(default="", max_length=260)
    ref: str = Field(default="", max_length=120)
    sale: str = Field(default="", max_length=120)
    date: str = Field(default="", max_length=10)
    unit: str = Field(default="", max_length=24)
    qty: int = Field(default=0, ge=0, le=1000000)
    low: int = Field(default=0, ge=0, le=1000000)
    cents: int = Field(default=0, ge=0, le=100000000)
    parts: dict[str, int] = Field(default_factory=dict, max_length=40)


def find(items, key):
    item = next((x for x in items if x["id"] == key), None)
    need(item is not None, "Select a current item.")
    return item


def check_date(s):
    try:
        need(date.fromisoformat(s).isoformat() == s)
    except ValueError:
        raise HTTPException(422, "Choose a date.")


def initial(kind):
    if kind == "stock":
        return dict(items=[], recipes=[], links={})
    return dict(received=0, spent=0, given=0, goals=[], chores=[])


def free(d):
    return d["received"] - d["spent"] - sum(x["balance"] for x in d["goals"])


def wallet(d, a, parent, now):
    goals = d["goals"]
    n = a.cents
    label = a.name.strip()
    if a.op not in ("rules", "pay", "income"):
        a.parts = {}
    if a.op in ("goal", "chore"):
        need(
            label and n and (a.op == "goal" or parent),
            "Check the name, amount and permission.",
        )
        if a.op == "goal":
            need(
                len(goals) < 40
                and a.unit
                in ["Save", "Spend", "Give", "Reinvest", "Taxes", "Emergency", "Other"]
            )
            goals.append(
                dict(
                    id=a.id,
                    name=label,
                    target=n,
                    balance=0,
                    rate=0,
                    unit=a.unit,
                    given=0,
                )
            )
        else:
            check_date(a.date)
            need(a.qty in (0, 1, 7, 14, 30))
            d["chores"].append(
                dict(
                    id=a.id,
                    name=label,
                    note=a.note,
                    cents=n,
                    due=a.date,
                    repeat=a.qty,
                    status="open",
                )
            )
    elif a.op == "rules":
        need(
            parent
            and all(0 <= v <= 100 for v in a.parts.values())
            and sum(a.parts.values()) <= 100
        )
        for key in a.parts:
            find(goals, key)
        for g in goals:
            g["rate"] = a.parts.get(g["id"], 0)
    elif a.op in ("done", "approve", "pay"):
        job = find(d["chores"], a.ref)
        need(
            job["status"] == dict(done="open", approve="done", pay="approved")[a.op]
            and (parent or a.op == "done"),
            "Check the chore status and permissions.",
            409,
        )
        job["status"] = dict(done="done", approve="approved", pay="paid")[a.op]
        if a.op == "pay":
            n = job["cents"]
            a.cents = n
            a.name = job["name"]
            if job["repeat"]:
                due = date.fromisoformat(job["due"]) + timedelta(days=job["repeat"])
                d["chores"].append(
                    dict(job, id=a.id, due=due.isoformat(), status="open")
                )
    elif a.op in ("income", "purchase"):
        need(n and label)
        if a.op == "purchase":
            need(n <= free(d), "Use available money or release a goal first.")
            d["spent"] += n
    elif a.op in ("reserve", "release", "give"):
        g = find(goals, a.ref)
        need(n > 0)
        a.name = g["name"]
        if a.op == "reserve":
            need(n <= free(d), "That exceeds your available money.")
            g["balance"] += n
        else:
            need(n <= g["balance"], "That exceeds the reserved amount.")
            g["balance"] -= n
            if a.op == "give":
                need(g["unit"] == "Give")
                g["given"] += n
                d["given"] += n
                d["spent"] += n
    else:
        need(a.op == "service" and label)
    if a.op in ("income", "pay"):
        d["received"] += n
        if a.parts or any(g["rate"] for g in goals):
            expected = {g["id"]: n * g["rate"] // 100 for g in goals if g["rate"]}
            need(a.parts == expected, "Check the current split.", 409)
            for g in goals:
                g["balance"] += expected.get(g["id"], 0)
    need(free(d) >= 0)


def stock(d, a, book, now):
    items = d["items"]
    q = a.qty
    label = a.name.strip()
    if a.op != "recipe":
        a.parts = {}
    if a.op == "recipe":
        need(label and q and a.parts and a.cents)
        for k, v in a.parts.items():
            find(items, k)
            need(0 < v <= 1000000)
        d["recipes"].append(
            dict(id=a.id, name=label, parts=a.parts, qty=q, price=a.cents)
        )
    elif a.op == "produce":
        recipe = find(d["recipes"], a.ref)
        if a.sale:
            row = find(book["rows"], a.sale)
            need(
                row["status"] == "confirmed"
                and row["kind"] == "sale"
                and a.sale not in d["links"],
                "Choose an unused confirmed sale.",
            )
            q = a.qty = row["units"]
            d["links"][a.sale] = a.id
        need(q > 0)
        a.name = recipe["name"]
        a.parts = {}
        for k, v in recipe["parts"].items():
            item = find(items, k)
            # Quantities use millionths of the chosen unit.
            amount = (v * q * 1000000 + recipe["qty"] - 1) // recipe["qty"]
            need(item["left"] >= amount, "Restock " + item["name"] + " first.")
            item["left"] -= amount
            item["used"] += amount
            a.parts[k] = amount
    elif a.op == "undo":
        need(a.sale in d["links"])
        event = find(d["events"], d["links"].pop(a.sale))
        for k, v in event["parts"].items():
            item = find(items, k)
            item["left"] += v
            item["used"] -= v
    else:
        if a.op == "buy" and not a.ref:
            need(label and a.unit.strip())
            item = dict(
                id=a.id,
                name=label,
                unit=a.unit,
                low=a.low,
                left=0,
                used=0,
                waste=0,
                cost=0,
            )
            items.append(item)
        else:
            item = find(items, a.ref)
        a.name = item["name"]
        amount = q * 1000000
        if a.op == "buy":
            check_date(a.date)
            need(q and a.date <= now)
            item["cost"] = (item["cost"] * item["left"] + a.cents * 1000000) / (
                item["left"] + amount
            )
            item["left"] += amount
        elif a.op == "count":
            item["left"] = amount
            item["low"] = a.low
        else:
            need(
                a.op in ("used", "waste") and 0 < amount <= item["left"],
                "Check the amount available.",
            )
            item["left"] -= amount
            item[a.op] += amount


def bind(api, db, auth, encode):
    @api.get("/pockets")
    async def profiles(u=Depends(auth)):
        if u["role"] == "kid":
            return [dict(id=u["id"], name=u["name"])]
        kids = await db.users.find(
            {"parent_id": u["id"], "role": "kid"},
            {"_id": 0, "id": 1, "name": 1, "username": 1, "pocket_only": 1},
        ).to_list(100)
        return [dict(id=u["id"], name="My personal money"), *kids]

    @api.post("/pockets")
    async def add(a: Child, u=Depends(auth)):
        need(
            u["role"] == "parent" and a.consent and a.name.strip(),
            "Adult consent required.",
            403,
        )
        need(await db.users.count_documents({"parent_id": u["id"]}) < 60)
        name = a.username.lower()
        need(
            not await db.users.find_one({"username": name}),
            "Choose another login.",
            409,
        )
        kid = str(uuid4())
        await db.users.insert_one(
            dict(
                id=kid,
                role="kid",
                pocket_only=True,
                name=a.name.strip(),
                parent_id=u["id"],
                username=name,
                pin_hash=encode(a.pin),
                version=0,
            )
        )
        return {"id": kid}

    async def access(kind, key, u):
        parent = u["role"] == "parent"
        owner = u["id"] if parent else u["parent_id"]
        if kind == "stock":
            b = await db.businesses.find_one({"id": key, "parent_id": owner})
            need(parent and b, "Adult access required.", 403)
            return owner, today(b)
        need(
            kind == "wallet"
            and (
                key == u["id"]
                or (
                    parent
                    and await db.users.find_one(
                        {"id": key, "parent_id": owner, "role": "kid"}
                    )
                )
            ),
            "Unknown profile.",
            403,
        )
        return owner, datetime.now(timezone.utc).date().isoformat()

    async def read(kind, key, owner):
        return await db.extras.find_one(
            {"_id": kind + ":" + key, "owner": owner}
        ) or dict(_id=kind + ":" + key, owner=owner, rev=0, events=[], **initial(kind))

    def view(d):
        return {
            **{k: v for k, v in d.items() if k not in ("_id", "owner", "events")},
            "events": d["events"][-100:],
        }

    @api.get("/extras/{kind}/{key}")
    async def load(kind: str, key: str, u=Depends(auth)):
        owner, _ = await access(kind, key, u)
        return view(await read(kind, key, owner))

    @api.post("/extras/{kind}/{key}")
    async def save(kind: str, key: str, a: Action, u=Depends(auth)):
        owner, now = await access(kind, key, u)
        d = await read(kind, key, owner)
        if any(e["id"] == a.id for e in d["events"]):
            return view(d)
        need(
            a.rev == d["rev"], "Records changed. Refresh and review before saving.", 409
        )
        need(a.rev < 2000, "Journal limit reached. Contact support before adding more.")
        need(
            all(
                len(k) <= 100 and k.replace("-", "").replace("_", "").isalnum()
                for k in a.parts
            )
        )
        if kind == "stock":
            stock(d, a, await get_book(db, key), now)
        else:
            wallet(d, a, u["role"] == "parent", now)
        d["events"].append(
            dict(a.model_dump(exclude_defaults=True), actor=u["id"], at=now)
        )
        d["rev"] += 1
        from bson import BSON

        need(len(BSON.encode(d)) < 8000000, "Journal storage limit reached.")
        try:
            if a.rev:
                result = await db.extras.replace_one(
                    {"_id": d["_id"], "owner": owner, "rev": a.rev}, d
                )
                need(result.matched_count, "Refresh and review your changes.", 409)
            else:
                await db.extras.insert_one(d)
        except DuplicateKeyError:
            raise HTTPException(409, "Refresh before saving again.")
        return view(d)

    bind_receipts(api, db, auth)


MAX_FILE = 2500000


def clean(data):
    from PIL import Image, ImageOps
    from pypdf import PdfReader

    try:
        if data.startswith(b"%PDF-"):
            reader = PdfReader(BytesIO(data), strict=True)
            need(not reader.is_encrypted and 1 <= len(reader.pages) <= 12)
            text = ""
            try:
                if len(data) < 500000:
                    text = (reader.pages[0].extract_text() or "")[:1200]
            except Exception:
                pass
            return data, "application/pdf", text
        image = Image.open(BytesIO(data), formats=["JPEG", "PNG", "WEBP"])
        need(image.width * image.height <= 20000000)
        image = ImageOps.exif_transpose(image).convert("RGB")
        image.thumbnail((2000, 2000))
        out = BytesIO()
        image.save(out, format="JPEG", quality=85)
        return out.getvalue(), "image/jpeg", ""
    except Exception:
        raise HTTPException(422, "Use a valid photo or a PDF of up to 12 pages.")


def bind_receipts(api, db, auth):
    async def scope(bid, u):
        need(
            u["role"] == "parent"
            and await db.businesses.find_one({"id": bid, "parent_id": u["id"]}),
            "Adult access required.",
            403,
        )
        return dict(bid=bid, owner=u["id"])

    @api.get("/receipts/{bid}")
    async def listing(bid: str, u=Depends(auth)):
        return await db.receipts.find(
            await scope(bid, u), {"data": 0, "owner": 0}
        ).to_list(200)

    @api.put("/receipts/{bid}/{rid}")
    async def upload(
        bid: str,
        rid: str,
        ref: str,
        request: Request,
        u=Depends(auth),
    ):
        s = await scope(bid, u)
        from urllib.parse import unquote

        supplier = unquote(request.headers.get("x-kc-supplier", ""))
        category = unquote(request.headers.get("x-kc-category", ""))
        need(len(rid) == 36 and len(supplier) <= 70 and len(category) <= 70)
        row = find((await get_book(db, bid))["rows"], ref)
        need(
            row["kind"] in ("startup", "cost", "fee") and row["status"] == "confirmed",
            "Select a confirmed expense.",
        )
        need(
            await db.receipts.count_documents(s) < 150,
            "Export and remove older files before uploading.",
        )
        data = bytearray()
        async for chunk in request.stream():
            need(len(data) + len(chunk) <= MAX_FILE, "Choose a file under 2.5 MB.", 413)
            data.extend(chunk)
        from starlette.concurrency import run_in_threadpool

        content, mime, hint = await run_in_threadpool(clean, bytes(data))
        need(len(content) <= MAX_FILE)
        from hashlib import sha256

        uid = sha256(bid.encode() + b"\0" + ref.encode() + b"\0" + content).hexdigest()
        doc = dict(
            **s,
            ref=ref,
            day=row["day"],
            cents=row["cents"],
            category=category or row.get("label") or row["kind"],
            supplier=supplier,
            mime=mime,
            data=content,
            hint=hint
        )
        await db.receipts.update_one(
            {"_id": uid, **s}, {"$setOnInsert": doc}, upsert=True
        )
        return {"ok": True}

    @api.get("/receipts/{bid}/{rid}")
    async def download(bid: str, rid: str, u=Depends(auth)):
        doc = await db.receipts.find_one(dict(await scope(bid, u), _id=rid))
        need(doc, "Receipt missing.", 404)
        return Response(
            doc["data"],
            media_type=doc["mime"],
            headers={
                "Content-Disposition": "attachment",
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
            },
        )

    @api.delete("/receipts/{bid}/{rid}")
    async def remove(bid: str, rid: str, u=Depends(auth)):
        await db.receipts.delete_one(dict(await scope(bid, u), _id=rid))
        return {"ok": True}
