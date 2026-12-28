"""Exercise the production entry point with synthetic data and no network."""

import os
from pathlib import Path
import sys
from unittest.mock import patch
from fastapi.testclient import TestClient

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from family_preview import isolated_app


def test_private_family(monkeypatch):
    monkeypatch.setenv("KC_HOSTED", "1")
    monkeypatch.setenv("VERCEL_ENV", "production")
    monkeypatch.setenv("MONGODB_URI", "mongodb://localhost")
    monkeypatch.delenv("JWT_SECRET", raising=False)
    app = isolated_app()
    with TestClient(app) as c:
        with patch.dict(os.environ, VERCEL_ENV="preview"):
            assert c.get("/api/health").json() == {"status": "unconfigured"}
        assert c.get("/api/health").json()["privateFamily"]
        assert c.get("/api/work/active").status_code == 404
        assert c.get("/api/plans").status_code == 404
        assert c.post("/api/subscriptions/checkout").status_code == 404
        account = dict(email="test-owner@example.org", name="Owner", password="abc123")
        registration = "/api/auth/parent/register"
        assert c.post(registration, json=account).status_code == 422
        malformed = c.post(registration, json={"password": "tiny"})
        assert malformed.status_code == 422 and "tiny" not in malformed.text
        account["adult"] = True
        short = c.post(registration, json=dict(account, password="abc12"))
        assert short.status_code == 422 and "abc12" not in short.text
        parent = c.post(registration, json=account).json()
        assert parent["user"]["private_family"]
        adult = {"authorization": "Bearer " + parent["token"]}
        assert c.post(registration, json=account).status_code == 400
        assert c.post("/api/auth/parent/login", json=account).status_code == 200
        details = dict(
            name="Shop",
            service_type="Cups",
            weekly_price=2,
            description="Cups",
            charging="product",
            consent=True,
        )
        a = c.post(
            "/api/businesses", headers=adult, json=dict(details, solo=True)
        ).json()
        data = dict(
            details,
            kid_username="demochild",
            kid_name="Fox",
            kid_pin="335588",
            kid_age_range="8-15",
            plan={"unit": "cup", "estimate": 600, "goal": 20000},
            avatar="🐯",
        )
        assert (
            c.post(
                "/api/businesses", headers=adult, json=dict(data, kid_age_range="bad")
            ).status_code
            == 422
        )
        assert (
            c.post(
                "/api/businesses", headers=adult, json=dict(data, idea_id="private")
            ).status_code
            == 422
        )
        assert (
            c.post(
                "/api/businesses", headers=adult, json=dict(data, kid_pin="1234")
            ).status_code
            == 422
        )
        b = c.post("/api/businesses", headers=adult, json=data).json()
        assert c.post("/api/businesses", headers=adult, json=data).status_code == 400
        assert (
            c.get("/api/businesses/mine", headers=adult).json()[1]["kid_username"]
            == "demochild"
        )
        assert (
            c.put(
                "/api/businesses/" + b["id"] + "/settings",
                headers=adult,
                json={"charging": "product", "supervised": True},
            ).status_code
            == 422
        )
        login = "/api/auth/kid/login"
        kid = dict(username="demochild", pin="335588")
        token = c.post(login, json=kid).json()["token"]
        child = {"authorization": "Bearer " + token}
        assert c.get("/api/books/" + a["id"], headers=child).status_code == 404
        assert c.get("/api/businesses/mine", headers=child).status_code == 403
        book = "/api/books/" + b["id"]
        sale = dict(op="entry", id="first_sale", cents=250)
        assert c.post(book, json=sale, headers=child).status_code == 200
        assert c.get(book, headers=adult).json()["total"]["paid"] == 0
        assert (
            c.post(
                book,
                json=dict(op="approve", id="checked_sale", ref=sale["id"]),
                headers=adult,
            ).status_code
            == 200
        )
        assert c.get(book, headers=child).json()["total"]["paid"] == 250
        learning = "/api/businesses/" + b["id"] + "/learning"
        assert (
            c.put(learning, headers=child, json={"kid_age_range": "4-7"}).status_code
            == 403
        )
        for level in ["4-7", "8-11", "12-15", "16+", "8-15"]:
            assert (
                c.put(
                    learning,
                    headers=adult,
                    json={"kid_age_range": level, "assistance": "audio"},
                ).status_code
                == 200
            )
            assert (
                c.get("/api/businesses/kid", headers=child).json()["kid_age_range"]
                == level
            )
        before = c.get(book, headers=child).json()
        assert before["goal"] == 20000 and before["total"]["cost"] == 0
        batch = dict(
            op="record",
            id="day_bundle",
            day="2020-01-01",
            revision=before["rev"],
            lines=[
                dict(kind="sale", label="Cup", price=200, units=5),
                dict(kind="cost", label="Supplies", price=600),
            ],
        )
        assert c.post(book, json=batch, headers=child).status_code == 200
        assert c.post(book, json=batch, headers=child).status_code == 200
        assert (
            c.post(book, json=dict(batch, id="different_id"), headers=adult).status_code
            == 409
        )
        pending = c.get(book, headers=adult).json()
        assert pending["total"]["paid"] == 250 and len(pending["rows"]) == 3
        assert (
            c.post(
                book,
                headers=child,
                json=dict(op="approve", id="no_self_approve", ref="day_bundle:0"),
            ).status_code
            == 403
        )
        assert (
            c.post(
                book,
                headers=adult,
                json=dict(batch, id="approved_day", revision=pending["rev"]),
            ).status_code
            == 200
        )
        result = c.get(book, headers=adult).json()
        assert result["daily"]["2020-01-01"]["kept"] == 400
        assert result["history"][-1]["replaced"] == ["day_bundle:0", "day_bundle:1"]
        assert result["rows"][1]["status"] == "void"
        assert (
            c.post(
                book,
                headers=child,
                json=dict(op="tour", id="tour_1234", choice="complete"),
            ).status_code
            == 200
        )
        assert c.get(book, headers=child).json()["tour"] == "complete"
        assert c.get(book, headers=adult).json()["tour"] is None
        for _ in range(5):
            assert c.post(login, json=dict(kid, pin="001122")).status_code == 401
        assert c.post(login, json=kid).status_code == 429
        change = "/api/family/pin/" + b["id"]
        password = {"password": account["password"]}
        pin = dict(password, pin="112233")
        assert c.put(change, headers=child, json=pin).status_code == 403
        assert (
            c.put(change, headers=adult, json=dict(pin, password="bad")).status_code
            == 403
        )
        assert c.put(change, headers=adult, json=pin).status_code == 200
        assert c.get(book, headers=child).status_code == 401
        kid["pin"] = pin["pin"]
        assert c.post(login, json=kid).status_code == 200
        assert (
            c.post("/api/family/remove", json=password, headers=adult).status_code
            == 200
        )
        assert c.get(book, headers=adult).status_code == 401
        assert c.post(login, json=kid).status_code == 401
        assert c.post("/api/auth/parent/login", json=account).status_code == 401
