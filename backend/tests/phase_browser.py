"""Run against the disposable family_preview.py only."""

import os
import uuid
from pathlib import Path
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8732"
out = Path(os.environ.get("KC_SHOTS", "../Phase1"))
out.mkdir(exist_ok=True)
suffix = uuid.uuid4().hex[:7]
email = "grown-" + suffix + "@example.org"
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(
        executable_path=os.getenv("CHROMIUM_BIN") or None
    )
    errors = []
    p = browser.new_page(
        viewport={"width": 390, "height": 900}, reduced_motion="reduce"
    )
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("response", lambda r: print(r.status, r.url) if r.status >= 400 else None)
    p.set_default_timeout(10000)

    def visit(path):
        p.goto(url + path)

    def wait(name):
        p.get_by_text(name, exact=False).first.wait_for()

    def click(name):
        p.get_by_text(name, exact=True).first.click()

    def fill(name, value):
        p.get_by_label(name, exact=True).fill(value)

    def forward(n=1):
        for _ in range(n):
            click("Continue")

    def shot(name, width=None):
        if width:
            p.set_viewport_size({"width": width, "height": 900})
        p.evaluate("document.fonts.ready")
        p.screenshot(
            path=str(out / (name + ".png")),
            full_page=True,
            style="[data-sonner-toaster]{visibility:hidden!important}",
        )
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), name

    def setup(idea, name):
        p.get_by_role("combobox", name="Business idea").select_option(idea)
        forward()
        fill("Business name", name)
        forward(3)
        fill("Sales target", "10")
        forward()
        fill("Supplies", "Lemons and cups")
        forward()
        fill("Estimated startup expenses ($)", "24")
        forward()
        click("Skip")
        fill("Savings goal ($)", "200")
        forward(2)
        p.get_by_role("checkbox").check()
        click("Open my business")
        wait("Congratulations!")

    def tour():
        wait("Skip Tour")
        assert (
            p.locator(".scene").evaluate("el=>getComputedStyle(el).animationName")
            == "none"
        )
        click("Pause")
        click("Mute")
        click("Replay Audio")
        p.screenshot(path=str(out / "tour.png"))
        click("Resume")
        forward()
        click("Back")
        forward(6)
        click("Money")
        p.get_by_role("button", name="Record My Day", exact=True).click()
        fill("Practice quantity", "5")
        forward()
        click("Finish Tour")
        p.get_by_text("Skip Tour").wait_for(state="hidden")

    def signin():
        visit("/login/parent")
        p.get_by_test_id("parent-login-email").fill(email)
        p.get_by_test_id("parent-login-password").fill("abc123")
        p.get_by_test_id("parent-login-submit").click()
        wait("This month")

    def kid():
        visit("/login/kid")
        p.get_by_test_id("kid-login-username").fill("sam" + suffix)
        p.get_by_test_id("kid-login-pin").fill("123456")
        p.get_by_test_id("kid-login-submit").click()

    def record():
        p.get_by_role("button", name="Record My Day").click()
        wait("Which day")

    def check():
        visit("/")
        wait("Start your first")
        for width in (320, 390, 768, 1440):
            shot("home-" + str(width), width)
        p.set_viewport_size({"width": 390, "height": 900})
        p.get_by_role("link", name="Start a Business", exact=True).focus()
        p.keyboard.press("Enter")
        click("More children, just me or a detailed plan")
        wait("My family")
        shot("family")
        p.keyboard.press("Tab")
        assert p.evaluate("document.activeElement.matches('button')")
        if p.get_by_text("Read aloud", exact=True).count():
            click("Read aloud")
            click("Mute")
        large = p.add_style_tag(content="html{font-size:150%!important}")
        shot("larger-text")
        large.evaluate("el=>el.remove()")
        forward()
        fill("Number of children", "2")
        forward()
        for name, level in (("Sam", "4–7 · Guided"), ("Fox", "12–15 · Strategy")):
            fill("Nickname", name)
            forward()
            click(level)
            forward()
            click("🐯")
            forward(2)
            fill("Kid username", name.lower() + suffix)
            forward()
            fill("6 digit PIN", "123456")
            forward()
        forward()
        fill("Adult nickname", "Lee")
        forward()
        fill("Adult email", email)
        forward()
        pw = p.get_by_test_id("parent-reg-password")
        pw.fill("abc12")
        assert not pw.evaluate("el=>el.checkValidity()")
        pw.fill("abc123")
        click("Show password")
        assert pw.get_attribute("type") == "text"
        click("Hide password")
        p.get_by_test_id("adult-consent").check()
        click("Create account")
        setup("lemonade", "Sunny Stand")
        shot("certificate")
        click("Next child →")
        setup("cookies", "Fox Bakery")
        click("Go to dashboard")
        assert not p.get_by_text("Skip Tour", exact=True).count()
        wait("This month")
        p.get_by_label("Business", exact=True).select_option("0")
        click("Take a Tour")
        tour()
        wait("$200")
        assert p.get_by_text("$24", exact=True).count() == 0
        print(
            "Registration, two founders, plans, certificate and interactive tour passed"
        )
        click("Sign out")
        kid()
        assert not p.get_by_text("Skip Tour", exact=True).count()
        wait("This month")
        assert not p.get_by_text("Manage", exact=True).count()
        click("Learn")
        p.get_by_text("What did I keep?", exact=False).first.click()
        wait("🟡🟡🟡🟡")
        click("3")
        click("Try new numbers")
        click("4")
        wait("Saved")
        click("Today")
        record()
        forward()
        assert (
            p.get_by_label("How much did you charge", exact=False).input_value() == "2"
        )
        fill("How many did you sell?", "5")
        wait("$2 × 5 = $10")
        shot("sales", 320)
        forward()
        for i, (k, v) in enumerate([("Lemons", "3"), ("Cups", "2"), ("Sugar", "1")]):
            click("Add Another Expense" if i else "Add Expense")
            p.get_by_label("What did you buy?").nth(i).fill(k)
            p.get_by_label("How much did it cost? ($)").nth(i).fill(v)
        forward()
        wait("$4.00")
        shot("report", 390)
        click("Send to My Grown-Up")
        wait("Waiting for your grown-up")
        click("Today")
        wait("$4 in profit")
        shot("waiting", 390)
        p.reload()
        wait("$4 in profit")
        assert not p.get_by_text("Approve", exact=True).count()
        click("Sign out")
        signin()
        wait("Skills learned · 1")
        click("Check your child’s day")
        wait("4 new entries")
        assert not p.get_by_text("Approve", exact=True).count()
        shot("check-day", 390)
        click("Approve entire day")
        wait("Saved")
        p.get_by_test_id("day-check").wait_for(state="hidden")
        click("Today")
        wait("$4")
        click("Money")
        record()
        forward()
        fill("How many did you sell?", "6")
        forward(2)
        wait("$6.00")
        click("Save My Day")
        wait("Correction history")
        p.reload()
        wait("This month")
        wait("$12")
        assert p.get_by_text("$6", exact=True).count() >= 2
        print(
            "Sale, three expenses, child review, parent approval and historical replacement passed"
        )
        click("Update savings")
        click("Set aside money")
        p.get_by_label("Total dollars").fill("2")
        click("Check entry")
        click("Confirm entry")
        wait("Set aside $2")
        p.reload()
        wait("1% complete")
        wait("$2 toward $200")
        wait("$6")
        for width in (320, 390, 768, 1440):
            shot("dashboard-" + str(width), width)
        click("Manage")
        p.get_by_role("combobox", name="Learning level").select_option("8-11")
        click("Save settings")
        wait("Settings saved")
        p.reload()
        click("Manage")
        assert p.get_by_role("combobox", name="Learning level").input_value() == "8-11"
        click("Today")
        record()
        fill("Business day", (date.today() - timedelta(days=2)).isoformat())
        forward()
        click("I didn’t sell anything")
        forward()
        click("Add Expense")
        fill("What did you buy?", "Machine")
        fill("How much did it cost? ($)", "20")
        forward()
        wait("supplies left")
        click("Save My Day")
        wait("Review or correct this day")
        click("Today")
        record()
        fill("Business day", (date.today() - timedelta(days=1)).isoformat())
        forward()
        fill("How many did you sell?", "1")
        forward(2)
        wait("Confirm zero expenses")
        p.get_by_role("checkbox").first.check()
        forward()
        click("Save My Day")
        wait("Review or correct this day")
        click("Review or correct this day")
        forward()
        assert p.get_by_label("How many did you sell?", exact=True).input_value() == "1"
        click("Add Another Sale")
        p.get_by_label("Item or service", exact=True).nth(1).fill("Cookies")
        p.get_by_label("How much did you charge", exact=False).nth(1).fill("1.25")
        p.get_by_label("How many did you sell?", exact=True).nth(1).fill("2")
        forward()
        p.get_by_role("checkbox").first.check()
        forward()
        wait("$4.50")
        click("Save My Day")
        wait("Correction history")
        click("Learn")
        click("🍋 Play the lemonade game")
        wait("Open my stand")
        click("Skip to the weekend challenge")
        wait("Expenses $22")
        shot("weekend")
        visit("/dashboard/parent")
        wait("1% complete")
        assert not p.get_by_text("Skip Tour", exact=True).count()
        print(
            "Learning level, expense-only, zero expenses, game and four widths passed"
        )
        assert not errors, errors

    try:
        check()
    except Exception:
        print(p.locator("body").inner_text()[:1200], errors)
        shot("failure")
        raise
    finally:
        browser.close()
