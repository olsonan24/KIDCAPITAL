"""Quick start and single-day review. Run with family_preview.py --port 8736."""

import os, uuid
from pathlib import Path
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8736"
shots = Path(os.getenv("KC_SHOTS", "../Phase4"))
shots.mkdir(exist_ok=True, parents=True)
kid = "kent" + uuid.uuid4().hex[:7]
errors = []


def click(label):
    p.get_by_text(label, exact=True).first.click()


def wait(text):
    p.get_by_text(text, exact=False).first.wait_for()


def fill(label, value):
    p.get_by_label(label, exact=True).first.fill(value)


def shot(name, locator=None):
    p.evaluate("document.fonts.ready")
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), name
    (locator or p).screenshot(
        path=str(shots / (name + ".png")),
        style="[data-sonner-toaster]{display:none!important}.navBar{position:static!important}",
    )


def go():
    global p
    p.goto(url)
    p.get_by_role("button", name="Sell one more").click()
    wait("6 lemonades sold")
    p.get_by_role("link", name="Teach Me About Money", exact=True).click()
    wait("Money explorer")
    assert not p.locator("input[type=password]").count()
    click("More practice · Pip’s Lemonade")
    click("1 · My first stand")
    shot("pip", p.locator(".pipStand"))
    p.goto(url + "/register/parent")
    wait("What will you sell?")
    fill("Child’s nickname", "Kent")
    p.get_by_label("Learning level").select_option("4-7")
    shot("start-1")
    click("Continue")
    wait("Ready to open?")
    fill("Adult nickname", "Lee")
    fill("Adult email", kid + "@example.org")
    p.get_by_test_id("parent-reg-password").fill("abc123")
    assert p.get_by_test_id("parent-reg-password").input_value() == "abc123"
    fill("Kid username", kid)
    fill("6 digit PIN", "123456")
    p.get_by_test_id("adult-consent").check()
    shot("start-2")
    click("Open our business")
    wait("This month")
    assert not p.get_by_text("Skip Tour", exact=True).count()
    print(
        "Two screens to the parent dashboard. Guest lessons, Pip and example controls passed."
    )
    p = child
    p.goto(url + "/login/kid")
    p.get_by_test_id("kid-login-username").fill(kid)
    p.get_by_test_id("kid-login-pin").fill("123456")
    p.get_by_test_id("kid-login-submit").click()
    wait("Hey Kent!")
    shot("kid-beginner")
    p.get_by_role("button", name="Record My Day", exact=True).click()
    click("Continue")
    fill("How many did you sell?", "5")
    wait("$2 × 5 = $10")
    p.once("dialog", lambda d: d.dismiss())
    click("Remove this sale")
    assert p.get_by_label("How many did you sell?").input_value() == "5"
    click("Continue")
    for i, (name, amount) in enumerate(
        [("Lemons", "3"), ("Cups", "2"), ("Sugar", "1")]
    ):
        click("Add Another Expense" if i else "Add Expense")
        p.get_by_label("What did you buy?").nth(i).fill(name)
        p.get_by_label("How much did it cost? ($)").nth(i).fill(amount)
    click("Continue")
    wait("$4.00")
    click("Send to My Grown-Up")
    wait("$4 in profit")
    wait("Nice work, Kent!")
    box = p.get_by_test_id("day-check")
    assert "$0" not in box.inner_text()
    assert "Approve" not in box.inner_text()
    shot("sent", box)
    click("Today")
    p.reload()
    wait("$4 in profit")
    p = parent
    p.reload()
    click("Check your child’s day")
    wait("$4 in profit")
    assert not p.get_by_text("Approve", exact=True).count()
    shot("parent-check", p.get_by_test_id("day-check"))
    click("Approve entire day")
    p.get_by_test_id("day-check").wait_for(state="hidden")
    p = child
    p.reload()
    wait("You’ve made $4 in profit this month!")
    assert not p.get_by_test_id("day-check").count()
    shot("checked-kid")
    print(
        "Cancelled removal retained five sales. $10 minus $6 remained $4 before, during and after one approval."
    )
    for age, key, label in [
        ("8-11", "independent", "What did you sell?"),
        ("12-15", "strategy", "Try a price change"),
        ("16+", "experienced", "Review my financial report"),
    ]:
        p = parent
        p.reload()
        click("Manage")
        p.get_by_role("combobox", name="Learning level").select_option(age)
        click("Save settings")
        wait("Settings saved")
        p = child
        p.reload()
        wait(label)
        shot("kid-" + key)
        if key != "independent":
            click(label)
            wait("Report dates" if key == "experienced" else "What if?")
    print("Four distinct child experiences and age-specific shortcuts passed.")
    assert not errors, errors


with sync_playwright() as app:
    browser = app.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_BIN") or None
    )
    parent, child = [
        browser.new_page(
            viewport={"width": 390, "height": 930}, reduced_motion="reduce"
        )
        for _ in range(2)
    ]
    for page in [parent, child]:
        page.set_default_timeout(10000)
        page.on("pageerror", lambda err: errors.append(str(err)))
    p = parent
    try:
        go()
    except Exception:
        print(p.locator("body").inner_text()[:780], errors)
        raise
    finally:
        browser.close()
