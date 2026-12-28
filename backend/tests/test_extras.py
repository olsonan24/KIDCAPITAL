import uuid
from io import BytesIO
import pytest
from PIL import Image
from fastapi.testclient import TestClient
from test_family_hosted import isolated_app


@pytest.fixture
def api(monkeypatch):
    monkeypatch.setenv("KC_HOSTED", "1")
    monkeypatch.setenv("VERCEL_ENV", "production")
    monkeypatch.setenv("MONGODB_URI", "mongodb://localhost")
    with TestClient(isolated_app()) as c:

        def parent():
            r = c.post(
                "/api/auth/parent/register",
                json=dict(
                    name="Adult",
                    adult=True,
                    email=uuid.uuid4().hex + "@example.org",
                    password="testpass",
                ),
            )
            return {"Authorization": "Bearer " + r.json()["token"]}

        adult = parent()
        child = uuid.uuid4().hex
        b = c.post(
            "/api/businesses",
            headers=adult,
            json=dict(
                name="Cart",
                service_type="Cups",
                description="Cups",
                charging="product",
                weekly_price=2,
                consent=True,
                kid_name="Fox",
                kid_username=child,
                kid_pin="123456",
            ),
        ).json()
        kid = {
            "Authorization": "Bearer "
            + c.post(
                "/api/auth/kid/login", json=dict(username=child, pin="123456")
            ).json()["token"]
        }
        yield c, b["id"], adult, kid, parent()


def test_personal(api):
    c, b, a, k, other = api
    user = c.get("/api/pockets", headers=k).json()[0]["id"]
    path = "/api/extras/wallet/" + user
    assert c.get(path, headers=other).status_code == 403

    def post(rev, op, h=a, status=200, **kw):
        r = c.post(
            path, json=dict(id="action00" + str(rev), rev=rev, op=op, **kw), headers=h
        )
        assert r.status_code == status, r.text
        return r.json()

    post(0, "chore", name="Bin", date="2026-12-01", qty=7, cents=2500)
    assert post(1, "done", k, ref="action000")["received"] == 0
    post(2, "approve", k, 409, ref="action000")
    assert post(2, "approve", ref="action000")["received"] == 0
    post(3, "goal", name="Books", unit="Save", cents=5000)
    post(4, "rules", parts={"action003": 60})
    for _ in range(2):
        d = post(5, "pay", ref="action000", parts={"action003": 1500})
        assert d["received"] == 2500 and d["chores"][1]["due"] == "2026-12-08"
    d = post(6, "purchase", k, name="Pen", cents=500)
    assert d["spent"] == 500 and d["goals"][0]["balance"] == 1500
    post(7, "purchase", k, 422, name="Book", cents=501)
    post(7, "goal", name="Help", unit="Give", cents=400)
    post(8, "reserve", ref="action007", cents=400)
    assert post(9, "give", ref="action007", cents=200)["given"] == 200
    assert c.get("/api/books/" + b, headers=a).json()["rows"] == []
    assert (
        c.post(
            "/api/pockets",
            headers=a,
            json=dict(name="B", username=uuid.uuid4().hex, pin="654321", consent=True),
        ).status_code
        == 200
    )


def test_stock_receipt(api):
    c, b, a, k, other = api
    book = "/api/books/" + b
    for kind, n in [("cost", 500), ("sale", 5000)]:
        r = c.post(
            book,
            headers=a,
            json=dict(
                op="entry",
                id="sample00" + kind,
                kind=kind,
                cents=n,
                units=25 if kind == "sale" else 1,
            ),
        )
        assert r.status_code == 200, r.text
    path = "/api/extras/stock/" + b

    def post(rev, op, status=200, **kw):
        r = c.post(
            path, headers=a, json=dict(id="stock000" + str(rev), rev=rev, op=op, **kw)
        )
        assert r.status_code == status, r.text
        return r.json()

    post(0, "buy", name="Cup", unit="piece", date="2025-01-01", qty=100, cents=500)
    post(1, "recipe", name="Juice", qty=1, cents=200, parts={"stock0000": 1})
    d = post(2, "produce", ref="stock0001", sale="sample00sale")
    assert d["items"][0]["left"] == 75000000 and d["items"][0]["cost"] == 5
    post(3, "produce", 422, ref="stock0001", sale="sample00sale")
    post(3, "waste", 422, ref="stock0000", qty=76)
    assert post(3, "undo", sale="sample00sale")["items"][0]["left"] == 100000000
    receipts = "/api/receipts/" + b
    for h in (k, other):
        assert c.get(path, headers=h).status_code == 403
        assert c.get(receipts, headers=h).status_code == 403
    f = BytesIO()
    Image.new("RGB", (15, 15)).save(f, "PNG")
    url = receipts + "/" + str(uuid.uuid4()) + "?ref=sample00cost"
    assert c.put(url, headers=a, content=b"bad").status_code == 422
    for _ in range(2):
        assert c.put(url, headers=a, content=f.getvalue()).status_code == 200
    docs = c.get(receipts, headers=a).json()
    assert len(docs) == 1 and "data" not in docs[0]
    one = receipts + "/" + docs[0]["_id"]
    assert c.get(one, headers=k).status_code == 403
    assert c.get(one, headers=a).content.startswith(b"\xff\xd8")
    assert c.delete(one, headers=other).status_code == 403
    assert c.delete(one, headers=a).status_code == 200
    assert c.get(one, headers=a).status_code == 404
    assert c.get(book, headers=a).json()["total"]["kept"] == 4500
