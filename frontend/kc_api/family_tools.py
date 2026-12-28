"""Optional family tools. Never post an expense or deposit to a business book."""

import os
from datetime import date, datetime, timedelta, timezone
from uuid import uuid4
from bson import BSON
from typing import Annotated
from pydantic import BaseModel, ConfigDict, Field
from fastapi import Depends, HTTPException
from pymongo.errors import DuplicateKeyError
from .books import need, get_book, today
from . import slips


def stamp():
    return datetime.now(timezone.utc).isoformat()


def adult(user):
    need(user["role"] == "parent", "Ask your grown-up.", 403)


class Profile(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)
    name: str = Field(min_length=1, max_length=30)
    username: str = Field(pattern=r"^[a-zA-Z0-9_-]{3,45}$")
    pin: str = Field(pattern=r"^[0-9]{6}$")
    consent: bool


Key = Annotated[str, Field(pattern=r"^[A-Za-z0-9_:-]{1,100}$")]
Amount = Annotated[int, Field(ge=0, le=100000000)]


class Event(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)
    id: str = Field(pattern=r"^[a-f0-9-]{36}$")
    rev: Amount
    op: Key
    name: str = Field("", max_length=60)

    note: str = Field("", max_length=200)
    ref: str = Field("", max_length=100)
    kind: str = Field("", max_length=32)
    day: str = Field("", max_length=10)
    cents: Amount = 0
    qty: Amount = 0
    low: Amount = 0
    unit: str = Field("", max_length=20)
    parts: dict[Key, Amount] = Field(default_factory=dict, max_length=40)


def check_day(day):
    try:
        d = date.fromisoformat(day)
        need(day == d.isoformat() and 1900 <= d.year <= 2200)
        return d
    except ValueError:
        raise HTTPException(422, "Choose a calendar date.")


def state(key, owner, **fields):
    return {"_id": key, "owner": owner, "rev": 0, "history": [], **fields}


async def save(collection, s, user, e, apply):
    prior = next((h for h in s["history"] if h["id"] == e.id), None)
    if prior:
        need(
            prior["actor"] == user["id"] and prior["op"] == e.op,
            "Use a fresh action.",
            409,
        )
        return s
    need(s["rev"] == e.rev, "Records changed. Refresh and review first.", 409)
    need(e.rev < 4000, "Journal full. Contact support before adding more.", 409)
    h = {"id": e.id, "actor": user["id"], "at": stamp(), "op": e.op}
    apply(h)
    s["history"].append(h)
    s["rev"] += 1
    need(
        len(BSON.encode(s)) < 3_000_000,
        "This journal needs archiving before more entries.",
        409,
    )
    if e.rev == 0:
        try:
            await collection.insert_one(s.copy())
            return s
        except DuplicateKeyError:
            raise HTTPException(409, "Refresh to check the latest entry.")
    result = await collection.replace_one(
        {"_id": s["_id"], "owner": s["owner"], "rev": e.rev}, s
    )
    need(result.matched_count, "Refresh to check the latest entry.", 409)
    return s


def wallet(key, owner):
    return state(
        key, owner, received=0, spent=0, given=0, free=0, jars={}, chores={}, rules={}
    )


def allocate(amount, rules):
    return {k: amount * v // 100 for k, v in rules.items() if amount * v >= 100}


def personal(s, u, e, h):
    jars = s["jars"]
    jar = jars.get(e.ref)
    tasks = s["chores"]
    task = tasks.get(e.ref)
    now = h["at"][:10]
    op = e.op
    h.update(name=e.name, note=e.note, ref=e.ref)
    if op == "jar":
        need(
            e.name
            and e.kind
            in ["Save", "Spend", "Give", "Reinvest", "Tax reserve", "Emergency"]
            and len(jars) < 40
        )
        need(
            all(x["name"].casefold() != e.name.casefold() for x in jars.values()),
            "Choose a different name.",
        )
        jars[e.id] = dict(name=e.name, kind=e.kind, target=e.cents, balance=0, given=0)
        h.update(target=e.cents, kind=e.kind)
    elif op == "rules":
        adult(u)
        need(
            set(e.parts) <= jars.keys() and sum(e.parts.values()) <= 100,
            "Use at most 100%.",
        )
        s["rules"] = {k: v for k, v in e.parts.items() if v}
        h["parts"] = s["rules"]
    elif op == "service":
        need(e.name)
        need(not e.ref or (jar and jar["kind"] == "Give"))
    elif op == "chore":
        adult(u)
        need(
            e.name
            and e.kind in ["Once", "Daily", "Weekly", "Monthly"]
            and len(tasks) < 1000
        )
        if e.day:
            check_day(e.day)
        tasks[e.id] = dict(
            name=e.name,
            description=e.note,
            due=e.day,
            repeat=e.kind,
            cents=e.cents,
            status="Open",
        )
        h.update(chore=tasks[e.id].copy())
    elif op in ["done", "approve", "reopen", "stop"]:
        need(task)
        if op != "done":
            adult(u)
        if op == "stop":
            task["repeat"] = "Once"
        elif op == "done":
            need(task["status"] == "Open")
            task["status"] = "For review"
        elif op == "reopen":
            need(task["status"] == "For review")
            task["status"] = "Open"
        else:
            need(task["status"] == "For review")
            task["status"] = "Approved"
    elif op in ["pay", "receive"]:
        if op == "pay":
            adult(u)
            need(
                task and task["status"] == "Approved",
                "Only approved unpaid chores can be paid.",
            )
            amount = task["cents"]
            task["status"] = "Paid" if amount else "Finished"
            h["name"] = task["name"]
            repeat = task["repeat"]
            if repeat != "Once":
                need(len(tasks) < 1000, "Stop recurrence first.")
                due = check_day(task["due"] or now)
                if repeat == "Monthly":
                    import calendar

                    y, m = due.year + due.month // 12, due.month % 12 + 1
                    due = date(y, m, min(due.day, calendar.monthrange(y, m)[1]))
                else:
                    due += timedelta(days=7 if repeat == "Weekly" else 1)
                tasks[e.id] = {**task, "due": due.isoformat(), "status": "Open"}
        else:
            need(
                e.kind in ["Allowance", "Birthday", "Gift", "Reward", "Other"]
                and e.cents
            )
            amount = e.cents
            h["kind"] = e.kind
        parts = allocate(amount, s["rules"])
        need(e.parts == parts, "Review the current split first.", 409)
        s["received"] += amount
        s["free"] += amount - sum(parts.values())
        h.update(cents=amount, parts=parts)
        for key, value in parts.items():
            jars[key]["balance"] += value
    elif op in ["reserve", "release", "spend", "give"]:
        need(e.cents and (jar or (not e.ref and op in ["spend", "give"])))
        if op == "reserve":
            need(s["free"] >= e.cents, "That is more than the money available.")
            s["free"] -= e.cents
            jar["balance"] += e.cents
        else:
            if jar:
                need(jar["balance"] >= e.cents, "Check this jar's balance.")
                jar["balance"] -= e.cents
            else:
                need(s["free"] >= e.cents, "Check your available balance.")
                s["free"] -= e.cents
            if op == "release":
                s["free"] += e.cents
            if op == "spend":
                s["spent"] += e.cents
            if op == "give":
                s["given"] += e.cents
                if jar:
                    jar["given"] += e.cents
        h.update(cents=e.cents)
    else:
        raise HTTPException(422, "Unknown personal entry.")
    need(
        s["received"]
        == s["free"]
        + s["spent"]
        + s["given"]
        + sum(j["balance"] for j in jars.values())
    )


def inventory(s, e, h, book, now):
    items = s["items"]
    item = items.get(e.ref)
    h.update(ref=e.ref, qty=e.qty, note=e.note, name=e.name, day=e.day or now)
    need(check_day(h["day"]) <= check_day(now), "Use a purchase date up to today.")

    def take(i, n, waste=False):
        need(0 < n <= i["left"], "Check your stock before using that much.")
        i["value"] = (i["value"] * (i["left"] - n) + i["left"] // 2) // i["left"]
        i["left"] -= n
        i["waste" if waste else "used"] += n

    if e.op == "buy":
        if not e.ref:
            need(e.name and e.unit and len(items) < 150)
            need(
                all(i["name"].casefold() != e.name.casefold() for i in items.values()),
                "Use Restock for that item.",
            )
            item = items[e.id] = dict(
                name=e.name,
                unit=e.unit,
                low=e.low,
                left=0,
                bought=0,
                value=0,
                used=0,
                waste=0,
            )
            h["ref"] = e.id
        need(item and e.qty > 0)
        item["bought"] += e.qty
        item["left"] += e.qty
        item["value"] += e.cents * 1000
        item["last"] = dict(qty=e.qty, cents=e.cents, supplier=e.note, day=h["day"])
        h.update(cents=e.cents, unit=item["unit"], low=item["low"])
    elif e.op == "count":
        need(item and e.note, "Explain the correction.")
        h.update(before=item.copy(), low=e.low)
        if not item["left"]:
            item["value"] = e.qty * item["last"]["cents"] * 1000 // item["last"]["qty"]
        else:
            item["value"] = item["value"] * e.qty // item["left"]
        item.update(left=e.qty, low=e.low)
    elif e.op in ["use", "waste", "damage"]:
        need(item)
        take(item, e.qty, e.op != "use")
    elif e.op == "recipe":
        need(
            e.name
            and 0 < e.qty <= 10000
            and e.parts
            and set(e.parts) <= items.keys()
            and min(e.parts.values()) > 0
            and len(s["recipes"]) < 100
        )
        s["recipes"][e.id] = dict(
            name=e.name, yieldCount=e.qty, price=e.cents, parts=e.parts
        )
        h.update(recipe=s["recipes"][e.id])
    elif e.op == "sale":
        recipe = s["recipes"].get(e.ref)
        row = next(
            (
                x
                for x in book["rows"]
                if x["id"] == e.note
                and x["status"] == "confirmed"
                and x["kind"] == "sale"
            ),
            None,
        )
        need(row and recipe and row["units"] > 0)
        need(
            not any(x.get("sale") == row["id"] for x in s["history"]),
            "Stock already applied.",
        )
        h.update(sale=row["id"], qty=row["units"], name=recipe["name"], parts={})
        for k, n in recipe["parts"].items():
            amount = (n * row["units"] + recipe["yieldCount"] - 1) // recipe[
                "yieldCount"
            ]
            take(items[k], amount)
            h["parts"][k] = amount
    else:
        raise HTTPException(422, "Unknown stock entry.")


def bind(api, db, auth, hash_secret):
    @api.get("/pockets")
    async def profiles(u=Depends(auth)):
        where = {"parent_id": u["id"]} if u["role"] == "parent" else {"id": u["id"]}
        return await db.users.find(
            {**where, "role": "kid"}, {"_id": 0, "id": 1, "name": 1, "username": 1}
        ).to_list(500)

    @api.post("/pockets")
    async def create_child(body: Profile, u=Depends(auth)):
        adult(u)
        need(body.consent and body.name)
        username = body.username.lower()
        need(
            not await db.users.find_one({"username": username}),
            "That login is taken.",
            409,
        )
        key = str(uuid4())
        await db.users.insert_one(
            dict(
                id=key,
                role="kid",
                parent_id=u["id"],
                name=body.name,
                username=username,
                pin_hash=hash_secret(body.pin),
                created_at=stamp(),
            )
        )
        return {"id": key}

    async def mine(kid: str, u=Depends(auth)):
        where = {"parent_id": u["id"]} if u["role"] == "parent" else {"id": u["id"]}
        child = await db.users.find_one({"$and": [where, {"role": "kid", "id": kid}]})
        need(child, "Unknown profile", 404)
        owner = child["parent_id"]
        s = await db.pockets.find_one({"_id": kid, "owner": owner})
        return u, s or wallet(kid, owner)

    @api.get("/pockets/{kid}")
    async def pocket(ctx=Depends(mine)):
        return ctx[1]

    @api.post("/pockets/{kid}")
    async def journal(e: Event, ctx=Depends(mine)):
        u, s = ctx
        return await save(db.pockets, s, u, e, lambda h: personal(s, u, e, h))

    async def business(bid: str, u=Depends(auth)):
        adult(u)
        b = await db.businesses.find_one({"id": bid, "parent_id": u["id"]})
        need(b, "Unknown business", 404)
        return b, u

    async def stock(ctx=Depends(business)):
        b, u = ctx
        s = await db.inventory.find_one({"_id": b["id"], "owner": u["id"]})
        return b, u, s or state(b["id"], u["id"], items={}, recipes={})

    @api.get("/stock/{bid}")
    async def warehouse(ctx=Depends(stock)):
        return ctx[2]

    @api.post("/stock/{bid}")
    async def move(e: Event, ctx=Depends(stock)):
        b, u, s = ctx
        book = await get_book(db, b["id"]) if e.op == "sale" else None
        return await save(
            db.inventory, s, u, e, lambda h: inventory(s, e, h, book, today(b))
        )

    slips.bind(api, db, business)
    disabled = {
        x.strip().lower() for x in os.getenv("REACT_APP_DISABLED_TOOLS", "").split(",")
    }
    paths = {
        "personal": "/api/pockets",
        "inventory": "/api/stock/",
        "receipts": "/api/receipts/",
    }
    api.routes = [
        r
        for r in api.routes
        if not any(
            name in disabled and r.path.startswith(path) for name, path in paths.items()
        )
    ]
