"""
KidCapital Backend API Tests
Tests all endpoints: auth, businesses, subscriptions, routes, gamification, analytics
"""
import pytest
import requests
import os
import uuid

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')

# Test credentials from test_credentials.md
PARENT_EMAIL = "test_parent@test.com"
PARENT_PASSWORD = "testpass123"
KID_USERNAME = "maxninja"
KID_PIN = "1234"
BUSINESS_SLUG = "trashninjas"


class TestHealthAndRoot:
    """Basic API health checks"""
    
    def test_api_root(self):
        """GET /api/ returns API info"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert data["message"] == "KidCapital API"
        assert data["version"] == "1.2"
        print("SUCCESS: API root endpoint working")


class TestParentAuth:
    """Parent authentication tests"""
    
    def test_parent_register_new_user(self):
        """POST /api/auth/parent/register creates parent & returns JWT"""
        unique_email = f"test_parent_{uuid.uuid4().hex[:8]}@test.com"
        response = requests.post(f"{BASE_URL}/api/auth/parent/register", json={
            "email": unique_email,
            "password": "testpass123",
            "name": "Test Parent"
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "token" in data
        assert "user" in data
        assert data["user"]["role"] == "parent"
        assert data["user"]["email"] == unique_email.lower()
        print(f"SUCCESS: Parent registration works - email: {unique_email}")
    
    def test_parent_register_duplicate_email(self):
        """POST /api/auth/parent/register with existing email returns 400"""
        response = requests.post(f"{BASE_URL}/api/auth/parent/register", json={
            "email": PARENT_EMAIL,
            "password": "testpass123",
            "name": "Duplicate Parent"
        })
        assert response.status_code == 400
        assert "already registered" in response.json().get("detail", "").lower()
        print("SUCCESS: Duplicate email registration blocked")
    
    def test_parent_login_success(self):
        """POST /api/auth/parent/login authenticates parent"""
        response = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
            "email": PARENT_EMAIL,
            "password": PARENT_PASSWORD
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "token" in data
        assert data["user"]["role"] == "parent"
        print("SUCCESS: Parent login works")
    
    def test_parent_login_invalid_credentials(self):
        """POST /api/auth/parent/login with wrong password returns 401"""
        response = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
            "email": PARENT_EMAIL,
            "password": "wrongpassword"
        })
        assert response.status_code == 401
        print("SUCCESS: Invalid parent credentials rejected")


class TestKidAuth:
    """Kid authentication tests"""
    
    def test_kid_login_success(self):
        """POST /api/auth/kid/login with username+pin returns JWT"""
        response = requests.post(f"{BASE_URL}/api/auth/kid/login", json={
            "username": KID_USERNAME,
            "pin": KID_PIN
        })
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "token" in data
        assert data["user"]["role"] == "kid"
        assert data["user"]["username"] == KID_USERNAME.lower()
        print("SUCCESS: Kid login works")
    
    def test_kid_login_invalid_pin(self):
        """POST /api/auth/kid/login with wrong PIN returns 401"""
        response = requests.post(f"{BASE_URL}/api/auth/kid/login", json={
            "username": KID_USERNAME,
            "pin": "9999"
        })
        assert response.status_code == 401
        print("SUCCESS: Invalid kid PIN rejected")


class TestAuthMe:
    """GET /api/auth/me tests"""
    
    def test_auth_me_parent(self):
        """GET /api/auth/me returns current parent user with role"""
        # Login first
        login_resp = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
            "email": PARENT_EMAIL,
            "password": PARENT_PASSWORD
        })
        token = login_resp.json()["token"]
        
        # Get me
        response = requests.get(f"{BASE_URL}/api/auth/me", headers={
            "Authorization": f"Bearer {token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["role"] == "parent"
        assert data["email"] == PARENT_EMAIL.lower()
        print("SUCCESS: /auth/me returns parent user")
    
    def test_auth_me_kid(self):
        """GET /api/auth/me returns current kid user with role"""
        # Login first
        login_resp = requests.post(f"{BASE_URL}/api/auth/kid/login", json={
            "username": KID_USERNAME,
            "pin": KID_PIN
        })
        token = login_resp.json()["token"]
        
        # Get me
        response = requests.get(f"{BASE_URL}/api/auth/me", headers={
            "Authorization": f"Bearer {token}"
        })
        assert response.status_code == 200
        data = response.json()
        assert data["role"] == "kid"
        assert data["username"] == KID_USERNAME.lower()
        print("SUCCESS: /auth/me returns kid user")
    
    def test_auth_me_no_token(self):
        """GET /api/auth/me without token returns 401"""
        response = requests.get(f"{BASE_URL}/api/auth/me")
        assert response.status_code == 401
        print("SUCCESS: /auth/me requires authentication")


class TestBusinesses:
    """Business CRUD tests"""
    
    @pytest.fixture
    def parent_token(self):
        """Get parent auth token"""
        resp = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
            "email": PARENT_EMAIL,
            "password": PARENT_PASSWORD
        })
        return resp.json()["token"]
    
    @pytest.fixture
    def kid_token(self):
        """Get kid auth token"""
        resp = requests.post(f"{BASE_URL}/api/auth/kid/login", json={
            "username": KID_USERNAME,
            "pin": KID_PIN
        })
        return resp.json()["token"]
    
    def test_create_business_parent_only(self, parent_token):
        """POST /api/businesses creates a business + kid account (parent only)"""
        unique_suffix = uuid.uuid4().hex[:6]
        response = requests.post(f"{BASE_URL}/api/businesses", 
            headers={"Authorization": f"Bearer {parent_token}"},
            json={
                "name": f"Test Business {unique_suffix}",
                "description": "Test description",
                "service_type": "Trash Take-Out",
                "weekly_price": 3.50,
                "equipment_cost_weekly": 0.50,
                "kid_name": f"TestKid{unique_suffix}",
                "consent": True, "kid_username": f"testkid{unique_suffix}",
                "kid_pin": "5678"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert data["name"] == f"Test Business {unique_suffix}"
        assert data["weekly_price"] == 3.50
        assert "slug" in data
        assert "kid_id" in data
        print(f"SUCCESS: Business created with slug: {data['slug']}")
    
    def test_get_my_businesses(self, parent_token):
        """GET /api/businesses/mine returns parent's businesses"""
        response = requests.get(f"{BASE_URL}/api/businesses/mine",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        assert len(data) >= 1  # At least the trashninjas business
        print(f"SUCCESS: Parent has {len(data)} businesses")
    
    def test_get_public_business(self):
        """GET /api/businesses/public/{slug} returns public business info without auth"""
        response = requests.get(f"{BASE_URL}/api/businesses/public/{BUSINESS_SLUG}")
        assert response.status_code == 200
        data = response.json()
        assert set(data) == {"name","description","service_type","weekly_price","logo_base64"}
        assert "weekly_price" in data
        print(f"SUCCESS: Public business info retrieved for {BUSINESS_SLUG}")
    
    def test_get_public_business_not_found(self):
        """GET /api/businesses/public/{slug} returns 404 for non-existent slug"""
        response = requests.get(f"{BASE_URL}/api/businesses/public/nonexistent-slug-12345")
        assert response.status_code == 404
        print("SUCCESS: Non-existent business returns 404")
    
    def test_kid_cannot_access_businesses(self, kid_token):
        """Kid cannot hit /api/businesses (role-based access)"""
        response = requests.get(f"{BASE_URL}/api/businesses/mine",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 403
        print("SUCCESS: Kid cannot access /api/businesses/mine")
    
    def test_kid_cannot_create_business(self, kid_token):
        """Kid cannot create business (role-based access)"""
        response = requests.post(f"{BASE_URL}/api/businesses",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "name": "Kid Business",
                "description": "Should fail",
                "service_type": "Trash Take-Out",
                "weekly_price": 2.00,
                "equipment_cost_weekly": 0,
                "kid_name": "Kid",
                "consent": True, "kid_username": "kiduser",
                "kid_pin": "1234"
            }
        )
        assert response.status_code == 403
        print("SUCCESS: Kid cannot create business")


class TestSubscriptionsAndCheckout:
    """Subscription and Stripe checkout tests"""
    
    @pytest.mark.skipif(os.getenv("KC_STRIPE_INTEGRATION") != "1", reason="Requires configured Stripe test account")
    def test_create_checkout_session(self):
        """POST /api/subscriptions/checkout creates Stripe checkout session"""
        response = requests.post(
            f"{BASE_URL}/api/subscriptions/checkout",
            params={"slug_query": BUSINESS_SLUG},
            json={
                "neighbor_name": "Test Neighbor",
                "neighbor_email": f"neighbor_{uuid.uuid4().hex[:6]}@test.com",
                "address": "123 Test Street",
                "notes": "Test notes",
                "adult_confirmed": True, "origin_url": BASE_URL
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "url" in data
        assert "session_id" in data
        assert data["url"].startswith("https://checkout.stripe.com")
        print(f"SUCCESS: Stripe checkout session created - session_id: {data['session_id'][:20]}...")
        return data["session_id"]
    
    @pytest.mark.skipif(os.getenv("KC_STRIPE_INTEGRATION") != "1", reason="Requires configured Stripe test account")
    def test_payment_status_pending(self):
        """GET /api/payments/status/{session_id} returns status (pending is acceptable)"""
        # First create a checkout session
        checkout_resp = requests.post(
            f"{BASE_URL}/api/subscriptions/checkout",
            params={"slug_query": BUSINESS_SLUG},
            json={
                "neighbor_name": "Status Test Neighbor",
                "neighbor_email": f"status_{uuid.uuid4().hex[:6]}@test.com",
                "address": "456 Status Street",
                "notes": "",
                "adult_confirmed": True, "origin_url": BASE_URL
            }
        )
        session_id = checkout_resp.json()["session_id"]
        
        # Check status
        response = requests.get(f"{BASE_URL}/api/payments/status/{session_id}")
        assert response.status_code == 200
        data = response.json()
        assert "status" in data
        assert "payment_status" in data
        # Status should be open/pending since we didn't complete payment
        print(f"SUCCESS: Payment status retrieved - status: {data['status']}, payment_status: {data['payment_status']}")


class TestRoutesAndGamification:
    """Routes and gamification tests"""
    
    @pytest.fixture
    def kid_token(self):
        """Get kid auth token"""
        resp = requests.post(f"{BASE_URL}/api/auth/kid/login", json={
            "username": KID_USERNAME,
            "pin": KID_PIN
        })
        return resp.json()["token"]
    
    @pytest.fixture
    def parent_token(self):
        """Get parent auth token"""
        resp = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
            "email": PARENT_EMAIL,
            "password": PARENT_PASSWORD
        })
        return resp.json()["token"]
    
    def test_get_todays_route_kid(self, kid_token):
        """GET /api/routes/today for kid returns route (may be empty stops)"""
        response = requests.get(f"{BASE_URL}/api/routes/today",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "business" in data
        assert "route_id" in data
        assert "date" in data
        assert "stops" in data
        assert isinstance(data["stops"], list)
        print(f"SUCCESS: Today's route retrieved - {len(data['stops'])} stops")
    
    def test_parent_cannot_access_routes(self, parent_token):
        """Parent cannot hit /api/routes/today (role-based access)"""
        response = requests.get(f"{BASE_URL}/api/routes/today",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 403
        print("SUCCESS: Parent cannot access /api/routes/today")
    
    def test_complete_stop_requires_active_sub(self, kid_token):
        """POST /api/routes/today/complete requires at least one active sub"""
        # Try to complete a non-existent stop
        response = requests.post(f"{BASE_URL}/api/routes/today/complete",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_id": "nonexistent-sub-id"}
        )
        # Should return 400 or 404 since stop doesn't exist
        assert response.status_code in [400, 404]
        print("SUCCESS: Complete stop validates subscription exists")
    
    def test_kid_gamification(self, kid_token):
        """GET /api/gamification/kid returns totals & badges"""
        response = requests.get(f"{BASE_URL}/api/gamification/kid",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "work_value" in data
        assert "total_stops_done" in data
        assert "days_active" in data
        assert "badges" in data
        assert "streak_days" not in data
        print(f"SUCCESS: Gamification data - work value: ${data['work_value']}, badges: {data['badges']}")


class TestAnalytics:
    """Parent analytics tests"""
    
    @pytest.fixture
    def parent_token(self):
        """Get parent auth token"""
        resp = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
            "email": PARENT_EMAIL,
            "password": PARENT_PASSWORD
        })
        return resp.json()["token"]
    
    def test_business_analytics(self, parent_token):
        """GET /api/analytics/business/{business_id} returns financial metrics for parent"""
        # First get business ID
        biz_resp = requests.get(f"{BASE_URL}/api/businesses/mine",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        businesses = biz_resp.json()
        assert len(businesses) > 0, "No businesses found for parent"
        
        business_id = businesses[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/analytics/business/{business_id}",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert "business" in data
        assert "active_subs" in data
        assert "weekly_mrr" not in data
        assert "monthly_mrr_est" not in data
        assert "gross_revenue" not in data
        assert "confirmed_cents" in data
        assert "efficiency_pct" in data
        assert data["confirmed_cents"]["kept"] == data["confirmed_cents"]["paid"] - data["confirmed_cents"]["cost"] - data["confirmed_cents"]["refund"]


class TestSubscriptionManagement:
    """Subscription status management tests"""
    
    @pytest.fixture
    def parent_token(self):
        """Get parent auth token"""
        resp = requests.post(f"{BASE_URL}/api/auth/parent/login", json={
            "email": PARENT_EMAIL,
            "password": PARENT_PASSWORD
        })
        return resp.json()["token"]
    
    def test_list_subscriptions(self, parent_token):
        """GET /api/subscriptions/business/{business_id} lists subscriptions"""
        # Get business ID
        biz_resp = requests.get(f"{BASE_URL}/api/businesses/mine",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        business_id = biz_resp.json()[0]["id"]
        
        response = requests.get(f"{BASE_URL}/api/subscriptions/business/{business_id}",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data, list)
        print(f"SUCCESS: Listed {len(data)} subscriptions")
    
    def test_update_subscription_status_invalid(self, parent_token):
        """PUT /api/subscriptions/{sub_id}/status with invalid status returns 400"""
        response = requests.put(
            f"{BASE_URL}/api/subscriptions/fake-sub-id/status",
            params={"new_status": "invalid_status"},
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 400
        print("SUCCESS: Invalid subscription status rejected")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
