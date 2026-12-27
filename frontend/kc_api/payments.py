"""Separate, test-only Stripe service receipts and household plans."""

import os, time, uuid
from decimal import Decimal, ROUND_HALF_UP
from datetime import datetime, timezone, timedelta, date
import stripe
from fastapi import Depends, Request, HTTPException
from pymongo.errors import DuplicateKeyError
from .books import today, need, change, reopen, eligible, get_book, PRICES


def key():
    k = os.getenv("STRIPE_API_KEY", "")
    need(
        k.startswith("sk_test_") and k != "sk_test_emergent",
        "Stripe testing is unavailable.",
        503,
    )
    return k


def origin():
    url = os.getenv("FRONTEND_ORIGIN", "").rstrip("/")
    need(
        url.startswith(("https://", "http://localhost:", "http://127.0.0.1:")),
        "Set the checkout return address.",
        503,
    )
    return url


def cents(price):
    return int(
        (Decimal(str(price)) * 100).quantize(Decimal("1"), rounding=ROUND_HALF_UP)
    )


def verified(raw, sig, secret):
    need(secret, "Webhook not configured.", 503)
    try:
        event = stripe.Webhook.construct_event(raw, sig, secret)
    except Exception:
        raise HTTPException(400, "Invalid signature")
    need(not event.livemode, "Test events only", 400)
    return event.to_dict()


def record(b, h, session, day, amount):
    h["op"] = "stripe"
    b["rows"].append(
        dict(
            id="stripe_" + session,
            source="stripe",
            at=h["at"],
            actor="stripe",
            kind="sale",
            ref="",
            cents=amount,
            units=1,
            status="check",
            day=day,
        )
    )
    reopen(b, day)


async def settle(db, s):
    tx = await db.payment_transactions.find_one({"session_id": s["id"]})
    need(
        tx
        and not s.get("livemode")
        and s["currency"] == "usd"
        and s["amount_total"] == cents(tx["amount"]),
        "Unknown service payment",
        404,
    )
    if s["payment_status"] != "paid":
        return
    bid = tx["business_id"]
    biz = await db.businesses.find_one({"id": bid})
    pi = s["payment_intent"]
    if isinstance(pi, str):
        pi = (
            await stripe.PaymentIntent.retrieve_async(
                pi, api_key=key(), expand=["latest_charge"]
            )
        ).to_dict()
    charge = pi["latest_charge"]
    if isinstance(charge, str):
        charge = (await stripe.Charge.retrieve_async(charge, api_key=key())).to_dict()
    need(charge["paid"] and charge["amount_captured"] == s["amount_total"])
    day = today(biz, datetime.fromtimestamp(charge["created"], timezone.utc))
    await change(
        db,
        bid,
        "stripe_" + s["id"],
        "stripe",
        lambda b, h: record(b, h, s["id"], day, s["amount_total"]),
    )
    await db.payment_transactions.update_one(
        {"id": tx["id"]},
        {"$set": {"payment_status": "paid", "status": "complete", "intent": pi["id"]}},
    )
    await db.subscriptions.update_one(
        {"id": tx["subscription_id"], "status": "pending"},
        {
            "$set": {
                "status": "active",
                "through": (date.fromisoformat(day) + timedelta(days=6)).isoformat(),
            }
        },
    )


async def reversal(db, event):
    obj = event["data"]["object"]
    tx = await db.payment_transactions.find_one(
        {"intent": obj.get("payment_intent") or "missing"}
    )
    need(tx, "Reconcile the original transaction first.", 409)
    bid = tx["business_id"]
    sid = "stripe_" + tx["session_id"]
    biz = await db.businesses.find_one({"id": bid})
    day = today(biz, datetime.fromtimestamp(obj["created"], timezone.utc))

    def apply(b, h):
        row = next(r for r in b["rows"] if r["id"] == sid)
        h.update(op=event["type"], ref=sid)
        if event["type"].startswith("refund"):
            if obj["status"] == "succeeded":
                b["rows"].append(
                    dict(
                        id=obj["id"],
                        kind="refund",
                        ref=sid,
                        actor="stripe",
                        cents=obj["amount"],
                        units=1,
                        source="stripe",
                        day=day,
                        at=h["at"],
                        status="confirmed",
                    )
                )
                reopen(b, day)
        elif event["type"].endswith("closed"):
            if obj["status"] == "lost":
                row["status"] = "void"
            elif row["status"] == "disputed":
                row["status"] = "check"
            row["resolved"] = True
        elif not row.get("resolved"):
            row["status"] = "disputed"
        reopen(b, row["day"])

    if event["type"].startswith("refund") and obj["status"] != "succeeded":
        return
    await change(
        db,
        bid,
        obj["id"] if event["type"].startswith("refund") else event["id"],
        "stripe",
        apply,
    )


def billing_enabled():
    return os.getenv("KC_TEST_PLANS") == "enabled" and bool(
        os.getenv("PLAN_WEBHOOK_SECRET")
    )


def price_ids():
    return ["", os.getenv("GROW_TEST_PRICE"), os.getenv("SCALE_TEST_PRICE")]


async def plan_event(db, e):
    data = e["data"]["object"]
    customer = data.get("customer")
    if not customer:
        return
    m = await db.memberships.find_one({"customer": customer})
    if not m:
        return
    uid = m["_id"]
    if e["type"] == "checkout.session.expired":
        await db.memberships.update_one(
            {"_id": uid, "pending": data["id"]}, {"$unset": {"pending": ""}}
        )
        return
    if e["type"].startswith("customer.subscription."):
        sub = (
            await stripe.Subscription.retrieve_async(data["id"], api_key=key())
        ).to_dict()
        await db.memberships.update_one(
            {"_id": uid, "sub": sub["id"]},
            {
                "$set": {
                    "state": sub["status"],
                    "ending": sub.get("cancel_at_period_end", False),
                }
            },
        )
        return
    if e["type"] == "invoice.payment_failed":
        failed_sub = (
            data.get("parent", {}).get("subscription_details", {}).get("subscription")
        )
        if failed_sub and failed_sub == m.get("sub"):
            current = (
                await stripe.Subscription.retrieve_async(failed_sub, api_key=key())
            ).to_dict()
            await db.memberships.update_one(
                {"_id": uid, "sub": failed_sub}, {"$set": {"state": current["status"]}}
            )
        return
    if e["type"] != "invoice.paid":
        return
    invoice = (await stripe.Invoice.retrieve_async(data["id"], api_key=key())).to_dict()
    need(
        invoice["status"] == "paid"
        and invoice["currency"] == "usd"
        and invoice["customer"] == customer
        and len(invoice["lines"]["data"]) == 1
    )
    subid = invoice["parent"]["subscription_details"]["subscription"]
    sub = (await stripe.Subscription.retrieve_async(subid, api_key=key())).to_dict()
    need(sub["metadata"].get("kind") == "household" and sub["customer"] == customer)
    line = invoice["lines"]["data"][0]
    price = line["pricing"]["price_details"]["price"]
    need(price and price in price_ids()[1:])
    tier = price_ids().index(price)
    need(invoice["amount_paid"] >= PRICES[tier])
    end = line["period"]["end"]
    await db.memberships.update_one(
        {"_id": uid, "until": {"$lt": end}},
        {
            "$set": {
                "tier": tier,
                "until": end,
                "sub": subid,
                "ending": sub.get("cancel_at_period_end", False),
                "state": sub["status"],
            },
            "$unset": {"pending": ""},
        },
    )


def bind(api, db, adult, Customer, checkout_adult):
    @api.post("/subscriptions/checkout", dependencies=[Depends(checkout_adult)])
    async def checkout(body: Customer, slug_query: str):
        b = await db.businesses.find_one({"slug": slug_query, "published": True})
        need(b, "Business unavailable", 404)
        k = key()
        url = origin() + "/signup/" + slug_query
        sid = str(uuid.uuid4())
        amount = cents(b["weekly_price"])
        session = await stripe.checkout.Session.create_async(
            api_key=k,
            mode="payment",
            success_url=url + "/success?session_id={CHECKOUT_SESSION_ID}",
            cancel_url=url,
            metadata={"subscription_id": sid},
            line_items=[
                dict(
                    price_data=dict(
                        currency="usd",
                        unit_amount=amount,
                        product_data=dict(name=b["service_type"]),
                    ),
                    quantity=1,
                )
            ],
        )
        await db.subscriptions.insert_one(
            dict(
                **body.model_dump(exclude={"origin_url"}),
                id=sid,
                status="pending",
                business_id=b["id"],
                weekly_price=b["weekly_price"],
                stripe_session_id=session.id,
                created_at=datetime.now(timezone.utc).isoformat()
            )
        )
        await db.payment_transactions.insert_one(
            dict(
                id=str(uuid.uuid4()),
                amount=b["weekly_price"],
                currency="usd",
                session_id=session.id,
                subscription_id=sid,
                business_id=b["id"],
                payment_status="pending",
            )
        )
        return dict(session_id=session.id, url=session.url)

    @api.get("/payments/status/{sid}")
    async def status(sid: str):
        s = (
            await stripe.checkout.Session.retrieve_async(
                sid, api_key=key(), expand=["payment_intent.latest_charge"]
            )
        ).to_dict()
        await settle(db, s)
        return {
            k: s[k] for k in ("status", "payment_status", "amount_total", "currency")
        }

    @api.post("/webhook/stripe")
    async def service_hook(request: Request):
        e = verified(
            await request.body(),
            request.headers.get("Stripe-Signature", ""),
            os.getenv("STRIPE_WEBHOOK_SECRET"),
        )
        if (
            e["type"]
            in [
                "checkout.session.completed",
                "checkout.session.async_payment_succeeded",
            ]
            and e["data"]["object"]["mode"] == "payment"
        ):
            await settle(db, e["data"]["object"])
        if e["type"] in [
            "refund.created",
            "refund.updated",
            "charge.dispute.created",
            "charge.dispute.closed",
        ]:
            await reversal(db, e)
        return {"ok": True}

    @api.post("/webhook/plans")
    async def plan_hook(request: Request):
        e = verified(
            await request.body(),
            request.headers.get("Stripe-Signature", ""),
            os.getenv("PLAN_WEBHOOK_SECRET"),
        )
        await plan_event(db, e)
        return {"ok": True}

    @api.get("/plans")
    async def plans(user=Depends(adult)):
        m = await db.memberships.find_one({"_id": user["id"]}) or {}
        return dict(
            enabled=billing_enabled(),
            ending=m.get("ending", False),
            until=m.get("until"),
            state=m.get("state"),
        )

    @api.post("/plans/{bid}/{tier}")
    async def subscribe(bid: str, tier: int, user=Depends(adult)):
        uid = user["id"]
        need(
            await db.businesses.find_one({"id": bid, "parent_id": uid}),
            "Unknown business",
            404,
        )
        m = await db.memberships.find_one({"_id": uid})
        if tier in [0, -1]:
            need(m and m.get("sub"))
            await stripe.Subscription.modify_async(
                m["sub"],
                api_key=key(),
                cancel_at_period_end=tier == 0,
                proration_behavior="none",
            )
            await db.memberships.update_one(
                {"_id": uid}, {"$set": {"ending": tier == 0}}
            )
            return {"ok": True}
        need(billing_enabled(), "Plan sales disabled.", 403)
        need(
            tier in (1, 2) and eligible(await get_book(db, bid)) >= tier,
            "Keep your current plan.",
            403,
        )
        k = key()
        url = origin() + "/dashboard/parent"
        price = price_ids()[tier]
        need(price and price != price_ids()[3 - tier])
        pr = await stripe.Price.retrieve_async(price, api_key=k)
        need(
            pr.currency == "usd"
            and pr.unit_amount == PRICES[tier]
            and pr.recurring.interval == "month"
            and pr.recurring.interval_count == 1
        )
        if not m:
            c = await stripe.Customer.create_async(
                api_key=k, idempotency_key="household_" + uid
            )
            try:
                await db.memberships.insert_one(
                    dict(_id=uid, customer=c.id, until=0, tier=0)
                )
            except DuplicateKeyError:
                pass
            m = await db.memberships.find_one({"_id": uid})
        need(m["until"] <= time.time(), "End the existing plan before switching.", 409)
        if m.get("sub"):
            sub = await stripe.Subscription.retrieve_async(m["sub"], api_key=k)
            need(
                sub.status in ("canceled", "incomplete_expired"),
                "An existing subscription still needs attention.",
                409,
            )
        pending = m.get("pending", "")
        if pending.startswith("cs_"):
            old = await stripe.checkout.Session.retrieve_async(pending, api_key=k)
            if old.status == "open" and m.get("requested") == tier:
                return {"url": old.url}
            need(old.status == "expired", "Checkout already started.", 409)
        # On a network failure retry the same provider request with the same key.
        if pending and not pending.startswith("cs_"):
            need(
                m.get("requested") == tier
                and 0 <= time.time() - m.get("requested_at", 0) < 82800,
                "Reconcile the pending checkout first.",
                409,
            )
            token = pending
        else:
            token = str(uuid.uuid4())
        doc = await db.memberships.update_one(
            {"_id": uid, "pending": m.get("pending"), "until": m["until"]},
            {
                "$set": {
                    "pending": token,
                    "requested": tier,
                    "requested_at": (
                        m.get("requested_at") if token == pending else time.time()
                    ),
                }
            },
        )
        need(doc.matched_count, "Checkout already started.", 409)
        try:
            session = await stripe.checkout.Session.create_async(
                api_key=k,
                mode="subscription",
                customer=m["customer"],
                success_url=url,
                cancel_url=url,
                line_items=[dict(price=price, quantity=1)],
                subscription_data=dict(metadata={"kind": "household"}),
                idempotency_key=token,
            )
        except stripe.InvalidRequestError:
            await db.memberships.update_one(
                {"_id": uid, "pending": token}, {"$unset": {"pending": ""}}
            )
            raise HTTPException(422, "Checkout configuration needs review.")
        await db.memberships.update_one(
            {"_id": uid, "pending": token}, {"$set": {"pending": session.id}}
        )
        return {"url": session.url}
