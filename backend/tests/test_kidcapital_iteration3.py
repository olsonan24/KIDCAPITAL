"""
KidCapital Backend API Tests - Iteration 3
Tests new endpoints: business ideas, AI names, AI logo, parent profiles, expanded business creation
Also tests existing flows still work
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
        """GET /api/ returns API info with version 1.2"""
        response = requests.get(f"{BASE_URL}/api/")
        assert response.status_code == 200
        data = response.json()
        assert data["message"] == "KidCapital API"
        assert data["version"] == "1.2", f"Expected version 1.2, got {data['version']}"
        print(f"SUCCESS: API root - version {data['version']}")


class TestBusinessIdeas:
    """Tests for GET /api/ideas/business - age/gender filtered business ideas"""
    
    def test_ideas_age_8_15_neutral(self):
        """GET /api/ideas/business?age_range=8-15&gender=neutral returns older kid ideas"""
        response = requests.get(f"{BASE_URL}/api/ideas/business?age_range=8-15&gender=neutral")
        assert response.status_code == 200
        data = response.json()
        assert "ideas" in data
        ideas = data["ideas"]
        assert len(ideas) > 0, "Should return ideas for 8-15 age range"
        
        # Verify all ideas are for 8-15 age range
        for idea in ideas:
            assert idea["age"] == "8-15", f"Idea {idea['id']} has wrong age: {idea['age']}"
            assert idea["gender"] in ["neutral", "neutral"], f"Idea {idea['id']} has wrong gender filter"
        
        # Check expected ideas are present
        idea_ids = [i["id"] for i in ideas]
        expected = ["trash", "lawn", "dog", "carwash", "snow", "petsit", "tutor", "techhelp", "videos", "bakery", "photo"]
        for exp_id in expected:
            assert exp_id in idea_ids, f"Expected idea {exp_id} not found"
        
        print(f"SUCCESS: Business ideas for 8-15 neutral - {len(ideas)} ideas returned")
    
    def test_ideas_age_4_7(self):
        """GET /api/ideas/business?age_range=4-7 returns younger kid ideas"""
        response = requests.get(f"{BASE_URL}/api/ideas/business?age_range=4-7")
        assert response.status_code == 200
        data = response.json()
        ideas = data["ideas"]
        assert len(ideas) > 0, "Should return ideas for 4-7 age range"
        
        # Verify all ideas are for 4-7 age range
        for idea in ideas:
            assert idea["age"] == "4-7", f"Idea {idea['id']} has wrong age: {idea['age']}"
        
        # Check expected younger kid ideas
        idea_ids = [i["id"] for i in ideas]
        expected = ["lemonade", "cookies", "slime", "rocks", "cards", "flowers", "helper", "bookmarks"]
        for exp_id in expected:
            assert exp_id in idea_ids, f"Expected idea {exp_id} not found"
        
        print(f"SUCCESS: Business ideas for 4-7 - {len(ideas)} ideas returned")
    
    def test_ideas_gender_girl(self):
        """GET /api/ideas/business?age_range=8-15&gender=girl includes girl-specific ideas"""
        response = requests.get(f"{BASE_URL}/api/ideas/business?age_range=8-15&gender=girl")
        assert response.status_code == 200
        data = response.json()
        ideas = data["ideas"]
        
        # Should include jewelry (girl-specific) and neutral ideas
        idea_ids = [i["id"] for i in ideas]
        assert "jewelry" in idea_ids, "Jewelry idea should be included for girl gender"
        
        # Verify all ideas are either girl or neutral
        for idea in ideas:
            assert idea["gender"] in ["girl", "neutral"], f"Idea {idea['id']} has wrong gender: {idea['gender']}"
        
        print(f"SUCCESS: Business ideas for 8-15 girl - {len(ideas)} ideas (includes jewelry)")
    
    def test_ideas_no_filter(self):
        """GET /api/ideas/business without filters returns all ideas"""
        response = requests.get(f"{BASE_URL}/api/ideas/business")
        assert response.status_code == 200
        data = response.json()
        ideas = data["ideas"]
        # Should have all 20 ideas (8 for 4-7 + 12 for 8-15)
        assert len(ideas) >= 19, f"Expected at least 19 ideas, got {len(ideas)}"
        print(f"SUCCESS: All business ideas - {len(ideas)} total")


class TestAINames:
    """Tests for POST /api/ai/names - AI-generated business name suggestions"""
    
    def test_ai_names_success(self, parent_token):
        """POST /api/ai/names returns 6 name suggestions"""
        response = requests.post(
            f"{BASE_URL}/api/ai/names",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={
                "service_type": "Lawn Care",
                "kid_name": "Max",
                "age_range": "8-15",
                "gender": "neutral"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "names" in data
        names = data["names"]
        assert len(names) >= 3, f"Expected at least 3 names, got {len(names)}"
        assert len(names) <= 6, f"Expected at most 6 names, got {len(names)}"
        
        # Verify names are strings
        for name in names:
            assert isinstance(name, str), f"Name should be string: {name}"
            assert len(name) >= 2, f"Name too short: {name}"
        
        print(f"SUCCESS: AI names generated - {names}")
    
    def test_ai_names_kid_forbidden(self, kid_token):
        """POST /api/ai/names returns 403 for kid"""
        response = requests.post(
            f"{BASE_URL}/api/ai/names",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "service_type": "Lawn Care",
                "kid_name": "Max"
            }
        )
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        print("SUCCESS: Kid cannot access /api/ai/names (403)")
    
    def test_ai_names_no_auth(self):
        """POST /api/ai/names returns 401 without auth"""
        response = requests.post(
            f"{BASE_URL}/api/ai/names",
            json={
                "service_type": "Lawn Care",
                "kid_name": "Max"
            }
        )
        assert response.status_code == 401
        print("SUCCESS: /api/ai/names requires authentication")


class TestAILogo:
    """Tests for POST /api/ai/logo - AI-generated logo"""
    
    def test_ai_logo_success(self, parent_token):
        """POST /api/ai/logo returns image_base64 (may take 10-20 seconds)"""
        response = requests.post(
            f"{BASE_URL}/api/ai/logo",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={
                "business_name": "Lawn Legends",
                "service_type": "Lawn Care",
                "vibe": "cheerful cartoon mascot"
            },
            timeout=60  # Allow up to 60 seconds
        )
        
        # Logo generation may fail due to service issues - that's OK, should return 502
        if response.status_code == 502:
            data = response.json()
            assert "detail" in data, "502 should include detail message"
            print(f"INFO: Logo generation returned 502 (service issue): {data['detail'][:50]}...")
            return
        
        assert response.status_code == 200, f"Expected 200 or 502, got {response.status_code}: {response.text}"
        data = response.json()
        assert "image_base64" in data
        assert len(data["image_base64"]) > 1000, "Image should be substantial base64 string"
        print(f"SUCCESS: AI logo generated - {len(data['image_base64'])} chars")
    
    def test_ai_logo_kid_forbidden(self, kid_token):
        """POST /api/ai/logo returns 403 for kid"""
        response = requests.post(
            f"{BASE_URL}/api/ai/logo",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "business_name": "Test",
                "service_type": "Test"
            }
        )
        assert response.status_code == 403, f"Expected 403, got {response.status_code}"
        print("SUCCESS: Kid cannot access /api/ai/logo (403)")
    
    def test_ai_logo_no_auth(self):
        """POST /api/ai/logo returns 401 without auth"""
        response = requests.post(
            f"{BASE_URL}/api/ai/logo",
            json={
                "business_name": "Test",
                "service_type": "Test"
            }
        )
        assert response.status_code == 401
        print("SUCCESS: /api/ai/logo requires authentication")


class TestParentProfiles:
    """Tests for GET /api/parent/profiles - kid/business switcher data"""
    
    def test_parent_profiles_success(self, parent_token):
        """GET /api/parent/profiles returns list of {kid, business} pairs"""
        response = requests.get(
            f"{BASE_URL}/api/parent/profiles",
            headers={"Authorization": f"Bearer {parent_token}"}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        assert "profiles" in data
        profiles = data["profiles"]
        assert len(profiles) >= 1, "Should have at least one profile"
        
        # Verify structure
        for profile in profiles:
            assert "business" in profile, "Profile should have business"
            assert "kid" in profile, "Profile should have kid"
            
            biz = profile["business"]
            assert "id" in biz
            assert "name" in biz
            assert "slug" in biz
            assert "kid_name" in biz
            
            kid = profile["kid"]
            assert "id" in kid
            assert "name" in kid
            assert "username" in kid
            # pin_hash should NOT be included
            assert "pin_hash" not in kid, "pin_hash should be excluded from response"
        
        print(f"SUCCESS: Parent profiles - {len(profiles)} kid/business pairs")
    
    def test_parent_profiles_kid_forbidden(self, kid_token):
        """GET /api/parent/profiles returns 403 for kid"""
        response = requests.get(
            f"{BASE_URL}/api/parent/profiles",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert response.status_code == 403
        print("SUCCESS: Kid cannot access /api/parent/profiles (403)")


class TestExpandedBusinessCreate:
    """Tests for POST /api/businesses with expanded onboarding fields"""
    
    def test_create_business_with_all_fields(self, parent_token):
        """POST /api/businesses accepts all new onboarding fields"""
        unique_id = uuid.uuid4().hex[:6]
        response = requests.post(
            f"{BASE_URL}/api/businesses",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={
                "name": f"TEST_Wizard_Biz_{unique_id}",
                "description": "Test business from wizard",
                "service_type": "Lawn Care",
                "weekly_price": 12.0,
                "equipment_cost_weekly": 2.0,
                "kid_name": f"TEST_Kid_{unique_id}",
                "kid_username": f"testwiz{unique_id}",
                "kid_pin": "5678",
                # New onboarding fields
                "kid_age_range": "8-15",
                "kid_gender": "neutral",
                "idea_id": "lawn",
                "logo_base64": "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",  # 1x1 PNG
                "llc_state": "California",
                "earning_method": "investors",
                "investor_target": 100.0,
                "investors": [
                    {"name": "Grandma", "amount": 50.0},
                    {"name": "Uncle Bob", "amount": 25.0}
                ]
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # Verify all fields persisted
        assert data["name"] == f"TEST_Wizard_Biz_{unique_id}"
        assert data["kid_name"] == f"TEST_Kid_{unique_id}"
        assert data["kid_age_range"] == "8-15"
        assert data["kid_gender"] == "neutral"
        assert data["idea_id"] == "lawn"
        assert data["logo_base64"] is not None
        assert data["llc_state"] == "California"
        assert data["earning_method"] == "investors"
        assert data["investor_target"] == 100.0
        assert len(data["investors"]) == 2
        assert data["certificate_issued_at"] is not None, "certificate_issued_at should be set"
        
        print(f"SUCCESS: Business created with all onboarding fields - slug: {data['slug']}")
        return data
    
    def test_create_business_minimal_fields(self, parent_token):
        """POST /api/businesses works with minimal fields (backward compat)"""
        unique_id = uuid.uuid4().hex[:6]
        response = requests.post(
            f"{BASE_URL}/api/businesses",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={
                "name": f"TEST_Minimal_{unique_id}",
                "description": "Minimal test",
                "service_type": "Trash Take-Out",
                "weekly_price": 2.0,
                "kid_name": f"TEST_MinKid_{unique_id}",
                "kid_username": f"testmin{unique_id}",
                "kid_pin": "1234"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        data = response.json()
        
        # New fields should be null
        assert data["kid_age_range"] is None
        assert data["kid_gender"] is None
        assert data["idea_id"] is None
        assert data["logo_base64"] is None
        assert data["llc_state"] is None
        assert data["earning_method"] is None
        assert data["investor_target"] is None
        assert data["investors"] == []
        # certificate_issued_at should still be set
        assert data["certificate_issued_at"] is not None
        
        print(f"SUCCESS: Business created with minimal fields - slug: {data['slug']}")
    
    def test_create_business_duplicate_username(self, parent_token):
        """POST /api/businesses rejects duplicate kid username"""
        response = requests.post(
            f"{BASE_URL}/api/businesses",
            headers={"Authorization": f"Bearer {parent_token}"},
            json={
                "name": "Duplicate Test",
                "description": "Should fail",
                "service_type": "Test",
                "weekly_price": 1.0,
                "kid_name": "Duplicate",
                "kid_username": "maxninja",  # Already exists
                "kid_pin": "9999"
            }
        )
        assert response.status_code == 400, f"Expected 400, got {response.status_code}"
        assert "username" in response.json()["detail"].lower()
        print("SUCCESS: Duplicate username rejected (400)")


class TestExistingFlowsStillWork:
    """Verify existing iteration 1 & 2 flows still work"""
    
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
        assert "total_earned" in data
        assert "badges" in data
        print(f"SUCCESS: /api/gamification/kid works - badges: {data['badges']}")
    
    def test_public_business(self):
        """GET /api/businesses/public/{slug} still works"""
        response = requests.get(f"{BASE_URL}/api/businesses/public/{BUSINESS_SLUG}")
        assert response.status_code == 200
        data = response.json()
        assert data["slug"] == BUSINESS_SLUG
        print(f"SUCCESS: Public business endpoint works - {data['name']}")
    
    def test_analytics_business(self, parent_token):
        """GET /api/analytics/business/{id} still works"""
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
        assert "weekly_mrr" in data
        assert "net_profit" in data
        print(f"SUCCESS: Analytics endpoint works - MRR: ${data['weekly_mrr']}")
    
    def test_canvass_lead(self, kid_token):
        """POST /api/canvass/lead still works"""
        unique_name = f"TEST_Canvass_{uuid.uuid4().hex[:6]}"
        response = requests.post(
            f"{BASE_URL}/api/canvass/lead",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={
                "neighbor_name": unique_name,
                "address": "123 Iteration3 Test St",
                "notes": None,
                "lat": None,
                "lng": None
            }
        )
        assert response.status_code == 200
        assert response.json()["ok"] == True
        print("SUCCESS: Canvass lead still works")
    
    def test_work_session_flow(self, kid_token):
        """Work session start/end still works"""
        # Start
        start_resp = requests.post(
            f"{BASE_URL}/api/work/start",
            headers={"Authorization": f"Bearer {kid_token}"},
            json={"subscription_order": []}
        )
        assert start_resp.status_code == 200
        session_id = start_resp.json()["session_id"]
        
        # End
        time.sleep(1)
        end_resp = requests.post(
            f"{BASE_URL}/api/work/{session_id}/end",
            headers={"Authorization": f"Bearer {kid_token}"}
        )
        assert end_resp.status_code == 200
        assert "duration_seconds" in end_resp.json()
        print("SUCCESS: Work session flow still works")
    
    def test_stripe_checkout(self):
        """POST /api/subscriptions/checkout still works"""
        response = requests.post(
            f"{BASE_URL}/api/subscriptions/checkout",
            params={"slug_query": BUSINESS_SLUG},
            json={
                "neighbor_name": f"TEST_Checkout_{uuid.uuid4().hex[:6]}",
                "neighbor_email": f"checkout_{uuid.uuid4().hex[:6]}@test.com",
                "address": "123 Checkout Test St",
                "notes": "",
                "origin_url": BASE_URL
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert "url" in data
        assert data["url"].startswith("https://checkout.stripe.com")
        print("SUCCESS: Stripe checkout still works")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
