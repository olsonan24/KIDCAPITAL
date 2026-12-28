"""Run against a dedicated family_preview.py --port 8734 with fictional data."""

from playwright.sync_api import sync_playwright
from datetime import datetime, timezone, timedelta
from pathlib import Path
import os, uuid, requests

url = "http://127.0.0.1:8734"
output = Path(os.getenv("KC_SHOTS", "../Round2"))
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
        name="Bea’s Bakery",
        service_type="Cookies",
        description="Cookies",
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
            dict(kind="sale", price=300, label="Cookies", units=n),
            dict(kind="cost", label="Supplies", price=n * 100),
        ],
    )


def check():
    p.goto(url)
    p.get_by_role("button", name="Technology").click()
    p.get_by_role("button", name="3D Printed Letters").click()
    wait("Startup estimate")
    shot("idea")
    click("Start This Business")
    assert "idea=letters" in p.url
    wait("What will you sell?")
    assert p.get_by_label("Business idea", exact=True).input_value() == "letters"
    p.goto(url)
    video = p.locator("video").first
    video.scroll_into_view_if_needed()
    video.evaluate("v=>{v.muted=true;return v.play()}")
    p.wait_for_function('document.querySelector("video").currentTime>0')
    video.evaluate("v=>v.pause()")
    shot("stories", p.locator(".storyShelf"))
    p.goto(url + "/login/kid")
    p.get_by_test_id("kid-login-username").fill(kid)
    p.get_by_test_id("kid-login-pin").fill("991234")
    p.get_by_test_id("kid-login-submit").click()
    wait("This month")
    click("Profit")
    wait("Money dictionary")
    shot("definition")
    click("Open related lesson")
    click("Pause")
    click("Mute")
    click("Unmute")
    click("Play")
    shot("lesson")
    click("Understand")
    click("Practice")
    click("4")
    wait("Try again.")
    click("2")
    wait("That’s right!")
    click("Prove it")
    click("1")
    wait("That’s right!")
    click("Apply it")
    wait("Explain the")
    click("Reflect")
    click("Finish lesson")
    p.locator("dialog[open]").wait_for(state="hidden")
    click("Learn")
    wait("1 of 56")
    shot("center", p.locator(".academy"))
    p.get_by_role("button", name="Next lesson · Coins and bills").click()
    click("Understand")
    for _ in range(4):
        click("Quarter · 25¢")
    wait("You matched $1!")
    shot("coins")
    click("Close")
    p.reload()
    click("Learn")
    wait("1 of 56")
    click("Dictionary")
    p.get_by_label("Find a term").fill("revenue")
    wait("Sales and revenue")
    click("Money")
    click("More money tools")
    click("Reports")
    p.get_by_label("Report dates").select_option("All time")
    wait("7 recorded days")
    assert not p.get_by_text("Export selected CSV").count()
    p.locator(".reports select").nth(1).select_option("savings")
    click("I reviewed my report")
    wait("✓ Report reviewed")
    click("What if?")
    wait("50 units")
    p.get_by_label("Check your math", exact=False).fill("50")
    click("Check my answer")
    wait("Correct!")
    click("Compare a second plan")
    p.get_by_label("Quantity sold").fill("25")
    wait("First · $3 × 50")
    shot("calculator", p.locator("section").filter(has_text="Check your math").last)
    click("Split profit")
    click("Percent")
    p.get_by_label("Savings (%)").fill("40")
    p.get_by_label("Giving (%)").fill("61")
    wait("Stay within available")
    p.get_by_label("Giving (%)").fill("5")
    shot("allocation", p.locator("section").filter(has_text="Give your profit").last)
    click("Send split for approval")
    wait("Waiting for your grown-up to review")
    click("Sign out")
    p.goto(url + "/login/parent")
    p.get_by_test_id("parent-login-email").fill(email)
    p.get_by_test_id("parent-login-password").fill("abc123")
    p.get_by_test_id("parent-login-submit").click()
    wait("1 waiting for you")
    wait("1 lesson")
    shot("coach", p.locator(".coach"))
    click("Know the cost per Cookies?")
    fill = p.get_by_label("Extra cost per unit ($)")
    fill.fill("1")
    click("Save cost note")
    wait("Cost note saved.")
    click("Check a request")
    click("Approve")
    wait("Set aside $48")
    click("Reports")
    p.get_by_label("Report dates").select_option("All time")
    for k in ["paid", "cost", "kept", "cumulative", "savings", "recovery"]:
        p.locator(".reports select").nth(1).select_option(k)
        p.locator(".bars button").first.click()
    p.locator(".reports select").nth(1).select_option("kept")
    for w in (320, 390, 768, 1440):
        p.set_viewport_size({"width": w, "height": 950})
        shot("reports-" + str(w), p.locator(".reports"))
    with p.expect_download() as download:
        click("Export selected CSV")
    result = download.value.path().read_text()
    assert "Total,,,180.00,60.00,0.00,120.00,60,48.00" in result, result[-200:]
    p.get_by_label("Report dates").select_option("Pick dates")
    p.locator(".dates button:enabled").first.click()
    shot("calendar", p.locator(".reports"))
    p.get_by_label("Report dates").select_option("Custom range")
    p.get_by_label("From", exact=True).fill(
        datetime.now(timezone.utc).date().isoformat()
    )
    wait("1 recorded day")
    click("Today")
    wait("1 lesson")
    wait("$48 toward")
    assert not errors, errors
    print(
        "Round 2 passed: video, idea, narrated lesson, dictionary, reload, chart drilldown, date picker, calculator, child split, adult approval and CSV."
    )


with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None)
    p = browser.new_page(
        viewport={"width": 390, "height": 950}, reduced_motion="reduce"
    )
    p.set_default_timeout(8000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))

    def click(text):
        p.get_by_text(text, exact=True).first.click()

    def wait(text):
        p.get_by_text(text, exact=False).first.wait_for()

    def shot(key, locator=None):
        (locator or p).screenshot(
            path=str(output / (key + ".png")),
            style="[data-sonner-toaster]{visibility:hidden!important}.navBar{position:static!important}",
        )
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), key

    try:
        check()
    except Exception:
        print(p.locator("body").inner_text()[:1250], errors)
        raise
    finally:
        browser.close()
