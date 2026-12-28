"""Phase 3 cross-account integration using a disposable hosted database."""

from uuid import uuid4
from io import BytesIO
from pathlib import Path
import sys
from fastapi.testclient import TestClient
from PIL import Image
import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from family_preview import isolated_app


@pytest.fixture()
def family(monkeypatch):
    for key, value in dict(
        KC_HOSTED="1", VERCEL_ENV="production", MONGODB_URI="mongodb://localhost"
    ).items():
        monkeypatch.setenv(key, value)
    with TestClient(isolated_app()) as c:

        def account():
            ident = uuid4().hex
            obj = c.post(
                "/api/auth/parent/register",
                json=dict(
                    email=ident + "@example.org",
                    password="parent1",
                    name="M",
                    adult=True,
                ),
            ).json()
            return {"Authorization": "Bearer " + obj["token"]}

        a, b = account(), account()

        def profile():
            login = dict(username=uuid4().hex, pin="123456")
            kid = c.post(
                "/api/pockets",
                headers=a,
                json=dict(**login, name="Child", consent=True),
            ).json()["id"]
            auth = c.post("/api/auth/kid/login", json=login).json()
            return kid, {"Authorization": "Bearer " + auth["token"]}

        kid, u = profile()
        yield c, a, b, kid, u, profile


def run(c, url, user, op, code=200, **kw):
    rev = c.get(url, headers=user).json()["rev"]
    action = dict(id=str(uuid4()), op=op, rev=rev, **kw)
    result = c.post(url, headers=user, json=action)
    assert result.status_code == code, result.text[:200]
    if code == 200:
        again = c.post(url, headers=user, json=action).json()
        assert again == result.json() and again["rev"] == rev + 1
        return again, action["id"]


def test_wallet_rules_isolation_and_chores(family):
    c, a, b, k, u, profile = family
    sibling, other = profile()
    url = "/api/pockets/" + k
    assert c.get(url, headers=b).status_code == 404
    assert c.get(url, headers=other).status_code == 404
    assert len(c.get("/api/pockets", headers=u).json()) == 1
    assert c.get("/api/businesses/kid", headers=u).json() is None
    assert c.get(url).status_code in (401, 403)

    def entry(x, *args, **kwargs):
        return run(c, url, x, *args, **kwargs)

    _, save = entry(u, "jar", name="Bike", kind="Save", cents=10000)
    _, give = entry(a, "jar", name="Neighbors", kind="Give", cents=500)
    assert (
        c.post(
            url,
            headers=u,
            json=dict(op="jar", id=give, rev=2, kind="Save", name="Other"),
        ).status_code
        == 409
    )
    entry(u, "rules", 403, parts={save: 80})
    entry(a, "rules", 422, parts={save: 80, give: 21})
    entry(a, "rules", parts={save: 50, give: 10})
    entry(u, "receive", 409, kind="Gift", cents=2500)
    entry(u, "receive", kind="Gift", cents=2500, parts={save: 1250, give: 250})
    s, _ = entry(u, "spend", cents=500)
    assert (s["received"], s["spent"], s["free"], s["given"]) == (2500, 500, 500, 0)
    entry(u, "spend", 422, cents=501)
    entry(u, "give", cents=100, ref=give)
    entry(u, "service", name="Shoveled snow", ref=give, note="Working together helped")
    entry(u, "reserve", cents=100, ref=save)
    s, _ = entry(u, "release", cents=25, ref=save)
    assert s["given"] == 100 and s["jars"][give]["balance"] == 150
    assert s["jars"][save]["balance"] == 1325
    _, key = entry(a, "chore", name="Clean", kind="Weekly", cents=200, day="2026-06-01")
    entry(u, "done", ref=key)
    entry(u, "approve", 403, ref=key)
    entry(a, "pay", 422, ref=key)
    s, _ = entry(a, "approve", ref=key)
    assert s["received"] == 2500
    entry(u, "pay", 403, ref=key)
    s, nxt = entry(a, "pay", ref=key, parts={save: 100, give: 20})
    assert s["received"] == 2700 and s["chores"][nxt]["due"] == "2026-06-08"
    entry(a, "pay", 422, ref=key)
    assert (
        c.post(
            url, headers=a, json=dict(op="spend", id=str(uuid4()), rev=1, cents=10)
        ).status_code
        == 409
    )
    assert c.get("/api/pockets/" + sibling, headers=a).json()["free"] == 0
    assert (
        c.post(
            "/api/family/remove", headers=a, json={"password": "parent1"}
        ).status_code
        == 200
    )
    assert c.get(url, headers=u).status_code == 401


@pytest.fixture()
def shop(family):
    c, a, b, k, u, profile = family
    login = uuid4().hex
    bid = c.post(
        "/api/businesses",
        headers=a,
        json=dict(
            name="Shop",
            service_type="Tea",
            description="Tea",
            charging="product",
            weekly_price=2,
            kid_username=login,
            kid_pin="123456",
            kid_name="T",
            consent=True,
        ),
    ).json()["id"]
    u = {
        "Authorization": "Bearer "
        + c.post("/api/auth/kid/login", json=dict(username=login, pin="123456")).json()[
            "token"
        ]
    }
    url = "/api/books/" + bid
    day = c.get(url, headers=a).json()["today"]
    assert (
        c.post(
            url,
            headers=a,
            json=dict(
                id=str(uuid4()),
                op="record",
                revision=0,
                day=day,
                lines=[
                    dict(kind="sale", price=200, units=25, label="Tea"),
                    dict(kind="cost", price=500, label="Cups"),
                ],
            ),
        ).status_code
        == 200
    )
    book = c.get(url, headers=a).json()
    yield c, a, b, u, bid, book
    current = c.get(url, headers=a).json()
    assert current["rev"] == book["rev"] and current["total"] == book["total"]


def test_recipe_consumption_and_waste(shop):
    c, a, b, u, bid, book = shop
    path = "/api/stock/" + bid
    assert c.get(path, headers=u).status_code == 403
    assert c.get(path, headers=b).status_code == 404

    def stock(*args, **kwargs):
        return run(c, path, a, *args, **kwargs)

    _, cups = stock("buy", qty=100000, cents=500, name="Cup", unit="cup", low=5000)
    _, mix = stock("buy", qty=25000, cents=100, name="Tea", unit="bag")
    _, recipe = stock(
        "recipe", qty=4, name="Iced tea", parts={cups: 4000, mix: 2000}, cents=200
    )
    sale = next(x["id"] for x in book["rows"] if x["kind"] == "sale")
    s, _ = stock("sale", ref=recipe, note=sale)
    assert s["items"][cups]["left"] == 75000 and s["items"][cups]["value"] == 375000
    assert s["items"][mix]["left"] == 12500
    stock("sale", 422, ref=recipe, note=sale)
    stock("damage", 422, qty=75001, ref=cups)
    stock("waste", ref=cups, qty=2000)
    stock("count", ref=cups, qty=72000, note="Physical count")
    s, _ = stock("buy", ref=cups, qty=2000, cents=12)
    assert s["items"][cups]["left"] == 74000 and s["items"][cups]["value"] == 372000


def test_private_copies(shop):
    c, a, b, u, bid, book = shop
    path = "/api/receipts/" + bid
    target = path + "/" + next(r["id"] for r in book["rows"] if r["kind"] == "cost")

    def upload(who, data, kind="image/png"):
        return c.post(
            target,
            content=data,
            headers={**who, "Content-Type": kind, "x-read-text": "yes"},
        )

    raw = BytesIO()
    im = Image.new("RGB", (200, 200), "white")
    exif = im.getexif()
    exif[270] = "PRIVATE META"
    im.save(raw, "PNG", exif=exif)
    assert upload(u, raw.getvalue()).status_code == 403
    assert upload(b, raw.getvalue()).status_code == 404
    assert upload(a, b"broken").status_code == 422
    assert upload(a, b"a" * 2100000).status_code == 413
    assert upload(a, raw.getvalue(), "image/jpeg").status_code == 422
    key = upload(a, raw.getvalue()).json()["id"]
    assert upload(a, raw.getvalue()).json()["id"] == key
    pdf = BytesIO()
    im.save(pdf, "PDF")
    r = upload(a, pdf.getvalue(), "application/pdf")
    assert r.status_code == 200, r.text[:120]
    assert len(c.get(path, headers=a).json()) == 2
    copy = path + "/copy/" + key
    assert c.get(copy, headers=u).status_code == 403
    assert c.get(copy, headers=b).status_code == 404
    assert c.get(copy).status_code in (401, 403)
    r = c.get(copy, headers=a)
    assert r.content.startswith(b"\xff\xd8") and b"PRIVATE META" not in r.content
    assert "no-store" in r.headers["Cache-Control"]
    assert c.delete(copy, headers=u).status_code == 403
    assert c.delete(copy, headers=a).status_code == 200
    assert c.get(copy, headers=a).status_code == 404
    from kc_api.slips import hints

    assert hints("Store\n2026-01-01\nCups 2.00\nTotal $2.00") == dict(
        merchant="Store", date="2026-01-01", total="2.00", items=["Cups 2.00"]
    )
