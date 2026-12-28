"""Run against a dedicated family_preview.py --port 8735 with fictional data."""

from playwright.sync_api import sync_playwright
from datetime import datetime, timezone, timedelta
from pathlib import Path
import os, uuid, requests

url = "http://127.0.0.1:8735"
output = Path(os.getenv("KC_SHOTS", "../Phase3Screens"))
output.mkdir(exist_ok=True)
kid = "bea" + uuid.uuid4().hex[:6]
email = kid + "@example.org"


def post(path, body, token=None):
    r = requests.post(
        url + "/api/" + path,
        json=body,
        headers={"Authorization": "Bearer " + token} if token else {},
        timeout=10,
    )
    assert r.ok, (path, r.status_code, r.text[:150])
    return r.json()


token = post(
    "auth/parent/register", dict(name="Ari", email=email, password="abc123", adult=True)
)["token"]
biz = post(
    "businesses",
    dict(
        name="Citrus Club",
        service_type="Lemonade",
        description="Lemonade",
        kid_name="Bea",
        kid_age_range="4-7",
        kid_username=kid,
        kid_pin="991234",
        consent=True,
        charging="product",
        weekly_price=3,
        mark="🍪",
    ),
    token,
)
path = "books/" + biz["id"]


def write(**body):
    post(path, dict(id=uuid.uuid4().hex, **body), token)


write(op="goal", cents=5000)
for i, n in enumerate([6, 8, 5, 9, 10, 12, 10]):
    write(
        op="record",
        revision=i + 1,
        day=(datetime.now(timezone.utc).date() - timedelta(days=6 - i)).isoformat(),
        lines=[
            dict(kind="sale", price=300, label="Lemonade", units=n),
            dict(kind="cost", label="Supplies", price=n * 100),
        ],
    )


with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None)
    p = browser.new_page(
        viewport={"width": 390, "height": 900}, reduced_motion="reduce"
    )
    p.set_default_timeout(5000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))

    def click(x):
        p.get_by_text(x, exact=True).first.click()

    def shot(k, width):
        p.set_viewport_size(dict(width=width, height=960))
        x = p.locator(".extra:visible").first
        x.screenshot(
            path=str(output / (k + ".png")),
            style=".navBar{position:static!important} [data-sonner-toaster]{visibility:hidden!important}",
        )
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), k

    def fill(label, text):
        p.get_by_label(label, exact=True).first.fill(text)

    try:
        p.goto(url + "/login/parent")
        p.get_by_test_id("parent-login-email").fill(email)
        p.get_by_test_id("parent-login-password").fill("abc123")
        p.get_by_test_id("parent-login-submit").click()
        click("Personal money")
        click("Money received")
        p.get_by_label("Source").select_option("Allowance")
        fill("Amount ($)", "25")
        click("Confirm money received")
        p.locator(".summary3").get_by_text("$25", exact=True).wait_for()
        click("New goal")
        fill("Goal name", "New bike")
        p.get_by_label("Category").select_option("Save")
        fill("Target ($)", "100")
        click("Confirm new goal")
        click("Move money")
        p.locator(".extra form:visible select").select_option("reserve")
        p.locator(".extra form:visible input").fill("15")
        click("Confirm move money")
        p.locator(".summary3").get_by_text("$10", exact=True).wait_for()
        shot("money", 390)
        click("Inventory")
        click("New supply")
        fill("Supply", "Cups")
        fill("Measure (cup, gram, piece)", "pieces")
        fill("Quantity", "100")
        fill("Amount ($)", "5")
        fill("Supplier", "Market")
        click("Confirm new supply")
        click("New recipe")
        fill("Product name", "Lemonade")
        fill("Batch yield", "10")
        fill("Price per product ($)", "3")
        fill("Cups per batch (pieces)", "10")
        click("Confirm new recipe")
        click("Use recipe")
        p.locator(".extra form:visible select").select_option(index=1)
        click("Confirm use recipe")
        p.get_by_text("Cups · 94 pieces left").wait_for()
        shot("stock", 320)
        click("Receipts")
        fill("Supplier", "Market")
        p.locator("input[name=photos]").set_input_files(
            "frontend/public/static/icon192.png"
        )
        click("Attach receipts")
        click("View photo")
        click("Close photo")
        with p.expect_download() as download:
            click("Export all transactions + 1 matching files")
        import zipfile

        assert len(zipfile.ZipFile(download.value.path()).namelist()) == 3
        p.on("dialog", lambda d: d.accept())
        click("Remove")
        p.get_by_text("Export all transactions + 0 matching files").wait_for()
        click("Learn")
        click("Business simulator · 3 levels")
        click("3 · Business owner")
        shot("owner", 1440)
        click("Open for business")
        shot("report", 390)
        click("Replay this day")
        click("Keep original day")
        click("Choose a level")
        click("2 · Grow my business")
        click("Open for business")
        click("Choose a level")
        click("1 · My first stand")
        for t in [
            "🍋 Buy lemons",
            "🥤 Buy cups",
            "Mix drinks",
            "Serve Pip",
            "Serve friends",
            "$6 − $3 = ?",
        ]:
            click(t)
        click("Explore careers")
        p.get_by_label("Interest", exact=True).select_option("Technology")
        p.reload()
        click("Personal money")
        p.locator(".summary3").get_by_text("$10", exact=True).wait_for()
        p = browser.new_page(viewport=dict(width=390, height=900))
        p.set_default_timeout(6000)
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.goto(url + "/register/parent")
        click("Personal money and chores only")
        click("Continue")
        p.get_by_test_id("parent-reg-name").fill("Lou")
        click("Continue")
        p.get_by_test_id("parent-reg-email").fill("lou" + email)
        click("Continue")
        p.get_by_test_id("parent-reg-password").fill("testpass")
        p.get_by_test_id("adult-consent").check()
        click("Create account")
        click("Add child without a business")
        fill("Nickname", "Jo")
        fill("Kid login", "jo" + kid)
        fill("Six-digit PIN", "123654")
        p.locator(".extra input[type=checkbox]").check()
        click("Create child login")
        p.get_by_text("Kid login and PIN", exact=True).wait_for()
        click("New chore")
        fill("Chore", "Laundry")
        p.locator(".extra form:visible input[type=number]").fill("3")
        fill("Due", "2026-12-31")
        p.locator(".extra form:visible select").select_option("7")
        click("Confirm new chore")
        p.get_by_text("Mark complete").wait_for()
        click("Sign out")
        p.wait_for_url(url + "/")
        p.goto(url + "/login/kid")
        p.get_by_test_id("kid-login-username").fill("jo" + kid)
        p.get_by_test_id("kid-login-pin").fill("123654")
        p.get_by_test_id("kid-login-submit").click()
        click("Mark complete")
        p.get_by_text("done · unpaid", exact=False).wait_for()
        assert not p.get_by_text("Approve work").count()
        p.evaluate("navigator.serviceWorker.ready.then(()=>true)")
        p.context.set_offline(True)
        p.goto(url + "/practice")
        p.get_by_text("Check my answer").wait_for()
        assert not errors, errors
        print("Phase 3 browser passed")
    except Exception:
        print(errors, p.locator("body").inner_text()[:1250])
        raise
    finally:
        browser.close()
