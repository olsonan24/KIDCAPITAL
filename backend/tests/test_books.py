"""Money and family access tests. Only synthetic collections are used."""

import asyncio
from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4
import sys
from pathlib import Path
import pytest
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from mongomock_motor import AsyncMongoMockClient
from pydantic import ValidationError

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import books
import payments

P = {"id": "p", "role": "parent"}
K = {"id": "k", "role": "kid"}
NOW = "2026-12-20"


def act(b, op="entry", user=P, tier=0, **kw):
    a = books.Action(op=op, id=uuid4().hex, **kw)
    books.edit(b, {"at": NOW}, a, user, NOW, tier)
    return a.id


def month(b, key, amount, count=3):
    for i in range(count):
        day = f"{key}-{i+1:02d}"
        act(b, cents=amount - count + 1 if not i else 1, day=day)
        act(b, "day", choice="zero", day=day)
    act(b, "month", day=day)


@pytest.mark.parametrize(
    "kept,days,level", [(9999, 3, 0), (10000, 2, 0), (10000, 3, 1)]
)
def test_invitation(kept, days, level):
    b = books.new_book("b")
    month(b, "2025-12", kept, days)
    assert books.eligible(b) == level


@pytest.mark.parametrize(
    "other,amount,comparable,level",
    [
        ("2026-01", 99999, True, 1),
        ("2026-01", 100000, True, 2),
        ("2026-02", 100000, True, 1),
        ("2026-01", 100000, False, 1),
    ],
)
def test_earned_and_late_correction(other, amount, comparable, level):
    b = books.new_book("b")
    month(b, "2025-12", 100000)
    trial = act(b, "plan", choice="Compare supplies", day="2025-12-01", cents=99999)
    month(b, other, amount)
    assert books.eligible(b) == 1
    act(
        b,
        "result",
        day=other + "-01",
        ref=trial,
        comparable=comparable,
        choice="Change",
    )
    assert books.eligible(b) == level
    assert b["trials"][0]["target"] == 99999
    act(b, "void", ref=b["rows"][0]["id"])
    assert books.eligible(b) == 1 and b["trials"][0]["stale"]
    assert "2025-12" not in b["months"]


def test_timezone():
    t = datetime(2026, 3, 1, 0, 5, tzinfo=timezone.utc)
    assert books.today({"zone": "America/Denver"}, t) == "2026-02-28"
    assert books.today({"zone": "UTC"}, t) == "2026-03-01"


def test_missing_zero_loss_and_tie():
    b = books.new_book("b")
    act(b, cents=3000, user=K)
    assert books.totals(b, NOW)["paid"] == 0
    with pytest.raises(HTTPException):
        act(b, "day", choice="zero")
    act(b, "approve", ref=b["rows"][0]["id"])
    with pytest.raises(HTTPException):
        act(b, "day")
    act(b, "day", choice="zero")
    act(b, kind="startup", cents=3000)
    s = books.totals(b, NOW)
    assert s["kept"] == 0 and not b["closed"]
    assert "every cost" in books.diagnostic(s, False, 1)["question"]
    assert "broke even" in books.diagnostic(s, True, 1)["question"]
    act(b, kind="fee", cents=300)
    s = books.totals(b, NOW)
    assert s["kept"] == -300
    assert "spent more" in books.diagnostic(s, True, 1)["question"]
    assert "unpaid" in books.diagnostic(books.summary([]), True, 1)["question"]


def test_outflows_and_owed():
    b = books.new_book("b")
    for k in ["funding", "tax", "save"]:
        act(b, kind=k, cents=100)
    owed = act(b, kind="owed", cents=500)
    assert books.totals(b, NOW)["kept"] == 0
    sale = act(b, ref=owed, cents=500)
    assert books.totals(b, NOW)["owed"] == 0
    act(b, kind="refund", ref=sale, cents=150)
    with pytest.raises(HTTPException):
        act(b, kind="refund", ref=sale, cents=351)
    assert books.totals(b, NOW)["kept"] == 350
    with pytest.raises(HTTPException):
        act(b, "void", ref=sale)
    assert payments.cents(1.005) == 101


@pytest.mark.parametrize("x", [1.25, "1", True, -1])
def test_exact_cents(x):
    with pytest.raises(ValidationError):
        books.Action(id="example01", op="entry", cents=x)


def test_roles_and_concurrent_review():
    db = AsyncMongoMockClient().test

    async def seed():
        await db.businesses.insert_one({"id": "b", "kid_id": "k", "parent_id": "p"})
        await db.businesses.insert_one(
            {"id": "s", "kid_id": "sibling", "parent_id": "p"}
        )

    asyncio.run(seed())
    app = FastAPI()
    user = dict(K)

    async def auth():
        return user

    books.bind(app, db, auth)
    c = TestClient(app)
    assert c.get("/books/s").status_code == 404
    body = dict(id="entry001", op="entry", cents=500)
    assert c.post("/books/s", json=body).status_code == 404
    for i in range(2):
        assert c.post("/books/b", json=body).is_success
    result = c.get("/books/b").json()
    assert len(result["rows"]) == 1 and "actor" not in result["rows"][0]
    assert not {"eligible", "tier", "prices", "history"}.intersection(result)
    approve = dict(id="approval01", op="approve", ref="entry001")
    assert c.post("/books/b", json=approve).status_code == 403
    user.update(P, id="stranger")
    assert c.get("/books/b").status_code == 404
    user.update(P)
    assert c.post("/books/b", json=approve).is_success
    assert c.post("/books/b", json=approve).is_success
    assert c.get("/books/b").json()["total"]["kept"] == 500
    assert (
        c.post(
            "/books/b",
            json=dict(
                id="tool0001", op="save_tool", choice="supplier", values=[1, 2, 3, 4]
            ),
        ).status_code
        == 403
    )


def test_weekly_payment_replayed_reconciled_and_refunded():
    async def run():
        db = AsyncMongoMockClient().test
        await db.payment_transactions.insert_one(
            dict(
                id="t",
                session_id="sess",
                business_id="b",
                amount=5,
                subscription_id="s",
            )
        )
        await db.businesses.insert_one({"id": "b"})
        await db.subscriptions.insert_one({"id": "s", "status": "pending"})
        for i in range(2):
            await db.routes.insert_one(
                {"business_id": "b", "completed": True, "weekly_price": 5}
            )
        charge = {"created": 1766793600, "paid": True, "amount_captured": 500}
        s = dict(
            id="sess",
            currency="usd",
            amount_total=500,
            payment_status="unpaid",
            payment_intent={"id": "pi", "latest_charge": charge},
        )
        await payments.settle(db, s)
        assert (await books.get_book(db, "b"))["rows"] == []
        s["payment_status"] = "paid"
        await asyncio.gather(*(payments.settle(db, s) for i in range(4)))
        b = await books.get_book(db, "b")
        assert len(b["rows"]) == 1 and books.summary(b["rows"])["paid"] == 0
        manual = act(b, cents=500)
        act(
            b,
            "match",
            ref="stripe_sess",
            match_id=manual,
            fee=25,
            choice="fees_checked",
        )
        await db.books.replace_one({"_id": "b"}, b)
        assert books.summary(b["rows"])["kept"] == 475
        obj = dict(
            id="re_test",
            created=1766893600,
            status="succeeded",
            payment_intent="pi",
            amount=100,
        )
        for kind in ["refund.created", "refund.updated"]:
            await payments.reversal(db, dict(type=kind, data={"object": obj}))
        assert books.summary((await books.get_book(db, "b"))["rows"])["kept"] == 375
        for typ, status in [("closed", "won"), ("created", "needs_response")]:
            obj.update(id="dp_test", status=status)
            await payments.reversal(
                db, dict(id=typ, type="charge.dispute." + typ, data={"object": obj})
            )
        assert books.summary((await books.get_book(db, "b"))["rows"])["kept"] == 375

    asyncio.run(run())


def test_plan_replay_failed_renewal_and_cancel(monkeypatch):
    monkeypatch.setenv("STRIPE_API_KEY", "sk_test_simulated")
    monkeypatch.setenv("GROW_TEST_PRICE", "price_9")
    monkeypatch.setenv("SCALE_TEST_PRICE", "price_39")

    async def run():
        db = AsyncMongoMockClient().test
        await db.memberships.insert_one(dict(_id="p", until=0, customer="cus"))
        sub = dict(
            id="s", customer="cus", metadata={"kind": "household"}, status="active"
        )
        inv = dict(
            customer="cus",
            status="paid",
            currency="usd",
            parent={"subscription_details": {"subscription": "s"}},
            amount_paid=3900,
            lines={
                "data": [
                    {
                        "period": {"end": 500},
                        "pricing": {"price_details": {"price": "price_39"}},
                    }
                ]
            },
        )
        for cls, record in [
            (payments.stripe.Invoice, inv),
            (payments.stripe.Subscription, sub),
        ]:
            monkeypatch.setattr(
                cls,
                "retrieve_async",
                AsyncMock(
                    return_value=SimpleNamespace(to_dict=lambda record=record: record)
                ),
            )

        async def send(name):
            await payments.plan_event(
                db, dict(type=name, data={"object": {"id": "s", "customer": "cus"}})
            )

        await send("invoice.paid")
        await send("invoice.paid")
        inv["lines"]["data"][0].update(
            period={"end": 450}, pricing={"price_details": {"price": "price_9"}}
        )
        await send("invoice.paid")
        await send("invoice.payment_failed")
        sub.update(cancel_at_period_end=True, status="canceled")
        await send("customer.subscription.deleted")
        m = await db.memberships.find_one({})
        assert (
            m["tier"] == 2
            and m["until"] == 500
            and m["ending"]
            and m["state"] == "canceled"
        )

    asyncio.run(run())


def test_provider_default_off(monkeypatch):
    monkeypatch.delenv("KC_TEST_PLANS", raising=False)
    monkeypatch.setenv("STRIPE_API_KEY", "live_not_an_actual_key")
    assert not payments.billing_enabled()
    with pytest.raises(HTTPException):
        payments.key()
    with pytest.raises(HTTPException):
        payments.verified(b"{}", "bad", "fake_secret")


def test_privately_approved_tie_and_correction():
    b = books.new_book("b")
    a = "2026-11-05"
    first = act(b, cents=500, day=a)
    act(b, "day", day=a, choice="zero")
    act(b, cents=800)
    act(b, cents=300, kind="cost")
    assert not b.get("pair")
    act(b, "day", choice="checked", comparable=True, ref=a)
    assert [books.totals(b, k)["kept"] for k in b["pair"]] == [500, 500]
    act(b, "void", ref=first)
    assert b["pair"] == []


def test_decoration_private_by_learner():
    b = books.new_book("b")
    with pytest.raises(HTTPException):
        act(b, "mark", user=K, choice="🌻")
    act(b, "skill", user=K, choice="loss")
    act(b, "mark", user=K, choice="🌻")
    assert b["marks"] == {"k": "🌻"} and b["rows"] == []


def test_pause_resume_and_checkout_retry(monkeypatch):
    monkeypatch.setenv("KC_TEST_PLANS", "enabled")
    monkeypatch.setenv("PLAN_WEBHOOK_SECRET", "fake")
    monkeypatch.setenv("STRIPE_API_KEY", "sk_test_simulated")
    monkeypatch.setenv("GROW_TEST_PRICE", "price_9")
    monkeypatch.setenv("FRONTEND_ORIGIN", "http://127.0.0.1:8731")
    db = AsyncMongoMockClient().test

    async def seed():
        b = books.new_book("b")
        month(b, "2024-01", 10000)
        await db.books.insert_one(b)
        await db.businesses.insert_one({"id": "b", "parent_id": "p"})
        await db.memberships.insert_one(dict(_id="p", customer="cus", tier=0, until=0))

    asyncio.run(seed())
    app = FastAPI()

    async def adult():
        return P

    payments.bind(app, db, adult, dict, adult)
    c = TestClient(app)
    stripe = payments.stripe
    price = SimpleNamespace(
        currency="usd",
        unit_amount=900,
        recurring=SimpleNamespace(interval="month", interval_count=1),
    )
    session = SimpleNamespace(
        status="open", id="cs_mock", url="https://example.org/checkout"
    )
    create = AsyncMock(return_value=session)
    change = AsyncMock()
    monkeypatch.setattr(stripe.Price, "retrieve_async", AsyncMock(return_value=price))
    monkeypatch.setattr(stripe.checkout.Session, "create_async", create)
    monkeypatch.setattr(
        stripe.checkout.Session, "retrieve_async", AsyncMock(return_value=session)
    )
    monkeypatch.setattr(stripe.Subscription, "modify_async", change)
    assert c.post("/plans/b/2").status_code == 403
    for i in range(2):
        assert c.post("/plans/b/1").json() == {"url": session.url}
    assert create.await_count == 1

    async def paid():
        await db.memberships.update_one(
            {"_id": "p"},
            {
                "$set": {"until": 9999999999, "tier": 1, "sub": "paid"},
                "$unset": {"pending": ""},
            },
        )

    asyncio.run(paid())
    assert c.post("/plans/b/1").status_code == 409
    for tier in (0, -1):
        assert c.post(f"/plans/b/{tier}").is_success
        assert change.await_args.kwargs["proration_behavior"] == "none"
        assert c.get("/plans").json()["ending"] == (tier == 0)
        assert c.get("/plans").json()["until"] == 9999999999


def test_quiet_day_makes_no_sales_or_tier_progress():
    b = books.new_book("quiet")
    with pytest.raises(HTTPException):
        act(b, "day", choice="zero", user=K)
    with pytest.raises(HTTPException):
        act(b, "day", choice="checked")
    act(b, "day", choice="zero")
    assert NOW in b["closed"] and not b["rows"]
    assert books.totals(b, NOW)["days"] == 0 and books.eligible(b) == 0
    act(b, cents=100)
    assert NOW not in b["closed"]


def test_batch_fixed_rows_and_actor_scope():
    b = books.new_book("b")
    sale = act(b, cents=1500)
    act(b, kind="refund", ref=sale, cents=100)
    for kind in ["startup", "fee", "save", "funding", "owed"]:
        act(b, kind=kind, cents=25)
    lines = [
        dict(kind="sale", label="Cookie", units=2, price=200),
        dict(kind="sale", label="Milk", units=3, price=50),
    ]
    act(b, "record", revision=0, lines=lines)
    assert books.summary(b["rows"])["kept"] == 1900
    act(b, "record", revision=0, lines=lines, user=K)
    assert books.summary(b["rows"])["kept"] == 1900
    assert len(books.editable(b["rows"], K)) == 2
    act(b, "record", revision=0, lines=[dict(kind="cost", label="Cups", price=2000)])
    assert books.summary(b["rows"])["kept"] == -650
    assert b["rows"][0]["status"] == "confirmed"
    assert b["closed"] == [NOW]


@pytest.mark.parametrize(
    "change",
    [
        {"price": 0},
        {"price": 1.1},
        {"units": -1},
        {"units": 100000, "price": 1001},
        {"kind": "cost", "units": 2},
        {"label": " "},
        {"kind": "funding"},
        {"cents": 1},
    ],
)
def test_batch_invalid_lines_are_atomic(change):
    b = books.new_book("b")
    line = dict(kind="sale", label="Cups", price=100)
    with pytest.raises((ValidationError, HTTPException)):
        act(b, "record", revision=0, lines=[line, {**line, **change}], zero=True)
    assert b == books.new_book("b")


def test_batch_requires_explicit_zero():
    b = books.new_book("b")
    lines = [dict(kind="sale", label="Cups", price=100)]
    with pytest.raises(HTTPException):
        act(b, "record", revision=0, lines=lines)
    act(b, "record", revision=0, lines=lines, zero=True)
    assert books.summary(b["rows"])["kept"] == 100


def test_child_split_reserves_funds_and_needs_an_adult():
    b = books.new_book("b")
    act(b, cents=10000)
    amounts = [4000, 2000, 3000, 500, 500]
    proposal = act(b, "allocate", user=K, revision=0, values=amounts)
    assert books.available(b["rows"]) == 0
    assert books.summary(b["rows"])["saved"] == 0
    with pytest.raises(HTTPException):
        act(b, "approve", user=K, ref=proposal)
    with pytest.raises(HTTPException):
        act(b, "allocate", revision=0, values=[1, 0, 0, 0, 0])
    with pytest.raises(HTTPException):
        act(b, kind="save", cents=1)
    act(b, "approve", ref=proposal)
    assert books.summary(b["rows"])["saved"] == 4000
    assert books.summary(b["rows"])["kept"] == 10000
    act(b, "void", ref=proposal)
    assert books.available(b["rows"]) == 10000
    assert books.summary(b["rows"])["saved"] == 0


def test_split_revalidates_after_loss_and_preserves_prior_savings():
    b = books.new_book("b")
    act(b, cents=500)
    act(b, kind="save", cents=100)
    proposal = act(b, "allocate", user=K, revision=0, values=[400, 0, 0, 0, 0])
    act(b, kind="cost", cents=100)
    with pytest.raises(HTTPException):
        act(b, "approve", ref=proposal)
    act(b, "void", ref=proposal)
    assert books.available(b["rows"]) == 300
    for values in [[301, 0, 0, 0, 0], [-1, 0, 0, 0, 3], [1], [0] * 5]:
        with pytest.raises(HTTPException):
            act(b, "allocate", revision=0, values=values)
    with pytest.raises(HTTPException):
        act(b, "allocate", revision=1, values=[1] * 5)


def test_curriculum_all_tracks_and_profile_isolation():
    assert len(books.LIBRARY) == 56
    b = books.new_book("b")
    for key, lesson in books.LIBRARY.items():
        for track in ["young", "base", "advanced"]:
            tasks = lesson.get(track, lesson)
            answers = [tasks[k][1] for k in ("practice", "prove")]

            def answer(stage, picks):
                act(
                    b,
                    "lesson",
                    user=K,
                    choice=key,
                    track=track,
                    answers=picks,
                    ref=stage,
                )

            answer("practice", [tasks["practice"][2]])
            assert b["learning"]["k"][key]["practice"]
            answer("practice", answers[:1])
            answer("prove", answers)
            answer("finish", answers)
            assert b["learning"]["k"][key]["completed"] == NOW
            assert not b["learning"]["k"][key]["practice"]
    assert "p" not in b["learning"]
    assert b["rows"] == []
    with pytest.raises(HTTPException):
        act(
            b, "lesson", choice="money", ref="finish", answers=["Two dollars", "The $3"]
        )
    with pytest.raises(HTTPException):
        act(b, "lesson", choice="money", ref="prove", answers=["fake", "The $3"])
    with pytest.raises(HTTPException):
        act(b, "badge", choice="calculator", values=[300, 100, 10000, 49])
    act(b, "badge", choice="calculator", values=[300, 100, 10000, 50])
    assert b["badges"]["p"]["calculator"] == NOW


def test_cost_note_requires_adult_and_never_posts_an_expense():
    b = books.new_book("b")
    sale = act(
        b,
        "record",
        lines=[dict(kind="sale", label="Cup", price=300, units=10)],
        revision=0,
        zero=True,
    )
    with pytest.raises(HTTPException):
        act(b, "basis", user=K, revision=0, ref=sale + ":0", cents=100)
    act(b, "basis", revision=0, ref=sale + ":0", cents=100)
    assert b["rows"][0]["unit_cost"] == 100
    assert books.summary(b["rows"])["kept"] == 3000


def test_whole_day_review_preserves_profit_and_audit():
    b = books.new_book("day")
    lines = [dict(kind="sale", label="Lemonade", price=200, units=5)]
    lines.extend(
        dict(kind="cost", label=k, price=v)
        for k, v in [("Lemons", 300), ("Cups", 200), ("Sugar", 100)]
    )
    act(b, "record", user=K, revision=0, lines=lines)
    ids = [r["id"] for r in b["rows"]]
    for op in ("approve", "void"):
        with pytest.raises(HTTPException):
            act(b, op, ref=ids[0])
    with pytest.raises(HTTPException):
        act(b, "approve_day", revision=0, user=K)
    with pytest.raises(HTTPException):
        act(b, "approve_day", revision=2)
    assert books.summary(b["rows"])["kept"] == 0
    audit = {"at": NOW}
    books.edit(
        b, audit, books.Action(op="approve_day", id=uuid4().hex, revision=0), P, NOW, 0
    )
    assert audit["approved"] == ids and b["closed"] == [NOW]
    assert all(
        r["reviewed_by"] == "p" and r["status"] == "confirmed" for r in b["rows"]
    )
    s = books.summary(b["rows"])
    assert (s["paid"], s["cost"], s["kept"]) == (1000, 600, 400)
    with pytest.raises(HTTPException):
        act(b, "approve_day", revision=0)


def test_whole_day_does_not_approve_unrelated_drafts():
    b = books.new_book("day")
    act(
        b,
        "record",
        user=K,
        revision=0,
        lines=[dict(kind="sale", label="Juice", price=500)],
        zero=True,
    )
    act(b, "entry", user=K, kind="cost", cents=200)
    act(b, "approve_day", revision=0)
    assert [r["status"] for r in b["rows"]] == ["confirmed", "draft"]
    assert not b["closed"]
