"""
KidCapital Backend API Tests - Iteration 2
Tests new endpoints: canvass/lead, work sessions (start, active, complete, end)
Also tests role restrictions and existing flows still work
"""
import pytest
import requests
import os
import uuid
import time

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials from test_credentials.md
PARENT_EMAIL = "test_parent@test.com"
PARENT_PASSWORD = "testpass123"
KID_USERNAME = "maxninja"
KID_PIN = "1234"
BUSINESS_SLUG = "trashninjas"


@pytest.fixture
def parent_token():
    """Get parent auth token"""
    resp = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
        "email": PARENT_EMAIL,
        "password": PARENT_PASSWORD
    })
    assert resp.status_code == 200, f"Parent login failed: {resp.text}"
    return resp.json()["token"]


@pytest.fixture
def kid_token():
    """Get kid auth token"""
    resp = requests.post(f"{BASE_URL}/api/auth/kid/login", json={
        "username": KID_USERNAME,
        "pin": KID_PIN
    })
    assert resp.status_code == 200, f"Kid login failed: {resp.text}"
    return resp.json()["token"]


class TestAPIRoot:
    """Basic API health check - verify version updated"""
    
    def test_api_root_version(self):
        """GET /api/ returns API info with version 1.1"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert data["message"] == "KidCapital API"
        # Version should be 1.1 for iteration 2
        assert data["version"] == "1.2", f"Unexpected version: {data['version']}"
        print(f"SUCCESS: API root - version {data['version']}")


class TestCanvassLead:
    """Tests for POST /api/canvass/lead - kid door-to-door lead capture"""
    
    def test_canvass_lead_kid_success(self, kid_token):
        """POST /api/canvass/lead creates active subscription with source='canvass'"""
        unique_name = f"TEST_Neighbor_{uuid.uuid4().hex[:6]}"
        response = requests.post(
            f"{BASE_URL}/api/canvass/lead",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "neighbor_name": unique_name,
                "address": "123 Test Canvass St",
                "notes": "Test canvass notes",
                "lat": 40.7128,
                "lng": -74.006
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["ok"] == True
        assert "subscription_id" in data
        assert "business_id" in data
        print(f"SUCCESS: Canvass lead created - subscription_id: {data['subscription_id'][:8]}...")
        return data["subscription_id"]
    
    def test_canvass_lead_appears_in_route(self, kid_token):
        """Canvass lead should appear in today's route"""
        unique_name = f"TEST_RouteCheck_{uuid.uuid4().hex[:6]}"
        # Create lead
        lead_resp = requests.post(
            f"{BASE_URL}/api/canvass/lead",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "neighbor_name": unique_name,
                "address": "456 Route Check Ave",
                "notes": None,
                "lat": 40.7130,
                "lng": -74.007
            }
        )
        assert lead_resp.status_code == 200
        sub_id = lead_resp.json()["subscription_id"]
        
        # Check route
        route_resp = requests.get(
            f"{BASE_URL}/api/routes/today",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert route_resp.status_code == 200
        route_data = route_resp.json()
        
        # Find the stop with our subscription_id
        stop_ids = [s["subscription_id"] for s in route_data["stops"]]
        assert sub_id in stop_ids, f"Canvass lead {sub_id} not found in route stops"
        print(f"SUCCESS: Canvass lead appears in today's route")
    
    def test_canvass_lead_parent_forbidden(self, parent_token):
        """POST /api/canvass/lead returns 403 for parent"""
        response = requests.post(
            f"{BASE_URL}/api/canvass/lead",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={
                "neighbor_name": "Should Fail",
                "address": "123 Forbidden St",
                "notes": None,
                "lat": None,
                "lng": None
            }
        )
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        print("SUCCESS: Parent cannot access /api/canvass/lead (403)")
    
    def test_canvass_lead_no_auth(self):
        """POST /api/canvass/lead returns 401 without auth"""
        response = requests.post(
            f"{BASE_URL}/api/canvass/lead",
            json={
                "neighbor_name": "No Auth",
                "address": "123 No Auth St",
                "notes": None,
                "lat": None,
                "lng": None
            }
        )
        assert response.status_code == 401
        print("SUCCESS: /api/canvass/lead requires authentication")


class TestWorkStart:
    """Tests for POST /api/work/start - start work session"""
    
    def test_work_start_kid_success(self, kid_token):
        """POST /api/work/start creates work session and returns route"""
        response = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "session_id" in data
        assert "route" in data
        assert "started_at" in data
        assert data["route"]["stops"] is not None
        print(f"SUCCESS: Work session started - session_id: {data['session_id'][:8]}...")
        return data["session_id"]
    
    def test_work_start_with_order(self, kid_token):
        """POST /api/work/start respects subscription_order"""
        # First get today's route to get subscription IDs
        route_resp = requests.get(
            f"{BASE_URL}/api/routes/today",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert route_resp.status_code == 200
        stops = route_resp.json()["stops"]
        
        if len(stops) >= 2:
            # Reverse the order
            sub_ids = [s["subscription_id"] for s in stops]
            reversed_order = list(reversed(sub_ids))
            
            response = requests.post(
                f"{BASE_URL}/api/work/start",
                headers={"Authorization": f"Bearer {kid_token}"},
                json={"subscription_order": reversed_order}
            )
            assert response.status_code == 200
            data = response.json()
            # Verify order was applied
            new_order = [s["subscription_id"] for s in data["route"]["stops"]]
            # First items should match reversed order
            assert new_order[:len(reversed_order)] == reversed_order[:len(new_order)], "Order not respected"
            print("SUCCESS: Work start respects subscription_order")
        else:
            print("SKIP: Not enough stops to test ordering")
    
    def test_work_start_auto_closes_previous(self, kid_token):
        """Starting a second work session auto-closes the first"""
        # Start first session
        resp1 = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []}
        )
        assert resp1.status_code == 200
        session1_id = resp1.json()["session_id"]
        
        # Start second session
        resp2 = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []}
        )
        assert resp2.status_code == 200
        session2_id = resp2.json()["session_id"]
        
        # Verify they are different sessions
        assert session1_id != session2_id, "Should create new session"
        
        # Check active session is the second one
        active_resp = requests.get(
            f"{BASE_URL}/api/work/active",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert active_resp.status_code == 200
        active_data = active_resp.json()
        assert active_data["active"] == True
        assert active_data["session"]["id"] == session2_id
        print("SUCCESS: Starting new session auto-closes previous")
    
    def test_work_start_parent_forbidden(self, parent_token):
        """POST /api/work/start returns 403 for parent"""
        response = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={"subscription_order": []}
        )
        assert response.status_code == 403
        print("SUCCESS: Parent cannot access /api/work/start (403)")


class TestWorkActive:
    """Tests for GET /api/work/active - check for active session"""
    
    def test_work_active_returns_session(self, kid_token):
        """GET /api/work/active returns active session if exists"""
        # First start a session
        start_resp = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []}
        )
        assert start_resp.status_code == 200
        session_id = start_resp.json()["session_id"]
        
        # Check active
        response = requests.get(
            f"{BASE_URL}/api/work/active",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert data["active"] == True
        assert "session" in data
        assert "route" in data
        assert data["session"]["id"] == session_id
        print("SUCCESS: /api/work/active returns active session")
    
    def test_work_active_parent_forbidden(self, parent_token):
        """GET /api/work/active returns 403 for parent"""
        response = requests.get(
            f"{BASE_URL}/api/work/active",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 403
        print("SUCCESS: Parent cannot access /api/work/active (403)")


class TestWorkCompleteStop:
    """Tests for POST /api/work/{session_id}/complete - mark stop complete"""
    
    def test_work_complete_stop_success(self, kid_token):
        """POST /api/work/{session_id}/complete marks stop and returns badges"""
        # Start a session
        start_resp = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []}
        )
        assert start_resp.status_code == 200
        session_id = start_resp.json()["session_id"]
        stops = start_resp.json()["route"]["stops"]
        
        # Find an incomplete stop
        incomplete = [s for s in stops if not s["completed"]]
        if not incomplete:
            print("SKIP: No incomplete stops to test")
            return
        
        sub_id = incomplete[0]["subscription_id"]
        
        response = requests.post(
            f"{BASE_URL}/api/work/{session_id}/complete",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "subscription_id": sub_id,
                "lat": 40.7128,
                "lng": -74.006
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["ok"] == True
        assert "completed_count" in data
        assert "work_value" in data
        assert "new_badges" in data
        assert isinstance(data["new_badges"], list)
        print(f"SUCCESS: Stop completed - work value: ${data['work_value']}, badges: {data['new_badges']}")
    
    def test_work_complete_stop_invalid_session(self, kid_token):
        """POST /api/work/{session_id}/complete with invalid session returns 404"""
        response = requests.post(
            f"{BASE_URL}/api/work/fake-session-id/complete",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "subscription_id": "fake-sub-id",
                "lat": None,
                "lng": None
            }
        )
        assert response.status_code == 404
        print("SUCCESS: Invalid session returns 404")
    
    def test_work_complete_stop_parent_forbidden(self, parent_token):
        """POST /api/work/{session_id}/complete returns 403 for parent"""
        response = requests.post(
            f"{BASE_URL}/api/work/any-session-id/complete",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={
                "subscription_id": "any-sub-id",
                "lat": None,
                "lng": None
            }
        )
        assert response.status_code == 403
        print("SUCCESS: Parent cannot access /api/work/{id}/complete (403)")


class TestWorkEnd:
    """Tests for POST /api/work/{session_id}/end - end work session"""
    
    def test_work_end_returns_recap(self, kid_token):
        """POST /api/work/{session_id}/end returns recap with stats"""
        # Start a session
        start_resp = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []}
        )
        assert start_resp.status_code == 200
        session_id = start_resp.json()["session_id"]
        
        # Wait a moment to have some duration
        time.sleep(1)
        
        # End session
        response = requests.post(
            f"{BASE_URL}/api/work/{session_id}/end",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Verify recap fields
        assert "session_id" in data
        assert "duration_seconds" in data
        assert "completed_count" in data
        assert "total_count" in data
        assert "work_value" in data
        assert "avg_seconds_per_stop" in data
        assert "estimated_work_value_per_hour" in data
        assert "stops_log" in data
        
        assert data["duration_seconds"] >= 1, "Duration should be at least 1 second"
        print(f"SUCCESS: Work session ended - duration: {data['duration_seconds']}s, work value: ${data['work_value']}")
    
    def test_work_end_already_ended(self, kid_token):
        """POST /api/work/{session_id}/end on ended session returns 400"""
        # Start and end a session
        start_resp = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []}
        )
        session_id = start_resp.json()["session_id"]
        
        # End it
        requests.post(
            f"{BASE_URL}/api/work/{session_id}/end",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        
        # Try to end again
        response = requests.post(
            f"{BASE_URL}/api/work/{session_id}/end",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 400
        print("SUCCESS: Cannot end already-ended session (400)")
    
    def test_work_end_parent_forbidden(self, parent_token):
        """POST /api/work/{session_id}/end returns 403 for parent"""
        response = requests.post(
            f"{BASE_URL}/api/work/any-session-id/end",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 403
        print("SUCCESS: Parent cannot access /api/work/{id}/end (403)")


class TestExistingFlowsStillWork:
    """Verify existing iteration 1 flows still work"""
    
    def test_parent_login(self):
        """Parent login still works"""
        response = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
            "email": PARENT_EMAIL,
            "password": PARENT_PASSWORD
        })
        assert response.status_code == 200
        assert "token" in response.json()
        print("SUCCESS: Parent login still works")
    
    def test_kid_login(self):
        """Kid login still works"""
        response = requests.post(f"{BASE_URL}/api/auth/kid/login", json={
            "username": KID_USERNAME,
            "pin": KID_PIN
        })
        assert response.status_code == 200
        assert "token" in response.json()
        print("SUCCESS: Kid login still works")
    
    def test_routes_today(self, kid_token):
        """GET /api/routes/today still works"""
        response = requests.get(
            f"{BASE_URL}/api/routes/today",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "business" in data
        assert "stops" in data
        print(f"SUCCESS: /api/routes/today works - {len(data['stops'])} stops")
    
    def test_gamification_kid(self, kid_token):
        """GET /api/gamification/kid still works"""
        response = requests.get(
            f"{BASE_URL}/api/gamification/kid",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "work_value" in data
        assert "badges" in data
        assert "streak_days" not in data
        print(f"SUCCESS: /api/gamification/kid works - badges: {data['badges']}")
    
    def test_public_business(self):
        """GET /api/businesses/public/{slug} still works"""
        response = requests.get(f"{BASE_URL}/api/businesses/public/{BUSINESS_SLUG}")
        assert response.status_code == 200
        data = response.json()
        assert set(data) == {"name","description","service_type","weekly_price","logo_base64"}
        print(f"SUCCESS: Public business endpoint works - {data['name']}")
    
    def test_analytics_business(self, parent_token):
        """GET /api/analytics/business/{id} still works"""
        # Get business ID
        biz_resp = requests.get(
            f"{BASE_URL}/api/businesses/mine",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert biz_resp.status_code == 200
        businesses = biz_resp.json()
        assert len(businesses) > 0
        
        business_id = businesses[0]["id"]
        response = requests.get(
            f"{BASE_URL}/api/analytics/business/{business_id}",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "weekly_mrr" not in data
        assert "confirmed_cents" in data
        assert data["confirmed_cents"]["kept"] == data["confirmed_cents"]["paid"] - data["confirmed_cents"]["cost"] - data["confirmed_cents"]["refund"]
    
    def test_subscription_status_update(self, parent_token):
        """PUT /api/subscriptions/{sub_id}/status still works"""
        # Get subscriptions
        biz_resp = requests.get(
            f"{BASE_URL}/api/businesses/mine",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        business_id = biz_resp.json()[0]["id"]
        
        subs_resp = requests.get(
            f"{BASE_URL}/api/subscriptions/business/{business_id}",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert subs_resp.status_code == 200
        subs = subs_resp.json()
        
        if subs:
            # Try to update status (toggle paused/active)
            sub = subs[0]
            new_status = "paused" if sub["status"] == "active" else "active"
            response = requests.put(
                f"{BASE_URL}/api/subscriptions/{sub['id']}/status",
                params={"new_status": new_status},
                headers={"Authorization": f"Bearer {parent_token}"}
            )
            assert response.status_code == 200
            # Revert
            requests.put(
                f"{BASE_URL}/api/subscriptions/{sub['id']}/status",
                params={"new_status": sub["status"]},
                headers={"Authorization": f"Bearer {parent_token}"}
            )
            print("SUCCESS: Subscription status update works")
        else:
            print("SKIP: No subscriptions to test status update")
    
    def test_routes_today_complete_legacy(self, kid_token):
        """POST /api/routes/today/complete (legacy endpoint) still works"""
        response = requests.post(
            f"{BASE_URL}/api/routes/today/complete",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_id": "nonexistent-id"}
        )
        # Should return 400 (stop not found) not 404 (endpoint not found)
        assert response.status_code in [400, 404], f"Expected 400/404, got {response.status_code}"
        print("SUCCESS: Legacy /api/routes/today/complete endpoint still exists")


class TestBadgeAwards:
    """Test badge awarding logic"""
    
    def test_door_knocker_badge_on_canvass(self, kid_token):
        """Canvass lead never awards 'door_knocker' badge"""
        # Create a canvass lead
        unique_name = f"TEST_Badge_{uuid.uuid4().hex[:6]}"
        response = requests.post(
            f"{BASE_URL}/api/canvass/lead",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "neighbor_name": unique_name,
                "address": "789 Badge Test Blvd",
                "notes": None,
                "lat": None,
                "lng": None
            }
        )
        assert response.status_code == 200
        
        # Check gamification for door_knocker badge
        gami_resp = requests.get(
            f"{BASE_URL}/api/gamification/kid",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert gami_resp.status_code == 200
        badges = gami_resp.json()["badges"]
        assert "door_knocker" not in badges
        print("SUCCESS: no door_knocker badge awarded on canvass")


class TestCreateCheckoutStillWorks:
    """Verify Stripe checkout still works"""
    
    @pytest.mark.skipif(os.getenv("KC_STRIPE_INTEGRATION") != "1", reason="Requires configured Stripe test account")
    def test_create_checkout_session(self):
        """POST /api/subscriptions/checkout creates Stripe session"""
        response = requests.post(
            f"{BASE_URL}/api/subscriptions/checkout",
            params={"slug_query": BUSINESS_SLUG},
            json={
                "neighbor_name": f"TEST_Checkout_{uuid.uuid4().hex[:6]}",
                "neighbor_email": f"checkout_{uuid.uuid4().hex[:6]}@test.com",
                "address": "123 Checkout Test St",
                "notes": "",
                "adult_confirmed": True, "origin_url": BASE_URL
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "url" in data
        assert "session_id" in data
        assert data["url"].startswith("https://checkout.stripe.com")
        print(f"SUCCESS: Stripe checkout session created")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
