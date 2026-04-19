"""
KidCapital backend — FastAPI + MongoDB + JWT auth + Stripe Checkout.
"""
from fastapi import FastAPI, APIRouter, HTTPException, Depends, Request, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import re
import secrets
from pathlib import Path
from pydantic import BaseModel, Field, EmailStr, ConfigDict
from typing import List, Optional, Dict, Any
import uuid
from datetime import datetime, timezone, timedelta
import jwt
import bcrypt

from emergentintegrations.payments.stripe.checkout import (
    StripeCheckout,
    CheckoutSessionResponse,
    CheckoutStatusResponse,
    CheckoutSessionRequest,
)

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

# -------- Config --------
mongo_url = os.environ["MONGO_URL"]
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ["DB_NAME"]]

JWT_SECRET = os.environ["JWT_SECRET"]
JWT_ALG = os.environ.get("JWT_ALGORITHM", "HS256")
STRIPE_API_KEY = os.environ["STRIPE_API_KEY"]

app = FastAPI(title="KidCapital API")
api_router = APIRouter(prefix="/api")
security = HTTPBearer(auto_error=False)

logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")
logger = logging.getLogger("kidcapital")


# -------- Utilities --------
def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def iso(dt: Optional[datetime]) -> Optional[str]:
    return dt.isoformat() if dt else None


def hash_secret(plain: str) -> str:
    return bcrypt.hashpw(plain.encode("utf-8"), bcrypt.gensalt()).decode("utf-8")


def verify_secret(plain: str, hashed: str) -> bool:
    try:
        return bcrypt.checkpw(plain.encode("utf-8"), hashed.encode("utf-8"))
    except Exception:
        return False


def create_token(payload: Dict[str, Any], hours: int = 24 * 14) -> str:
    data = payload.copy()
    data["exp"] = now_utc() + timedelta(hours=hours)
    data["iat"] = now_utc()
    return jwt.encode(data, JWT_SECRET, algorithm=JWT_ALG)


def decode_token(token: str) -> Dict[str, Any]:
    try:
        return jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.PyJWTError as e:
        raise HTTPException(status_code=401, detail=f"Invalid token: {e}")


def slugify(text: str) -> str:
    s = re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")
    return s or uuid.uuid4().hex[:8]


# -------- Models --------
class ParentRegister(BaseModel):
    email: EmailStr
    password: str = Field(min_length=6)
    name: str


class ParentLogin(BaseModel):
    email: EmailStr
    password: str


class KidLogin(BaseModel):
    username: str
    pin: str


class UserPublic(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    role: str  # 'parent' or 'kid'
    name: str
    email: Optional[str] = None
    username: Optional[str] = None


class AuthResponse(BaseModel):
    token: str
    user: UserPublic


class BusinessCreate(BaseModel):
    name: str
    description: str
    service_type: str  # e.g. 'Trash Takeout', 'Lawn Care'
    weekly_price: float = Field(gt=0)
    equipment_cost_weekly: float = 0.0
    kid_name: str
    kid_username: str = Field(min_length=3)
    kid_pin: str = Field(min_length=4, max_length=6)
    # New onboarding fields (all optional for backward compat)
    kid_age_range: Optional[str] = None  # '4-7' or '8-15'
    kid_gender: Optional[str] = None  # 'boy' | 'girl' | 'neutral'
    idea_id: Optional[str] = None  # preset id
    logo_base64: Optional[str] = None
    llc_state: Optional[str] = None
    earning_method: Optional[str] = None  # 'chores' | 'investors' | 'skip'
    investor_target: Optional[float] = None
    investors: Optional[List[Dict[str, Any]]] = None  # [{name, amount}]


class BusinessPublic(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    name: str
    description: str
    service_type: str
    weekly_price: float
    equipment_cost_weekly: float
    slug: str
    parent_id: str
    kid_id: str
    kid_name: str
    created_at: str
    kid_age_range: Optional[str] = None
    kid_gender: Optional[str] = None
    idea_id: Optional[str] = None
    logo_base64: Optional[str] = None
    llc_state: Optional[str] = None
    earning_method: Optional[str] = None
    investor_target: Optional[float] = None
    investors: Optional[List[Dict[str, Any]]] = None
    certificate_issued_at: Optional[str] = None


class SubscriptionCreate(BaseModel):
    neighbor_name: str
    neighbor_email: EmailStr
    address: str
    notes: Optional[str] = None
    origin_url: str


class SubscriptionPublic(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str
    business_id: str
    neighbor_name: str
    neighbor_email: str
    address: str
    notes: Optional[str] = None
    weekly_price: float
    status: str  # pending | active | paused | cancelled
    created_at: str


class CheckoutCreate(BaseModel):
    url: str
    session_id: str


class CompleteStopRequest(BaseModel):
    subscription_id: str


class CanvassLeadCreate(BaseModel):
    neighbor_name: str
    address: str
    notes: Optional[str] = None
    lat: Optional[float] = None
    lng: Optional[float] = None


class WorkStartRequest(BaseModel):
    subscription_order: List[str] = Field(default_factory=list)  # ordered subscription_ids


class WorkStopCompleteRequest(BaseModel):
    subscription_id: str
    lat: Optional[float] = None
    lng: Optional[float] = None


# -------- Auth dependency --------
async def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security),
) -> Dict[str, Any]:
    if not credentials:
        raise HTTPException(status_code=401, detail="Missing authentication")
    payload = decode_token(credentials.credentials)
    user_id = payload.get("sub")
    role = payload.get("role")
    if not user_id or not role:
        raise HTTPException(status_code=401, detail="Invalid token payload")
    user = await db.users.find_one({"id": user_id}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User not found")
    return user


def require_role(role: str):
    async def checker(user: Dict[str, Any] = Depends(get_current_user)):
        if user.get("role") != role:
            raise HTTPException(status_code=403, detail=f"Requires {role} role")
        return user

    return checker


# -------- Auth routes --------
@api_router.post("/auth/parent/register", response_model=AuthResponse)
async def parent_register(body: ParentRegister):
    existing = await db.users.find_one({"email": body.email.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    user = {
        "id": str(uuid.uuid4()),
        "role": "parent",
        "email": body.email.lower(),
        "name": body.name,
        "password_hash": hash_secret(body.password),
        "created_at": iso(now_utc()),
    }
    await db.users.insert_one(user.copy())
    token = create_token({"sub": user["id"], "role": "parent"})
    return AuthResponse(
        token=token,
        user=UserPublic(id=user["id"], role="parent", name=user["name"], email=user["email"]),
    )


@api_router.post("/auth/parent/login", response_model=AuthResponse)
async def parent_login(body: ParentLogin):
    user = await db.users.find_one({"email": body.email.lower(), "role": "parent"}, {"_id": 0})
    if not user or not verify_secret(body.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid credentials")
    token = create_token({"sub": user["id"], "role": "parent"})
    return AuthResponse(
        token=token,
        user=UserPublic(id=user["id"], role="parent", name=user["name"], email=user["email"]),
    )


@api_router.post("/auth/kid/login", response_model=AuthResponse)
async def kid_login(body: KidLogin):
    user = await db.users.find_one(
        {"username": body.username.lower(), "role": "kid"}, {"_id": 0}
    )
    if not user or not verify_secret(body.pin, user["pin_hash"]):
        raise HTTPException(status_code=401, detail="Invalid username or PIN")
    token = create_token({"sub": user["id"], "role": "kid"})
    return AuthResponse(
        token=token,
        user=UserPublic(
            id=user["id"], role="kid", name=user["name"], username=user["username"]
        ),
    )


@api_router.get("/auth/me", response_model=UserPublic)
async def auth_me(user: Dict[str, Any] = Depends(get_current_user)):
    return UserPublic(
        id=user["id"],
        role=user["role"],
        name=user["name"],
        email=user.get("email"),
        username=user.get("username"),
    )


# -------- Business routes --------
async def generate_unique_slug(base: str) -> str:
    slug = slugify(base)
    suffix = 0
    while await db.businesses.find_one({"slug": slug if suffix == 0 else f"{slug}-{suffix}"}):
        suffix += 1
    return slug if suffix == 0 else f"{slug}-{suffix}"


@api_router.post("/businesses", response_model=BusinessPublic)
async def create_business(body: BusinessCreate, parent=Depends(require_role("parent"))):
    # Check kid username uniqueness
    username = body.kid_username.lower()
    existing_kid = await db.users.find_one({"username": username, "role": "kid"})
    if existing_kid:
        raise HTTPException(status_code=400, detail="Kid username already taken")

    # Create kid user with profile fields
    kid_id = str(uuid.uuid4())
    kid_doc = {
        "id": kid_id,
        "role": "kid",
        "name": body.kid_name,
        "username": username,
        "pin_hash": hash_secret(body.kid_pin),
        "parent_id": parent["id"],
        "age_range": body.kid_age_range,
        "gender": body.kid_gender,
        "created_at": iso(now_utc()),
    }
    await db.users.insert_one(kid_doc.copy())

    slug = await generate_unique_slug(body.name)
    biz = {
        "id": str(uuid.uuid4()),
        "name": body.name,
        "description": body.description,
        "service_type": body.service_type,
        "weekly_price": float(body.weekly_price),
        "equipment_cost_weekly": float(body.equipment_cost_weekly),
        "slug": slug,
        "parent_id": parent["id"],
        "kid_id": kid_id,
        "kid_name": body.kid_name,
        "kid_age_range": body.kid_age_range,
        "kid_gender": body.kid_gender,
        "idea_id": body.idea_id,
        "logo_base64": body.logo_base64,
        "llc_state": body.llc_state,
        "earning_method": body.earning_method,
        "investor_target": body.investor_target,
        "investors": body.investors or [],
        "certificate_issued_at": iso(now_utc()),
        "created_at": iso(now_utc()),
    }
    await db.businesses.insert_one(biz.copy())
    return BusinessPublic(**biz)


@api_router.get("/businesses/mine", response_model=List[BusinessPublic])
async def list_my_businesses(parent=Depends(require_role("parent"))):
    items = await db.businesses.find({"parent_id": parent["id"]}, {"_id": 0}).to_list(500)
    return [BusinessPublic(**b) for b in items]


@api_router.get("/businesses/kid", response_model=Optional[BusinessPublic])
async def my_kid_business(kid=Depends(require_role("kid"))):
    biz = await db.businesses.find_one({"kid_id": kid["id"]}, {"_id": 0})
    return BusinessPublic(**biz) if biz else None


@api_router.get("/businesses/public/{slug}", response_model=BusinessPublic)
async def public_business(slug: str):
    biz = await db.businesses.find_one({"slug": slug}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")
    return BusinessPublic(**biz)


# -------- Subscription / Checkout --------
@api_router.post("/subscriptions/checkout", response_model=CheckoutCreate)
async def create_subscription_checkout(body: SubscriptionCreate, slug_query: str):
    biz = await db.businesses.find_one({"slug": slug_query}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")

    amount = float(biz["weekly_price"])  # server-side pricing

    # Create pending subscription
    sub_id = str(uuid.uuid4())
    sub = {
        "id": sub_id,
        "business_id": biz["id"],
        "neighbor_name": body.neighbor_name,
        "neighbor_email": body.neighbor_email.lower(),
        "address": body.address,
        "notes": body.notes,
        "weekly_price": amount,
        "status": "pending",
        "created_at": iso(now_utc()),
    }
    await db.subscriptions.insert_one(sub.copy())

    origin = body.origin_url.rstrip("/")
    success_url = f"{origin}/signup/{biz['slug']}/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin}/signup/{biz['slug']}"

    webhook_url = f"{origin}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)

    request_obj = CheckoutSessionRequest(
        amount=amount,
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "subscription_id": sub_id,
            "business_id": biz["id"],
            "neighbor_email": body.neighbor_email.lower(),
        },
    )
    session: CheckoutSessionResponse = await stripe_checkout.create_checkout_session(request_obj)

    # Record payment transaction
    await db.payment_transactions.insert_one(
        {
            "id": str(uuid.uuid4()),
            "session_id": session.session_id,
            "subscription_id": sub_id,
            "business_id": biz["id"],
            "amount": amount,
            "currency": "usd",
            "status": "initiated",
            "payment_status": "pending",
            "metadata": {
                "subscription_id": sub_id,
                "business_id": biz["id"],
                "neighbor_email": body.neighbor_email.lower(),
            },
            "created_at": iso(now_utc()),
        }
    )

    # Link session to sub
    await db.subscriptions.update_one(
        {"id": sub_id}, {"$set": {"stripe_session_id": session.session_id}}
    )

    return CheckoutCreate(url=session.url, session_id=session.session_id)


async def process_successful_session(session_id: str, status_resp: CheckoutStatusResponse):
    """Idempotent upgrade of subscription + transaction upon a paid session."""
    txn = await db.payment_transactions.find_one({"session_id": session_id}, {"_id": 0})
    if not txn:
        return
    if txn.get("payment_status") == "paid":
        return  # already processed

    await db.payment_transactions.update_one(
        {"session_id": session_id},
        {
            "$set": {
                "payment_status": status_resp.payment_status,
                "status": status_resp.status,
                "updated_at": iso(now_utc()),
            }
        },
    )
    if status_resp.payment_status == "paid":
        sub_id = (status_resp.metadata or {}).get("subscription_id") or txn.get("subscription_id")
        if sub_id:
            await db.subscriptions.update_one(
                {"id": sub_id},
                {"$set": {"status": "active", "activated_at": iso(now_utc())}},
            )


@api_router.get("/payments/status/{session_id}")
async def payment_status(session_id: str, http_request: Request):
    host_url = str(http_request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    status_resp: CheckoutStatusResponse = await stripe_checkout.get_checkout_status(session_id)
    await process_successful_session(session_id, status_resp)
    return {
        "status": status_resp.status,
        "payment_status": status_resp.payment_status,
        "amount_total": status_resp.amount_total,
        "currency": status_resp.currency,
        "metadata": status_resp.metadata,
    }


@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    body = await request.body()
    sig = request.headers.get("Stripe-Signature", "")
    host_url = str(request.base_url).rstrip("/")
    webhook_url = f"{host_url}/api/webhook/stripe"
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    try:
        event = await stripe_checkout.handle_webhook(body, sig)
    except Exception as e:
        logger.error(f"Webhook error: {e}")
        raise HTTPException(status_code=400, detail="Invalid webhook")

    if event.payment_status == "paid":
        # Fetch full status to reuse idempotent processor
        status_resp = await stripe_checkout.get_checkout_status(event.session_id)
        await process_successful_session(event.session_id, status_resp)
    return {"ok": True}


@api_router.get("/subscriptions/business/{business_id}", response_model=List[SubscriptionPublic])
async def list_subscriptions(business_id: str, parent=Depends(require_role("parent"))):
    biz = await db.businesses.find_one({"id": business_id, "parent_id": parent["id"]}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")
    subs = await db.subscriptions.find({"business_id": business_id}, {"_id": 0}).to_list(1000)
    return [SubscriptionPublic(**s) for s in subs]


@api_router.put("/subscriptions/{sub_id}/status")
async def update_subscription_status(
    sub_id: str, new_status: str, parent=Depends(require_role("parent"))
):
    if new_status not in ("active", "paused", "cancelled"):
        raise HTTPException(status_code=400, detail="Invalid status")
    sub = await db.subscriptions.find_one({"id": sub_id}, {"_id": 0})
    if not sub:
        raise HTTPException(status_code=404, detail="Subscription not found")
    biz = await db.businesses.find_one({"id": sub["business_id"], "parent_id": parent["id"]})
    if not biz:
        raise HTTPException(status_code=403, detail="Not your business")
    await db.subscriptions.update_one({"id": sub_id}, {"$set": {"status": new_status}})
    return {"ok": True, "status": new_status}


# -------- Routes / gamification --------
async def _get_or_create_today_route(business_id: str) -> Dict[str, Any]:
    today_key = now_utc().strftime("%Y-%m-%d")
    route = await db.routes.find_one({"business_id": business_id, "date": today_key}, {"_id": 0})
    if route:
        return route

    active_subs = await db.subscriptions.find(
        {"business_id": business_id, "status": "active"}, {"_id": 0}
    ).to_list(500)
    stops = [
        {
            "subscription_id": s["id"],
            "neighbor_name": s["neighbor_name"],
            "address": s["address"],
            "notes": s.get("notes"),
            "weekly_price": s["weekly_price"],
            "completed": False,
            "completed_at": None,
        }
        for s in active_subs
    ]
    route = {
        "id": str(uuid.uuid4()),
        "business_id": business_id,
        "date": today_key,
        "stops": stops,
        "created_at": iso(now_utc()),
    }
    await db.routes.insert_one(route.copy())
    return route


@api_router.get("/routes/today")
async def get_todays_route(kid=Depends(require_role("kid"))):
    biz = await db.businesses.find_one({"kid_id": kid["id"]}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="No business assigned")
    route = await _get_or_create_today_route(biz["id"])
    total_earned = sum(s["weekly_price"] for s in route["stops"] if s["completed"])
    total_possible = sum(s["weekly_price"] for s in route["stops"])
    completed = sum(1 for s in route["stops"] if s["completed"])
    return {
        "business": BusinessPublic(**biz).model_dump(),
        "route_id": route["id"],
        "date": route["date"],
        "stops": route["stops"],
        "total_earned": total_earned,
        "total_possible": total_possible,
        "completed_count": completed,
        "total_count": len(route["stops"]),
    }


@api_router.post("/routes/today/complete")
async def complete_stop(body: CompleteStopRequest, kid=Depends(require_role("kid"))):
    biz = await db.businesses.find_one({"kid_id": kid["id"]}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="No business assigned")
    today_key = now_utc().strftime("%Y-%m-%d")
    route = await db.routes.find_one({"business_id": biz["id"], "date": today_key}, {"_id": 0})
    if not route:
        raise HTTPException(status_code=404, detail="No route for today")
    updated = False
    for s in route["stops"]:
        if s["subscription_id"] == body.subscription_id and not s["completed"]:
            s["completed"] = True
            s["completed_at"] = iso(now_utc())
            updated = True
            break
    if not updated:
        raise HTTPException(status_code=400, detail="Stop not found or already completed")
    await db.routes.update_one(
        {"id": route["id"]}, {"$set": {"stops": route["stops"]}}
    )
    total_earned = sum(s["weekly_price"] for s in route["stops"] if s["completed"])
    completed = sum(1 for s in route["stops"] if s["completed"])
    total_count = len(route["stops"])

    # Badges — idempotent awarding
    awarded = []
    if completed == total_count and total_count > 0:
        awarded += await _award_badge(kid["id"], "route_complete", route["date"])
    if completed >= 5:
        awarded += await _award_badge(kid["id"], "five_star_hustler", route["date"])
    if total_earned >= 50:
        awarded += await _award_badge(kid["id"], "fifty_dollar_day", route["date"])

    return {
        "ok": True,
        "total_earned": total_earned,
        "completed_count": completed,
        "total_count": total_count,
        "new_badges": awarded,
    }


async def _award_badge(user_id: str, badge_type: str, day_key: str) -> List[str]:
    existing = await db.badges.find_one({"user_id": user_id, "badge_type": badge_type, "day_key": day_key})
    if existing:
        return []
    await db.badges.insert_one(
        {
            "id": str(uuid.uuid4()),
            "user_id": user_id,
            "badge_type": badge_type,
            "day_key": day_key,
            "earned_at": iso(now_utc()),
        }
    )
    return [badge_type]


@api_router.get("/gamification/kid")
async def kid_gamification(kid=Depends(require_role("kid"))):
    biz = await db.businesses.find_one({"kid_id": kid["id"]}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="No business")
    routes = await db.routes.find({"business_id": biz["id"]}, {"_id": 0}).to_list(500)
    total_earned = 0.0
    total_stops_done = 0
    for r in routes:
        for s in r["stops"]:
            if s["completed"]:
                total_earned += s["weekly_price"]
                total_stops_done += 1
    badges = await db.badges.find({"user_id": kid["id"]}, {"_id": 0}).to_list(500)
    # Unique badge types
    unique_types = sorted({b["badge_type"] for b in badges})
    # Streak — consecutive days with route_complete
    completes = sorted({b["day_key"] for b in badges if b["badge_type"] == "route_complete"})
    streak = 0
    if completes:
        # compute longest trailing streak ending today or yesterday
        from datetime import date
        today = date.fromisoformat(now_utc().strftime("%Y-%m-%d"))
        s_dates = {date.fromisoformat(d) for d in completes}
        d = today
        while d in s_dates:
            streak += 1
            d = d.fromordinal(d.toordinal() - 1)
        if streak == 0:
            d = today.fromordinal(today.toordinal() - 1)
            while d in s_dates:
                streak += 1
                d = d.fromordinal(d.toordinal() - 1)
    return {
        "total_earned": round(total_earned, 2),
        "total_stops_done": total_stops_done,
        "days_active": len({r["date"] for r in routes}),
        "badges": unique_types,
        "streak_days": streak,
    }


# -------- Parent analytics --------
@api_router.get("/analytics/business/{business_id}")
async def business_analytics(business_id: str, parent=Depends(require_role("parent"))):
    biz = await db.businesses.find_one({"id": business_id, "parent_id": parent["id"]}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")
    subs = await db.subscriptions.find({"business_id": business_id}, {"_id": 0}).to_list(1000)
    active = [s for s in subs if s["status"] == "active"]
    paused = [s for s in subs if s["status"] == "paused"]
    cancelled = [s for s in subs if s["status"] == "cancelled"]

    routes = await db.routes.find({"business_id": business_id}, {"_id": 0}).to_list(500)
    completed_stops_revenue = 0.0
    stops_completed = 0
    stops_total = 0
    for r in routes:
        for s in r["stops"]:
            stops_total += 1
            if s["completed"]:
                stops_completed += 1
                completed_stops_revenue += s["weekly_price"]

    weekly_mrr = sum(s["weekly_price"] for s in active)
    monthly_mrr = weekly_mrr * 4.0
    stripe_fees_est = completed_stops_revenue * 0.029 + (0.30 * stops_completed)
    equipment_cost = biz["equipment_cost_weekly"] * max(1, len({r["date"] for r in routes}))
    net_profit = completed_stops_revenue - stripe_fees_est - equipment_cost
    efficiency = (stops_completed / stops_total * 100) if stops_total else 0.0

    return {
        "business": BusinessPublic(**biz).model_dump(),
        "active_subs": len(active),
        "paused_subs": len(paused),
        "cancelled_subs": len(cancelled),
        "weekly_mrr": round(weekly_mrr, 2),
        "monthly_mrr_est": round(monthly_mrr, 2),
        "gross_revenue": round(completed_stops_revenue, 2),
        "stripe_fees_est": round(stripe_fees_est, 2),
        "equipment_cost": round(equipment_cost, 2),
        "net_profit": round(net_profit, 2),
        "stops_completed": stops_completed,
        "stops_total": stops_total,
        "efficiency_pct": round(efficiency, 1),
        "route_density": round((len(active) / max(1, len({s["address"].split(",")[0].strip().split(" ")[-1] for s in active}))), 2) if active else 0,
    }


@api_router.get("/")
async def root():
    return {"message": "KidCapital API", "version": "1.2"}


# -------- Business ideas catalog (age + gender aware) --------
BUSINESS_IDEAS = [
    # Ages 4-7
    {"id": "lemonade", "name": "Lemonade Stand", "service": "Lemonade Stand", "emoji": "🍋", "age": "4-7", "gender": "neutral", "price": 1.0, "summary": "Fresh squeezed lemonade for the block — a classic first biz."},
    {"id": "cookies", "name": "Cookie Cart", "service": "Baked Goods", "emoji": "🍪", "age": "4-7", "gender": "neutral", "price": 2.0, "summary": "Homemade cookies, sold by the bag. Easy win."},
    {"id": "slime", "name": "Slime Lab", "service": "Slime Sales", "emoji": "🧪", "age": "4-7", "gender": "neutral", "price": 3.0, "summary": "Colorful homemade slime — kids love buying, kids love making."},
    {"id": "rocks", "name": "Painted Rocks", "service": "Art Sales", "emoji": "🎨", "age": "4-7", "gender": "neutral", "price": 2.0, "summary": "Painted pet-rocks and garden stones. Pure art + profit."},
    {"id": "cards", "name": "Greeting Cards", "service": "Card Making", "emoji": "💌", "age": "4-7", "gender": "neutral", "price": 3.0, "summary": "Handmade cards for birthdays, holidays, and thank-yous."},
    {"id": "flowers", "name": "Flower Bouquets", "service": "Flower Delivery", "emoji": "💐", "age": "4-7", "gender": "neutral", "price": 4.0, "summary": "Wild-picked or garden bouquets delivered door-to-door."},
    {"id": "helper", "name": "Mini Helper", "service": "Helper Service", "emoji": "🧺", "age": "4-7", "gender": "neutral", "price": 3.0, "summary": "Tiny chores for neighbors — mailbox, newspaper, watering plants."},
    {"id": "bookmarks", "name": "Bookmark Boutique", "service": "Bookmark Sales", "emoji": "📖", "age": "4-7", "gender": "neutral", "price": 1.5, "summary": "Hand-drawn bookmarks that readers can't resist."},

    # Ages 8-15
    {"id": "trash", "name": "Trash Ninjas", "service": "Trash Take-Out", "emoji": "♻️", "age": "8-15", "gender": "neutral", "price": 2.0, "summary": "Roll cans to the curb + back. The original $2k/mo side hustle."},
    {"id": "lawn", "name": "Lawn Legends", "service": "Lawn Care", "emoji": "🌱", "age": "8-15", "gender": "neutral", "price": 12.0, "summary": "Mow, edge, blow. Mornings only, weekends busy."},
    {"id": "dog", "name": "Dog Walkers Club", "service": "Dog Walking", "emoji": "🐕", "age": "8-15", "gender": "neutral", "price": 8.0, "summary": "Walk the block's dogs. Clients pay for peace-of-mind."},
    {"id": "carwash", "name": "Car Wash Crew", "service": "Car Wash", "emoji": "🚗", "age": "8-15", "gender": "neutral", "price": 15.0, "summary": "Hose + sponge + a weekend = serious money."},
    {"id": "snow", "name": "Snow Slayer", "service": "Snow Shoveling", "emoji": "❄️", "age": "8-15", "gender": "neutral", "price": 10.0, "summary": "Seasonal goldmine when the first flakes fly."},
    {"id": "petsit", "name": "Pet Sitter HQ", "service": "Pet Sitting", "emoji": "🐾", "age": "8-15", "gender": "neutral", "price": 10.0, "summary": "Feed, walk, and love pets when families travel."},
    {"id": "tutor", "name": "Homework Heroes", "service": "Tutoring", "emoji": "📚", "age": "8-15", "gender": "neutral", "price": 10.0, "summary": "Teach younger kids the stuff you've already mastered."},
    {"id": "techhelp", "name": "Tech Whisperers", "service": "Tech Support", "emoji": "💻", "age": "8-15", "gender": "neutral", "price": 15.0, "summary": "Set up phones, TVs, and Wi-Fi for grandparents."},
    {"id": "videos", "name": "Reel Makers", "service": "Social Media", "emoji": "📱", "age": "8-15", "gender": "neutral", "price": 20.0, "summary": "Edit reels + posts for local businesses. High-leverage."},
    {"id": "bakery", "name": "Kid Bakery", "service": "Baked Goods", "emoji": "🧁", "age": "8-15", "gender": "neutral", "price": 5.0, "summary": "Weekly subscription muffins, cupcakes, or cookies."},
    {"id": "jewelry", "name": "Handmade Jewelry", "service": "Jewelry Sales", "emoji": "💍", "age": "8-15", "gender": "girl", "price": 5.0, "summary": "Bracelets, earrings, clay charms. Etsy-lite, but local."},
    {"id": "photo", "name": "Photo Studio", "service": "Photography", "emoji": "📸", "age": "8-15", "gender": "neutral", "price": 20.0, "summary": "Family photos, pet photos, back-to-school minis."},
]


@api_router.get("/ideas/business")
async def business_ideas(age_range: Optional[str] = None, gender: Optional[str] = None):
    items = BUSINESS_IDEAS
    if age_range:
        items = [i for i in items if i["age"] == age_range]
    if gender and gender != "all":
        items = [i for i in items if i["gender"] in (gender, "neutral")]
    return {"ideas": items}


# -------- AI helpers --------
class NameGenRequest(BaseModel):
    service_type: str
    kid_name: Optional[str] = None
    age_range: Optional[str] = None
    gender: Optional[str] = None


class NameGenResponse(BaseModel):
    names: List[str]


class LogoGenRequest(BaseModel):
    business_name: str
    service_type: str
    vibe: Optional[str] = None


class LogoGenResponse(BaseModel):
    image_base64: str


@api_router.post("/ai/names", response_model=NameGenResponse)
async def generate_names(body: NameGenRequest, parent=Depends(require_role("parent"))):
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        llm_key = os.environ["EMERGENT_LLM_KEY"]
        chat = LlmChat(
            api_key=llm_key,
            session_id=f"names-{uuid.uuid4().hex[:8]}",
            system_message=(
                "You are a naming expert for kid-run businesses on the KidCapital platform. "
                "Generate catchy, fun, memorable names that a kid aged "
                f"{body.age_range or '8-15'} would love and neighbors would trust. "
                "Names should be short (1-3 words), NO generic words like 'Kids Biz', "
                "playful, a bit punny, alliterative when possible. NO emojis in names."
            ),
        ).with_model("anthropic", "claude-sonnet-4-5-20250929")
        prompt = (
            f"Generate exactly 6 business name ideas for a {body.service_type} business "
            f"{'run by ' + body.kid_name if body.kid_name else ''}. "
            f"Return ONLY the names, one per line, no numbers, no extra commentary."
        )
        resp = await chat.send_message(UserMessage(text=prompt))
        names = [n.strip(" -*•.0123456789") for n in resp.splitlines() if n.strip()]
        names = [n for n in names if 2 <= len(n) <= 40][:6]
        if not names:
            names = [f"{body.service_type} Pros", f"Block {body.service_type}", f"Sunny {body.service_type}"]
        return NameGenResponse(names=names)
    except Exception as e:
        logger.error(f"Name gen failed: {e}")
        fallbacks = [
            f"{body.service_type} Stars",
            f"Block {body.service_type}",
            f"Tiny {body.service_type} Co",
            f"Sunny {body.service_type}",
            f"{body.service_type} Squad",
            f"Next-Door {body.service_type}",
        ]
        return NameGenResponse(names=fallbacks)


@api_router.post("/ai/logo", response_model=LogoGenResponse)
async def generate_logo(body: LogoGenRequest, parent=Depends(require_role("parent"))):
    try:
        from emergentintegrations.llm.chat import LlmChat, UserMessage
        llm_key = os.environ["EMERGENT_LLM_KEY"]
        chat = LlmChat(
            api_key=llm_key,
            session_id=f"logo-{uuid.uuid4().hex[:8]}",
            system_message="You create adorable kid-business logos.",
        ).with_model("gemini", "gemini-3.1-flash-image-preview").with_params(modalities=["image", "text"])
        vibe = body.vibe or "cheerful, bright, cartoon, clean vector"
        prompt = (
            f"A cute, bold logo for a kid's business called '{body.business_name}' "
            f"which offers {body.service_type}. Style: {vibe}. "
            "Centered mascot or icon on a plain light background. Thick outlines, "
            "rounded shapes, saturated bright colors (sky blue, sunny yellow, coral). "
            "Include a small playful element referencing the service. "
            "No text, no letters, no words — icon only. Square composition."
        )
        text, images = await chat.send_message_multimodal_response(UserMessage(text=prompt))
        if not images:
            raise RuntimeError("No image returned")
        img = images[0]
        return LogoGenResponse(image_base64=img["data"])
    except Exception as e:
        logger.error(f"Logo gen failed: {e}")
        raise HTTPException(status_code=502, detail=f"Logo generation failed: {str(e)[:120]}")


# -------- Kid profiles for parent switcher --------
@api_router.get("/parent/profiles")
async def parent_profiles(parent=Depends(require_role("parent"))):
    """Returns list of {kid, business} pairs for the kid switcher."""
    businesses = await db.businesses.find({"parent_id": parent["id"]}, {"_id": 0}).to_list(500)
    out = []
    for b in businesses:
        kid = await db.users.find_one({"id": b["kid_id"]}, {"_id": 0, "pin_hash": 0}) or {}
        out.append({"business": BusinessPublic(**b).model_dump(), "kid": kid})
    return {"profiles": out}


# -------- Investor ledger --------
class InvestorContribution(BaseModel):
    name: str
    amount: float
    relationship: Optional[str] = None  # 'grandma', 'parent', 'sibling', 'friend', 'other'
    note: Optional[str] = None


@api_router.get("/businesses/{business_id}/investors")
async def list_investors(business_id: str, parent=Depends(require_role("parent"))):
    biz = await db.businesses.find_one(
        {"id": business_id, "parent_id": parent["id"]}, {"_id": 0}
    )
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")
    investors = biz.get("investors") or []
    target = biz.get("investor_target") or 0.0
    total_raised = sum((i.get("amount") or 0) for i in investors)
    return {
        "investors": investors,
        "target": target,
        "total_raised": round(total_raised, 2),
        "progress_pct": round((total_raised / target * 100) if target else 0, 1),
    }


@api_router.post("/businesses/{business_id}/investors")
async def add_investor(
    business_id: str,
    body: InvestorContribution,
    parent=Depends(require_role("parent")),
):
    biz = await db.businesses.find_one(
        {"id": business_id, "parent_id": parent["id"]}, {"_id": 0}
    )
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")
    inv_id = str(uuid.uuid4())
    investor = {
        "id": inv_id,
        "name": body.name,
        "amount": float(body.amount),
        "relationship": body.relationship,
        "note": body.note,
        "contributed_at": iso(now_utc()),
    }
    await db.businesses.update_one(
        {"id": business_id}, {"$push": {"investors": investor}}
    )
    return {"ok": True, "investor": investor}


@api_router.delete("/businesses/{business_id}/investors/{investor_id}")
async def remove_investor(
    business_id: str, investor_id: str, parent=Depends(require_role("parent"))
):
    biz = await db.businesses.find_one(
        {"id": business_id, "parent_id": parent["id"]}, {"_id": 0}
    )
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")
    await db.businesses.update_one(
        {"id": business_id}, {"$pull": {"investors": {"id": investor_id}}}
    )
    return {"ok": True}


@api_router.put("/businesses/{business_id}/investor-target")
async def update_investor_target(
    business_id: str, target: float, parent=Depends(require_role("parent"))
):
    biz = await db.businesses.find_one(
        {"id": business_id, "parent_id": parent["id"]}, {"_id": 0}
    )
    if not biz:
        raise HTTPException(status_code=404, detail="Business not found")
    await db.businesses.update_one(
        {"id": business_id}, {"$set": {"investor_target": float(target)}}
    )
    return {"ok": True, "target": float(target)}


# -------- Canvass (kid door-to-door lead capture) --------
@api_router.post("/canvass/lead")
async def canvass_lead(body: CanvassLeadCreate, kid=Depends(require_role("kid"))):
    biz = await db.businesses.find_one({"kid_id": kid["id"]}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="No business assigned")
    sub_id = str(uuid.uuid4())
    sub = {
        "id": sub_id,
        "business_id": biz["id"],
        "neighbor_name": body.neighbor_name,
        "neighbor_email": f"lead-{sub_id[:8]}@kidcapital.local",
        "address": body.address,
        "notes": body.notes,
        "weekly_price": float(biz["weekly_price"]),
        "status": "active",
        "source": "canvass",
        "lat": body.lat,
        "lng": body.lng,
        "created_at": iso(now_utc()),
    }
    await db.subscriptions.insert_one(sub.copy())

    # Add to today's route immediately if route exists
    today_key = now_utc().strftime("%Y-%m-%d")
    route = await db.routes.find_one({"business_id": biz["id"], "date": today_key}, {"_id": 0})
    stop = {
        "subscription_id": sub_id,
        "neighbor_name": sub["neighbor_name"],
        "address": sub["address"],
        "notes": sub["notes"],
        "weekly_price": sub["weekly_price"],
        "lat": sub["lat"],
        "lng": sub["lng"],
        "completed": False,
        "completed_at": None,
    }
    if route:
        await db.routes.update_one(
            {"id": route["id"]}, {"$push": {"stops": stop}}
        )
    else:
        await db.routes.insert_one(
            {
                "id": str(uuid.uuid4()),
                "business_id": biz["id"],
                "date": today_key,
                "stops": [stop],
                "created_at": iso(now_utc()),
            }
        )
    # Canvass badge
    await _award_badge(kid["id"], "door_knocker", today_key)
    return {"ok": True, "subscription_id": sub_id, "business_id": biz["id"]}


# -------- Work Sessions --------
@api_router.post("/work/start")
async def work_start(body: WorkStartRequest, kid=Depends(require_role("kid"))):
    biz = await db.businesses.find_one({"kid_id": kid["id"]}, {"_id": 0})
    if not biz:
        raise HTTPException(status_code=404, detail="No business")

    # Close any already-active session
    await db.work_sessions.update_many(
        {"kid_id": kid["id"], "ended_at": None},
        {"$set": {"ended_at": iso(now_utc()), "auto_closed": True}},
    )

    today_key = now_utc().strftime("%Y-%m-%d")
    route = await _get_or_create_today_route(biz["id"])

    # Apply optional ordering from frontend (optimized by Google Directions)
    if body.subscription_order:
        order = {sid: i for i, sid in enumerate(body.subscription_order)}
        route["stops"].sort(key=lambda s: order.get(s["subscription_id"], 9999))
        await db.routes.update_one({"id": route["id"]}, {"$set": {"stops": route["stops"]}})

    session_id = str(uuid.uuid4())
    session = {
        "id": session_id,
        "kid_id": kid["id"],
        "business_id": biz["id"],
        "route_id": route["id"],
        "date": today_key,
        "started_at": iso(now_utc()),
        "ended_at": None,
        "stops_log": [],  # {subscription_id, completed_at, lat, lng, seconds_since_start}
    }
    await db.work_sessions.insert_one(session.copy())
    return {"session_id": session_id, "route": route, "started_at": session["started_at"]}


@api_router.get("/work/active")
async def work_active(kid=Depends(require_role("kid"))):
    session = await db.work_sessions.find_one(
        {"kid_id": kid["id"], "ended_at": None}, {"_id": 0}
    )
    if not session:
        return {"active": False}
    route = await db.routes.find_one({"id": session["route_id"]}, {"_id": 0})
    return {"active": True, "session": session, "route": route}


@api_router.post("/work/{session_id}/complete")
async def work_complete_stop(
    session_id: str, body: WorkStopCompleteRequest, kid=Depends(require_role("kid"))
):
    session = await db.work_sessions.find_one({"id": session_id, "kid_id": kid["id"]}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.get("ended_at"):
        raise HTTPException(status_code=400, detail="Session already ended")

    # Mark stop complete in route
    route = await db.routes.find_one({"id": session["route_id"]}, {"_id": 0})
    if not route:
        raise HTTPException(status_code=404, detail="Route not found")

    updated = False
    for s in route["stops"]:
        if s["subscription_id"] == body.subscription_id and not s["completed"]:
            s["completed"] = True
            s["completed_at"] = iso(now_utc())
            updated = True
            break
    if not updated:
        raise HTTPException(status_code=400, detail="Stop not found or already completed")
    await db.routes.update_one({"id": route["id"]}, {"$set": {"stops": route["stops"]}})

    # Append to session log
    started = datetime.fromisoformat(session["started_at"])
    elapsed = (now_utc() - started).total_seconds()
    log_entry = {
        "subscription_id": body.subscription_id,
        "completed_at": iso(now_utc()),
        "lat": body.lat,
        "lng": body.lng,
        "seconds_since_start": round(elapsed, 1),
    }
    await db.work_sessions.update_one(
        {"id": session_id}, {"$push": {"stops_log": log_entry}}
    )

    # Awards
    today_key = route["date"]
    awarded = []
    completed_count = sum(1 for s in route["stops"] if s["completed"])
    total_earned = sum(s["weekly_price"] for s in route["stops"] if s["completed"])
    if completed_count == len(route["stops"]) and len(route["stops"]) > 0:
        awarded += await _award_badge(kid["id"], "route_complete", today_key)
    if completed_count >= 5:
        awarded += await _award_badge(kid["id"], "five_star_hustler", today_key)
    if total_earned >= 50:
        awarded += await _award_badge(kid["id"], "fifty_dollar_day", today_key)
    # Speed badge: stop completed in under 90 seconds from previous
    log_after = await db.work_sessions.find_one({"id": session_id}, {"_id": 0})
    logs = log_after["stops_log"]
    if len(logs) >= 2:
        delta = logs[-1]["seconds_since_start"] - logs[-2]["seconds_since_start"]
        if delta <= 90:
            awarded += await _award_badge(kid["id"], "speed_demon", today_key)
    elif len(logs) == 1 and logs[0]["seconds_since_start"] <= 120:
        awarded += await _award_badge(kid["id"], "quick_start", today_key)

    return {
        "ok": True,
        "completed_count": completed_count,
        "total_earned": round(total_earned, 2),
        "new_badges": awarded,
        "stops_log": logs,
    }


@api_router.post("/work/{session_id}/end")
async def work_end(session_id: str, kid=Depends(require_role("kid"))):
    session = await db.work_sessions.find_one({"id": session_id, "kid_id": kid["id"]}, {"_id": 0})
    if not session:
        raise HTTPException(status_code=404, detail="Session not found")
    if session.get("ended_at"):
        raise HTTPException(status_code=400, detail="Already ended")
    ended_at = now_utc()
    await db.work_sessions.update_one(
        {"id": session_id}, {"$set": {"ended_at": iso(ended_at)}}
    )

    started = datetime.fromisoformat(session["started_at"])
    total_seconds = (ended_at - started).total_seconds()

    route = await db.routes.find_one({"id": session["route_id"]}, {"_id": 0})
    stops = route["stops"] if route else []
    completed = [s for s in stops if s["completed"]]
    total_earned = sum(s["weekly_price"] for s in completed)
    logs = session.get("stops_log", [])

    # Compute per-stop durations
    durations = []
    prev_t = 0.0
    for log in logs:
        durations.append(log["seconds_since_start"] - prev_t)
        prev_t = log["seconds_since_start"]
    avg_stop = (sum(durations) / len(durations)) if durations else 0
    hourly_rate = (total_earned / max(total_seconds, 1)) * 3600

    return {
        "session_id": session_id,
        "duration_seconds": round(total_seconds, 1),
        "completed_count": len(completed),
        "total_count": len(stops),
        "total_earned": round(total_earned, 2),
        "avg_seconds_per_stop": round(avg_stop, 1),
        "hourly_rate": round(hourly_rate, 2),
        "stops_log": logs,
    }


# Mount
@api_router.get("/health")
async def health_check():
    return {"status": "ok"}


app.include_router(api_router)
app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get("CORS_ORIGINS", "*").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
