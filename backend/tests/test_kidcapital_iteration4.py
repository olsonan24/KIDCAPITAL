"""
KidCapital Iteration 4 Backend Tests
=====================================
Tests for:
- Investor CRUD endpoints (list, add, remove, update target)
- Role enforcement (kid cannot access investor endpoints, parent cannot access other parent's business)
- Existing flows still work (auth, business, canvass, work session, routes, analytics, AI, ideas, profiles)
"""

import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get("REACT_APP_BACKEND_URL", "").rstrip("/")

# Test credentials from test_credentials.md
PARENT_EMAIL = "test_parent@test.com"
PARENT_PASSWORD = "testpass123"
KID_USERNAME = "maxninja"
KID_PIN = "1234"


class TestAuthAndSetup:
    """Authentication and setup tests"""

    def test_api_root(self):
        """Test API is running"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert data["message"] == "KidCapital API"
        print(f"API version: {data['version']}")

    def test_parent_login(self):
        """Test parent login returns token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/parent/login",
            json={"email": PARENT_EMAIL, "password": PARENT_PASSWORD},
        )
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert data["user"]["role"] == "parent"
        print(f"Parent login successful: {data['user']['name']}")

    def test_kid_login(self):
        """Test kid login returns token"""
        response = requests.post(
            f"{BASE_URL}/api/auth/kid/login",
            json={"username": KID_USERNAME, "pin": KID_PIN},
        )
        assert response.status_code == 200
        data = response.json()
        assert "token" in data
        assert data["user"]["role"] == "kid"
        print(f"Kid login successful: {data['user']['name']}")


@pytest.fixture(scope="module")
def parent_token():
    """Get parent auth token"""
    response = requests.post(
        f"{BASE_URL}/api/auth/parent/login",
        json={"email": PARENT_EMAIL, "password": PARENT_PASSWORD},
    )
    if response.status_code != 200:
        pytest.skip("Parent login failed")
    return response.json()["token"]


@pytest.fixture(scope="module")
def kid_token():
    """Get kid auth token"""
    response = requests.post(
        f"{BASE_URL}/api/auth/kid/login",
        json={"username": KID_USERNAME, "pin": KID_PIN},
    )
    if response.status_code != 200:
        pytest.skip("Kid login failed")
    return response.json()["token"]


@pytest.fixture(scope="module")
def parent_business_id(parent_token):
    """Get the first business ID for the parent"""
    response = requests.get(
        f"{BASE_URL}/api/businesses/mine",
        headers={"Authorization": f"Bearer {parent_token}"},
    )
    if response.status_code != 200 or not response.json():
        pytest.skip("No businesses found for parent")
    return response.json()[0]["id"]


@pytest.fixture(scope="module")
def other_parent_token():
    """Create another parent and get their token"""
    unique_email = f"test_other_parent_{uuid.uuid4().hex[:8]}@test.com"
    response = requests.post(
        f"{BASE_URL}/api/auth/parent/register",
        json={"email": unique_email, "password": "testpass123", "name": "Other Parent"},
    )
    if response.status_code != 200:
        pytest.skip("Could not create other parent")
    return response.json()["token"]


class TestInvestorCRUD:
    """Investor CRUD endpoint tests"""

    def test_list_investors_empty(self, parent_token, parent_business_id):
        """GET /api/businesses/{id}/investors returns investor data structure"""
        response = requests.get(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        # Verify response structure
        assert "investors" in data
        assert "target" in data
        assert "total_raised" in data
        assert "progress_pct" in data
        assert isinstance(data["investors"], list)
        print(f"Investors list: {len(data['investors'])} investors, target: {data['target']}, raised: {data['total_raised']}")

    def test_add_investor(self, parent_token, parent_business_id):
        """POST /api/businesses/{id}/investors adds an investor"""
        investor_data = {
            "name": "TEST_Grandma Ruth",
            "amount": 50.0,
            "relationship": "grandma",
            "note": "Birthday gift",
        }
        response = requests.post(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {parent_token}"},
            json=investor_data,
        )
        assert response.status_code == 200
        data = response.json()
        assert data["ok"] is True
        assert "investor" in data
        investor = data["investor"]
        assert investor["name"] == "TEST_Grandma Ruth"
        assert investor["amount"] == 50.0
        assert investor["relationship"] == "grandma"
        assert investor["note"] == "Birthday gift"
        assert "id" in investor
        assert "contributed_at" in investor
        print(f"Added investor: {investor['name']} - ${investor['amount']}")
        return investor["id"]

    def test_add_investor_and_verify_persistence(self, parent_token, parent_business_id):
        """POST then GET to verify investor was persisted"""
        # Add investor
        investor_data = {
            "name": "TEST_Uncle Bob",
            "amount": 25.0,
            "relationship": "aunt",
            "note": None,
        }
        add_response = requests.post(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {parent_token}"},
            json=investor_data,
        )
        assert add_response.status_code == 200
        investor_id = add_response.json()["investor"]["id"]

        # Verify via GET
        get_response = requests.get(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        assert get_response.status_code == 200
        data = get_response.json()
        investor_names = [i["name"] for i in data["investors"]]
        assert "TEST_Uncle Bob" in investor_names
        print(f"Verified investor persisted: TEST_Uncle Bob (id: {investor_id})")

    def test_update_investor_target(self, parent_token, parent_business_id):
        """PUT /api/businesses/{id}/investor-target updates target"""
        response = requests.put(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investor-target",
            headers={"Authorization": f"Bearer {parent_token}"},
            params={"target": 200.0},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["ok"] is True
        assert data["target"] == 200.0
        print(f"Updated investor target to: ${data['target']}")

    def test_update_target_and_verify_progress(self, parent_token, parent_business_id):
        """Update target and verify progress_pct calculation"""
        # Set target
        requests.put(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investor-target",
            headers={"Authorization": f"Bearer {parent_token}"},
            params={"target": 100.0},
        )

        # Get investors to check progress
        response = requests.get(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data["target"] == 100.0
        # progress_pct should be calculated based on total_raised / target
        if data["total_raised"] > 0:
            expected_pct = round((data["total_raised"] / 100.0) * 100, 1)
            assert data["progress_pct"] == expected_pct
        print(f"Progress: {data['progress_pct']}% ({data['total_raised']}/{data['target']})")

    def test_remove_investor(self, parent_token, parent_business_id):
        """DELETE /api/businesses/{id}/investors/{investor_id} removes investor"""
        # First add an investor to remove
        add_response = requests.post(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={"name": "TEST_ToRemove", "amount": 10.0},
        )
        assert add_response.status_code == 200
        investor_id = add_response.json()["investor"]["id"]

        # Remove the investor
        delete_response = requests.delete(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors/{investor_id}",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        assert delete_response.status_code == 200
        assert delete_response.json()["ok"] is True

        # Verify removal via GET
        get_response = requests.get(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        investor_ids = [i["id"] for i in get_response.json()["investors"]]
        assert investor_id not in investor_ids
        print(f"Removed investor: {investor_id}")


class TestRoleEnforcement:
    """Role enforcement tests - kid cannot access investor endpoints"""

    def test_kid_cannot_list_investors(self, kid_token, parent_business_id):
        """Kid should get 403 when accessing investor list"""
        response = requests.get(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {kid_token}"},
        )
        assert response.status_code == 403
        print("Kid correctly forbidden from listing investors (403)")

    def test_kid_cannot_add_investor(self, kid_token, parent_business_id):
        """Kid should get 403 when adding investor"""
        response = requests.post(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"name": "Test", "amount": 10.0},
        )
        assert response.status_code == 403
        print("Kid correctly forbidden from adding investor (403)")

    def test_kid_cannot_remove_investor(self, kid_token, parent_business_id):
        """Kid should get 403 when removing investor"""
        response = requests.delete(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors/fake-id",
            headers={"Authorization": f"Bearer {kid_token}"},
        )
        assert response.status_code == 403
        print("Kid correctly forbidden from removing investor (403)")

    def test_kid_cannot_update_target(self, kid_token, parent_business_id):
        """Kid should get 403 when updating investor target"""
        response = requests.put(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investor-target",
            headers={"Authorization": f"Bearer {kid_token}"},
            params={"target": 500.0},
        )
        assert response.status_code == 403
        print("Kid correctly forbidden from updating target (403)")

    def test_other_parent_cannot_access_business(self, other_parent_token, parent_business_id):
        """Another parent should get 404 when accessing different parent's business"""
        response = requests.get(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {other_parent_token}"},
        )
        assert response.status_code == 404
        print("Other parent correctly gets 404 for different parent's business")

    def test_no_auth_cannot_access_investors(self, parent_business_id):
        """No auth should get 401"""
        response = requests.get(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
        )
        assert response.status_code == 401
        print("No auth correctly gets 401")


class TestExistingFlows:
    """Verify existing flows still work"""

    def test_businesses_mine(self, parent_token):
        """GET /api/businesses/mine still works"""
        response = requests.get(
            f"{BASE_URL}/api/businesses/mine",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"Parent has {len(data)} businesses")

    def test_businesses_kid(self, kid_token):
        """GET /api/businesses/kid still works"""
        response = requests.get(
            f"{BASE_URL}/api/businesses/kid",
            headers={"Authorization": f"Bearer {kid_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert data is not None
        assert "name" in data
        print(f"Kid's business: {data['name']}")

    def test_routes_today(self, kid_token):
        """GET /api/routes/today still works"""
        response = requests.get(
            f"{BASE_URL}/api/routes/today",
            headers={"Authorization": f"Bearer {kid_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "stops" in data
        assert "business" in data
        print(f"Today's route: {len(data['stops'])} stops")

    def test_gamification_kid(self, kid_token):
        """GET /api/gamification/kid still works"""
        response = requests.get(
            f"{BASE_URL}/api/gamification/kid",
            headers={"Authorization": f"Bearer {kid_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "work_value" in data
        assert "badges" in data
        assert "streak_days" not in data
        print(f"Kid gamification: ${data['work_value']} in work, {len(data['badges'])} badges")

    def test_analytics_business(self, parent_token, parent_business_id):
        """GET /api/analytics/business/{id} still works"""
        response = requests.get(
            f"{BASE_URL}/api/analytics/business/{parent_business_id}",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "gross_revenue" not in data
        assert "confirmed_cents" in data
        assert data["confirmed_cents"]["kept"] == data["confirmed_cents"]["paid"] - data["confirmed_cents"]["cost"] - data["confirmed_cents"]["refund"]

    def test_ideas_business(self):
        """GET /api/ideas/business still works"""
        response = requests.get(f"{BASE_URL}/api/ideas/business")
        assert response.status_code == 200
        data = response.json()
        assert "ideas" in data
        assert len(data["ideas"]) > 0
        print(f"Business ideas: {len(data['ideas'])} available")

    def test_ideas_business_filtered(self):
        """GET /api/ideas/business with age filter still works"""
        response = requests.get(
            f"{BASE_URL}/api/ideas/business",
            params={"age_range": "4-7"},
        )
        assert response.status_code == 200
        data = response.json()
        assert all(i["age"] == "4-7" for i in data["ideas"])
        print(f"Filtered ideas (4-7): {len(data['ideas'])} available")

    def test_parent_profiles(self, parent_token):
        """GET /api/parent/profiles still works"""
        response = requests.get(
            f"{BASE_URL}/api/parent/profiles",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        assert response.status_code == 200
        data = response.json()
        assert "profiles" in data
        print(f"Parent profiles: {len(data['profiles'])} kid/business pairs")

    def test_public_business(self):
        """GET /api/businesses/public/{slug} still works"""
        response = requests.get(f"{BASE_URL}/api/businesses/public/trashninjas")
        assert response.status_code == 200
        data = response.json()
        assert set(data) == {"name","description","service_type","weekly_price","logo_base64"}
        print(f"Public business: {data['name']}")

    def test_ai_names_endpoint(self, parent_token):
        """Generation is unavailable even with valid credentials."""
        response = requests.post(
            f"{BASE_URL}/api/ai/names",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={"service_type": "Lawn Care", "kid_name": "Test"},
        )
        assert response.status_code in (404,405)


class TestCanvassAndWorkSession:
    """Test canvass and work session flows"""

    def test_canvass_lead(self, kid_token):
        """POST /api/canvass/lead still works"""
        response = requests.post(
            f"{BASE_URL}/api/canvass/lead",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "neighbor_name": "TEST_Canvass_Neighbor",
                "address": "123 Test St",
                "notes": "Test canvass",
            },
        )
        assert response.status_code == 200
        data = response.json()
        assert data["ok"] is True
        assert "subscription_id" in data
        print(f"Canvass lead created: {data['subscription_id']}")

    def test_work_session_flow(self, kid_token):
        """Test work session start/active/end flow"""
        # Start session
        start_response = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []},
        )
        assert start_response.status_code == 200
        session_id = start_response.json()["session_id"]
        print(f"Work session started: {session_id}")

        # Check active
        active_response = requests.get(
            f"{BASE_URL}/api/work/active",
            headers={"Authorization": f"Bearer {kid_token}"},
        )
        assert active_response.status_code == 200
        assert active_response.json()["active"] is True

        # End session
        end_response = requests.post(
            f"{BASE_URL}/api/work/{session_id}/end",
            headers={"Authorization": f"Bearer {kid_token}"},
        )
        assert end_response.status_code == 200
        data = end_response.json()
        assert "duration_seconds" in data
        assert "work_value" in data
        assert "estimated_work_value_per_hour" in data
        print(f"Work session ended: {data['duration_seconds']}s, ${data['work_value']} earned")


class TestCleanup:
    """Cleanup test data"""

    def test_cleanup_test_investors(self, parent_token, parent_business_id):
        """Remove TEST_ prefixed investors"""
        response = requests.get(
            f"{BASE_URL}/api/businesses/{parent_business_id}/investors",
            headers={"Authorization": f"Bearer {parent_token}"},
        )
        if response.status_code == 200:
            investors = response.json()["investors"]
            for inv in investors:
                if inv["name"].startswith("TEST_"):
                    requests.delete(
                        f"{BASE_URL}/api/businesses/{parent_business_id}/investors/{inv['id']}",
                        headers={"Authorization": f"Bearer {parent_token}"},
                    )
                    print(f"Cleaned up investor: {inv['name']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
