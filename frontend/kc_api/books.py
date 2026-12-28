"""Small-business cash journals. A revision check makes review and linked changes atomic."""

from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo
from typing import Literal
from pydantic import BaseModel, Field, ConfigDict
from fastapi import HTTPException, Depends
from pymongo.errors import DuplicateKeyError
import os
import json
from pathlib import Path

LIBRARY = {
    x["id"]: x
    for x in json.loads(
        (Path(__file__).resolve().parents[1] / "src/studio/library.json").read_text(
            encoding="utf-8"
        )
    )
}

GROW = int(os.getenv("GROW_THRESHOLD_CENTS", "10000"))
SCALE = int(os.getenv("SCALE_THRESHOLD_CENTS", "100000"))
PRICES = [
    0,
    int(os.getenv("GROW_PRICE_CENTS", "900")),
    int(os.getenv("SCALE_PRICE_CENTS", "3900")),
]
EXPENSES = {"cost", "startup", "fee"}
SKILLS = [
    "profit",
    "paid",
    "loss",
    "save",
    "supplier",
    "setup",
    "price",
    "return",
    "capacity",
    "helper",
    "slow",
    "constraint",
]


def need(ok, detail="Check the amount and date.", status=422):
    if not ok:
        raise HTTPException(status, detail)


def today(b, now=None):
    return (
        (now or datetime.now(timezone.utc))
        .astimezone(ZoneInfo(b.get("zone", "UTC")))
        .date()
        .isoformat()
    )


def summary(rows):
    paid = cost = fees = units = refund = owed = reserved = 0
    sales = set()
    for r in rows:
        if r["status"] != "confirmed":
            continue
        k, v = r["kind"], r["cents"]
        if k == "sale":
            paid += v
            units += r["units"]
            sales.add(r["day"])
            fees += r.get("fee", 0)
        if k == "fee":
            fees += v
        if k in ("cost", "startup"):
            cost += v
        if k == "refund":
            refund += v
        if k == "owed":
            owed += v
        if k == "allocation":
            reserved += r["parts"][0]
        if k == "save":
            reserved += v
    return dict(
        paid=paid,
        cost=cost + fees,
        fees=fees,
        refund=refund,
        units=units,
        kept=paid - refund - cost - fees,
        owed=owed,
        saved=reserved,
        days=len(sales),
    )


def totals(book, key):
    return summary([x for x in book["rows"] if x["day"].startswith(key)])


def next_month(month):
    y, m = map(int, month.split("-"))
    return f"{y+(m==12):04}-{m%12+1:02}"


def eligible(book):
    data = {k: totals(book, k) for k in book["months"]}
    grow = any(m["kept"] >= GROW and m["days"] >= 3 for m in data.values())
    if not grow:
        return 0
    consecutive = any(
        v["kept"] >= SCALE and data.get(next_month(k), {}).get("kept", -1) >= SCALE
        for k, v in data.items()
    )
    return (
        2
        if consecutive
        and any(
            t.get("result") and t.get("comparable") and not t.get("stale")
            for t in book["trials"]
        )
        else 1
    )


def diagnostic(s, closed, goal):
    gap = goal - s["kept"]
    if not closed:
        q = "Have you listed every cost, even if it was zero?"
    elif s["kept"] < 0:
        q = "You spent more than you got. Which cost could you check?"
    elif not s["paid"]:
        q = "Was a job finished but still unpaid?"
    elif s["kept"] == 0:
        q = "You broke even. What does one more item cost?"
    elif gap > 0:
        q = "Can you find a second price for the same supplies, including delivery?"
    else:
        q = "What helped this time? Try it on another day."
    return dict(
        question=q,
        amounts=s,
        gap=gap,
        review="Compare the next full day with similar work and hours.",
    )


class DayLine(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid", str_strip_whitespace=True)
    kind: Literal["sale", "cost"]
    label: str = Field(min_length=1, max_length=80)
    price: int = Field(gt=0, le=100000000)
    units: int = Field(1, ge=1, le=100000)


class Action(BaseModel):
    track: Literal["base", "young", "advanced"] = "base"
    answers: list[str] = Field(default_factory=list, max_length=2)
    revision: int | None = Field(None, ge=0)
    lines: list[DayLine] = Field(default_factory=list, max_length=80)
    zero: bool = False
    model_config = ConfigDict(extra="forbid", strict=True)
    id: str = Field(pattern=r"^[a-zA-Z0-9_-]{8,80}$")
    op: Literal[
        "record",
        "allocate",
        "basis",
        "lesson",
        "badge",
        "tour",
        "entry",
        "approve",
        "approve_day",
        "void",
        "day",
        "month",
        "goal",
        "skill",
        "mark",
        "plan",
        "result",
        "save_tool",
        "match",
    ]
    kind: Literal[
        "sale", "cost", "startup", "fee", "refund", "save", "owed", "tax", "funding"
    ] = "sale"
    cents: int = Field(0, ge=0, le=100000000)
    units: int = Field(1, ge=1, le=100000)
    match_id: str = Field("", max_length=100)
    day: str = ""
    ref: str = Field("", max_length=100)
    choice: str = Field("", max_length=50)
    fee: int = Field(0, ge=0, le=100000000)
    comparable: bool = False
    values: list[int] = Field(default_factory=list, max_length=10)


def new_book(bid):
    return dict(
        _id=bid,
        rev=0,
        rows=[],
        closed=[],
        months=[],
        skills={},
        goal=0,
        trials=[],
        history=[],
        tools=[],
    )


async def get_book(db, bid):
    return await db.books.find_one({"_id": bid}) or new_book(bid)


async def change(db, bid, event, actor, apply, initial_goal=0):
    for _ in range(8):
        book = await get_book(db, bid)
        if any(x["event"] == event for x in book["history"]):
            return
        old = book["rev"]
        if not old:
            book["goal"] = initial_goal
        audit = dict(
            event=event, actor=actor, at=datetime.now(timezone.utc).isoformat()
        )
        apply(book, audit)
        book["history"].append(audit)
        book["rev"] += 1
        try:
            if not old:
                await db.books.insert_one(book)
                return
            if (
                await db.books.replace_one({"_id": bid, "rev": old}, book)
            ).matched_count:
                return
        except DuplicateKeyError:
            pass
    raise HTTPException(409, "Records changed. Please try again.")


def reopen(b, day):
    if day in b.get("pair", []):
        b["pair"] = []
    b["months"] = [m for m in b["months"] if m != day[:7]]
    b["closed"] = [d for d in b["closed"] if d != day]
    for t in b["trials"]:
        if day in [t["day"], t.get("end")]:
            t["stale"] = True


def editable(rows, user):
    # Never replace linked sales, Stripe entries or advanced ledger items.
    linked = {r.get("ref") for r in rows if r["status"] != "void"}
    return {
        r["id"]
        for r in rows
        if r["source"] == "manual"
        and r["kind"] in ("sale", "cost")
        and r["status"] in ("draft", "confirmed")
        and not r.get("ref")
        and r["id"] not in linked
        and not r.get("fee")
        and r["cents"] % r["units"] == 0
        and (r["kind"] == "sale" or r["units"] == 1)
        and (
            user["role"] == "parent"
            or (r["status"] == "draft" and r.get("actor") == user["id"])
        )
    }


def record(b, audit, a, user, day):
    need(
        a.revision == b["rev"],
        "This book changed. Reopen the day to review the latest numbers.",
        409,
    )
    adult = user["role"] == "parent"
    ids = editable(b["rows"], user)
    old = [r for r in b["rows"] if r["day"] == day and r["id"] in ids]
    fixed = [r for r in b["rows"] if r["day"] == day and r["id"] not in ids]
    need(adult or a.lines, "Add a sale or an expense.")
    need(
        not any(r["status"] in ("check", "disputed", "draft") for r in fixed),
        "Review outstanding payments first.",
    )
    need(all(x.kind == "sale" or x.units == 1 for x in a.lines))
    need(sum(x.price * x.units for x in a.lines) <= 100000000, "Check the day total.")
    has_cost = bool(summary(fixed)["cost"] or any(x.kind == "cost" for x in a.lines))
    need(a.zero != has_cost, "Confirm whether there were expenses.")
    audit.update(period=day, replaced=[r["id"] for r in old], zero=a.zero)
    for r in old:
        r.update(status="void", replaced_by=a.id)
    for i, line in enumerate(a.lines):
        b["rows"].append(
            dict(
                id=f"{a.id}:{i}",
                batch=a.id,
                actor=user["id"],
                at=audit["at"],
                day=day,
                kind=line.kind,
                label=line.label,
                price=line.price,
                units=line.units,
                cents=line.price * line.units,
                source="manual",
                ref="",
                status="confirmed" if adult else "draft",
            )
        )
    reopen(b, day)
    if adult:
        b["closed"].append(day)


def available(rows, include_funding=False):
    # Reserve child proposals until a parent decides. A correction can create a
    # shortfall, but cannot stop the family recording a real loss or refund.
    balance = summary(rows)["kept"]
    for r in rows:
        if r["status"] in ("draft", "confirmed") and r["kind"] in (
            "save",
            "allocation",
        ):
            balance -= r["cents"]
        if include_funding and r["status"] == "confirmed" and r["kind"] == "funding":
            balance += r["cents"]
    return balance


def study(progress, a, now):
    lesson = LIBRARY.get(a.choice)
    need(lesson and a.answers and a.ref in ("practice", "prove", "finish"))
    lesson = lesson.get(a.track, lesson)
    checks = [lesson["practice"], lesson["prove"]]
    need(len(a.answers) == (1 if a.ref == "practice" else 2))
    need(all(ans in task[1:] for task, ans in zip(checks, a.answers)))
    good = all(ans == task[1] for task, ans in zip(checks, a.answers))
    item = progress.setdefault(a.choice, {"misses": 0})
    if a.ref == "finish":
        need(
            good and item.get("proved") and a.track == item.get("track"),
            "Try both examples first.",
        )
        item["completed"] = now
    elif good and a.ref == "prove":
        item["proved"] = True
        item["track"] = a.track
        item["practice"] = False
    elif not good:
        item["misses"] += 1
        item["practice"] = True


def edit(b, audit, a, user, now, tier):
    parent = user["role"] == "parent"
    need(
        parent
        or a.op
        in ["entry", "skill", "mark", "record", "tour", "lesson", "allocate", "badge"],
        "Ask your grown-up to review this.",
        403,
    )
    day = a.day or now
    try:
        valid = date.fromisoformat(day).isoformat() == day and day <= now
    except ValueError:
        valid = False
    need(valid)
    audit.update(op=a.op, ref=a.ref)
    rows = b["rows"]
    ref = next((x for x in rows if x["id"] == a.ref), None)
    if a.op == "lesson":
        study(b.setdefault("learning", {}).setdefault(user["id"], {}), a, now)
        audit.update(lesson=a.choice)
    elif a.op == "basis":
        need(
            ref
            and ref["kind"] == "sale"
            and ref["status"] == "confirmed"
            and ref.get("price")
            and a.revision == b["rev"],
            "Check the sale first.",
        )
        audit.update(before=ref.get("unit_cost"), unit_cost=a.cents)
        ref["unit_cost"] = a.cents
    elif a.op == "badge":
        if a.choice == "report":
            need(b["closed"] or any(r["status"] == "confirmed" for r in rows))
        else:
            need(a.choice == "calculator" and len(a.values) == 4)
            price, cost, fixed, count = a.values
            need(
                0 <= cost < price <= 100000000
                and 0 < fixed <= 200000000
                and count == (fixed + price - cost - 1) // (price - cost)
            )
        b.setdefault("badges", {}).setdefault(user["id"], {})[a.choice] = now
        audit.update(badge=a.choice)
    elif a.op == "allocate":
        need(a.revision == b["rev"], "Refresh before splitting funds.", 409)
        need(len(a.values) == 5 and all(0 <= n <= 100000000 for n in a.values))
        amount = sum(a.values)
        need(0 < amount <= available(rows), "Check available profit first.")
        rows.append(
            dict(
                id=a.id,
                actor=user["id"],
                at=audit["at"],
                day=now,
                kind="allocation",
                parts=a.values,
                cents=amount,
                units=1,
                source="manual",
                ref="",
                status="confirmed" if parent else "draft",
            )
        )
    elif a.op == "record":
        record(b, audit, a, user, day)
    elif a.op == "tour":
        need(a.choice in ("complete", "skipped"))
        b.setdefault("tours", {})[user["id"]] = a.choice
    elif a.op == "entry":
        if a.kind == "save":
            need(a.cents <= available(rows, True), "This exceeds unassigned cash.")
        need(a.cents > 0 and (parent or a.kind in ["cost", "sale", "owed"]))
        if a.kind == "refund":
            need(
                ref
                and ref["kind"] == "sale"
                and ref["status"] == "confirmed"
                and day >= ref["day"],
                "Choose a confirmed sale.",
            )
            used = sum(
                x["cents"]
                for x in rows
                if x.get("ref") == a.ref
                and x["kind"] == "refund"
                and x["status"] == "confirmed"
            )
            need(used + a.cents <= ref["cents"], "Refund exceeds the sale.")
        elif a.ref:
            need(
                parent
                and ref
                and ref["kind"] == "owed"
                and ref["status"] == "confirmed"
                and a.kind == "sale"
                and ref["cents"] == a.cents
                and day >= ref["day"]
            )
            ref["status"] = "settled"
            reopen(b, ref["day"])
        rows.append(
            dict(
                id=a.id,
                actor=user["id"],
                at=audit["at"],
                kind=a.kind,
                cents=a.cents,
                units=a.units,
                day=day,
                ref=a.ref,
                source="manual",
                status="confirmed" if parent else "draft",
            )
        )
        reopen(b, day)
    elif a.op == "approve_day":
        need(
            a.revision == b["rev"],
            "The day changed. Check the latest amounts first.",
            409,
        )
        group = [x for x in rows if x["day"] == day]
        drafts = [x for x in group if x["status"] == "draft" and x.get("batch")]
        need(
            drafts
            and all(
                x["kind"] in ("sale", "cost")
                and x["source"] == "manual"
                and not x.get("ref")
                for x in drafts
            ),
            "This day has already been checked.",
            409,
        )
        # The exact reviewed rows keep their identity and receipt/stock references.
        audit.update(period=day, approved=[x["id"] for x in drafts])
        for x in drafts:
            x.update(
                status="confirmed", reviewed_by=user["id"], reviewed_at=audit["at"]
            )
        reopen(b, day)
        if not any(x["status"] in ("draft", "check", "disputed") for x in group):
            b["closed"].append(day)
    elif a.op in ("approve", "void", "match"):
        need(
            ref and ref["status"] in ("draft", "confirmed", "check"),
            "Already reviewed.",
            409,
        )
        need(
            not (ref.get("batch") and ref["status"] == "draft"),
            "Check the whole day together or edit the day.",
            409,
        )
        if a.op == "void":
            need(
                ref["source"] == "manual"
                and not any(
                    x.get("ref") == ref["id"] and x["status"] != "void" for x in rows
                ),
                "Reverse linked items first.",
            )
            ref["status"] = "void"
            for x in rows:
                if x["id"] == ref["ref"] and x["kind"] == "owed":
                    x["status"] = "confirmed"
                    reopen(b, x["day"])
        else:
            need(ref["status"] in ("draft", "check"))
            if ref["source"] == "stripe":
                need(
                    a.choice == "fees_checked" and a.fee <= ref["cents"],
                    "Confirm the actual fee.",
                )
                ref["fee"] = a.fee
                if a.op == "match":
                    other = next((x for x in rows if x["id"] == a.match_id), None)
                    need(
                        other
                        and other["source"] == "manual"
                        and other["status"] == "confirmed"
                        and other["kind"] == "sale"
                        and other["cents"] == ref["cents"]
                        and not any(x.get("ref") == other["id"] for x in rows)
                    )
                    other["status"] = "matched"
                    other["ref"] = ref["id"]
                    reopen(b, other["day"])
            else:
                need(a.op == "approve")
            if ref["kind"] == "allocation":
                need(
                    available(rows) >= 0,
                    "Funds changed. Void the proposal and split again.",
                )
            ref["status"] = "confirmed"
        ref["reviewed_by"] = user["id"]
        if ref["kind"] != "allocation":
            reopen(b, ref["day"])
    elif a.op in ("day", "month"):
        key = day if a.op == "day" else day[:7]
        group = [x for x in rows if x["day"].startswith(key)]
        need(
            (group or a.op == "day")
            and all(x["status"] not in ["draft", "check", "disputed"] for x in group),
            "Review every entry first.",
        )
        if a.op == "day":
            need(
                a.choice == ("checked" if summary(group)["cost"] else "zero"),
                "Check costs first.",
            )
            if a.comparable:
                need(
                    a.ref in b["closed"]
                    and a.ref < day
                    and totals(b, a.ref)["paid"]
                    and summary(group)["paid"],
                    "Check both paid days first.",
                )
                b["pair"] = [a.ref, day]
            if key not in b["closed"]:
                b["closed"].append(key)
        else:
            need(
                key < now[:7] and all(x["day"] in b["closed"] for x in group),
                "Close all days in a finished month first.",
            )
            if key not in b["months"]:
                b["months"].append(key)
        audit.update(period=key, attestation=a.choice)
    elif a.op == "goal":
        b["goal"] = a.cents
    elif a.op == "mark":
        need(
            b["skills"].get(user["id"])
            and a.choice in ["🍋", "🌱", "🍪", "🧼", "🌻", "🎨"]
        )
        b.setdefault("marks", {})[user["id"]] = a.choice
    elif a.op == "skill":
        need(a.choice in SKILLS)
        done = b["skills"].setdefault(user["id"], [])
        if a.choice not in done:
            done.append(a.choice)
    elif a.op == "plan":
        need(
            a.choice
            in ["Compare supplies", "Test a price", "Track time", "Check demand"]
            and day in b["closed"]
        )
        need(
            tier
            or not any(not t.get("result") and not t.get("stale") for t in b["trials"]),
            "Finish your current test first.",
        )
        b["trials"].append(
            dict(day=day, id=a.id, move=a.choice, before=totals(b, day), target=a.cents)
        )
    elif a.op == "result":
        tr = next((t for t in b["trials"] if t["id"] == a.ref), None)
        need(
            tr
            and not tr.get("result")
            and not tr.get("stale")
            and day in b["closed"]
            and day > tr["day"]
            and a.choice in ["Keep", "Change", "Drop"],
            "Use a later closed day.",
        )
        tr.update(
            end=day, result=totals(b, day), decision=a.choice, comparable=a.comparable
        )
    elif a.op == "save_tool":
        need(
            a.choice in SKILLS[4:] and tier >= (1 if a.choice in SKILLS[4:8] else 2),
            "Unavailable for this household.",
            403,
        )
        width = {
            "supplier": 4,
            "setup": 3,
            "price": 3,
            "return": 2,
            "capacity": 2,
            "helper": 2,
            "slow": 9,
            "constraint": 3,
        }
        need(
            len(a.values) == width[a.choice] and all(0 <= v <= 100000 for v in a.values)
        )
        b["tools"].append(dict(tool=a.choice, values=a.values, day=day))


def bind(api, db, auth):
    async def owner(bid: str, user=Depends(auth)):
        key = "parent_id" if user["role"] == "parent" else "kid_id"
        biz = await db.businesses.find_one({"id": bid, key: user["id"]})
        need(biz, "Unknown business", 404)
        sub = await db.memberships.find_one({"_id": biz["parent_id"]}) or {}
        tier = (
            sub.get("tier", 0)
            if sub.get("until", 0) > datetime.now(timezone.utc).timestamp()
            else 0
        )
        return user, biz, tier

    @api.get("/books/{bid}")
    async def read(bid: str, ctx=Depends(owner)):
        user, biz, tier = ctx
        b = await get_book(db, bid)
        now = today(biz)
        if not b["rev"]:
            b["goal"] = (biz.get("plan") or {}).get("goal", 0)
        can_edit = editable(b["rows"], user)
        result = dict(
            today=now,
            rev=b["rev"],
            learning=b.get("learning", {}).get(user["id"], {}),
            badges=b.get("badges", {}).get(user["id"], {}),
            tour=b.get("tours", {}).get(user["id"]),
            monthly={m: totals(b, m) for m in set(x["day"][:7] for x in b["rows"])},
            rows=[dict(x, editable=x["id"] in can_edit) for x in b["rows"]],
            closed=sorted(b["closed"]),
            months=b["months"],
            goal=b["goal"],
            pair=b.get("pair", []),
            mark=b.get("marks", {}).get(user["id"]),
            trials=b["trials"],
            tools=b["tools"],
            skills=b["skills"].get(user["id"], []),
            total=summary(b["rows"]),
            daily={
                d: totals(b, d)
                for d in set(b["closed"]).union(x["day"] for x in b["rows"])
            },
            advice=diagnostic(
                totals(b, now),
                now in b["closed"],
                next(
                    (
                        t["target"]
                        for t in reversed(b["trials"])
                        if not t.get("stale") and not t.get("result")
                    ),
                    0,
                ),
            ),
        )
        if user["role"] == "parent":
            result.update(
                history=b["history"],
                tier=tier,
                eligible=eligible(b),
                prices=PRICES,
                thresholds=[GROW, SCALE],
                hasSkill=any(b["skills"].values()),
                child_learning=b.get("learning", {}).get(biz.get("kid_id"), {}),
                child_badges=b.get("badges", {}).get(biz.get("kid_id"), {}),
                child_skills=len(b["skills"].get(biz.get("kid_id"), [])),
            )
        else:
            result["rows"] = [
                {
                    k: x[k]
                    for k in (
                        "day",
                        "kind",
                        "status",
                        "cents",
                        "units",
                        "label",
                        "unit_cost",
                        "parts",
                        "price",
                        "fee",
                        "editable",
                    )
                    if k in x
                }
                | {"day_entry": bool(x.get("batch"))}
                for x in result["rows"]
            ]
            result["tools"] = []
        return result

    @api.post("/books/{bid}")
    async def post(bid: str, a: Action, ctx=Depends(owner)):
        user, biz, tier = ctx
        await change(
            db,
            bid,
            a.id,
            user["id"],
            lambda b, h: edit(b, h, a, user, today(biz), tier),
            initial_goal=(biz.get("plan") or {}).get("goal", 0),
        )
        return {"ok": True}
