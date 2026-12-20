"""Run alongside local_preview.py, using a built preview and synthetic users."""

import os
from pathlib import Path
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8731"
out = Path(os.getenv("KC_SHOTS", "../screens"))
out.mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None)
    errors = []

    def snap(name):
        page.screenshot(
            path=str(out / (name + ".png")),
            full_page=True,
            style="[data-sonner-toaster]{visibility:hidden!important}",
        )
        assert page.evaluate(
            "document.documentElement.scrollWidth<=window.innerWidth"
        ), name

    def click(v):
        page.get_by_text(v, exact=True).first.click()

    def wait(v):
        page.get_by_text(v, exact=False).first.wait_for()

    def fill(key, v):
        page.get_by_test_id(key).fill(v)

    def login(kid=False, email="test_parent@test.com"):
        page.goto(url + ("/login/kid" if kid else "/login/parent"))
        prefix = "kid-login-" if kid else "parent-login-"
        fill(prefix + ("username" if kid else "email"), "maxninja" if kid else email)
        fill(prefix + ("pin" if kid else "password"), "1234" if kid else "testpass123")
        page.get_by_test_id(prefix + "submit").click()
        wait("Today")

    for width in (320, 390, 768, 1440):
        page = b.new_page(
            viewport={"width": width, "height": 864},
            reduced_motion="reduce" if width != 1440 else "no-preference",
        )
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(4600)
        calls = []
        page.on("request", lambda r: calls.append(r.url))
        page.route("https://**", lambda route: route.abort())
        page.goto(url)
        page.wait_for_selector(".receipt")
        snap("Lemonade-" + str(width))
        page.keyboard.press("Tab")
        assert page.evaluate("document.activeElement.matches('button,a')")
        if width in (320, 768):
            click("Play together")
            click("Saturday")
            assert not page.locator(".receipt").count()
            click("Ready to pick")
        click("Show me the costs")
        if width == 320:
            click("Saturday")
            wait("Look at the money left")
            click("Check the numbers again")
        click("Sunday")
        wait("Kept $12")
        wait("Kept $8")
        click("Can you beat Sunday?")
        click("Sell 2 more cups at $2 each. Each costs $1 to make.")
        wait("$34 − $24 = $10")
        click("Buy the same supplies for $5 less.")
        wait("$30 − $17 = $13")
        click("Teach the trick")
        click("2")
        wait("Try for $5")
        click("5")
        click("Make my teaching card")
        click("Try a different business")
        click("Two small jobs")
        wait("Right!")
        assert not [
            c for c in calls if any(k in c for k in ["/api/", "maps.google", "/ai/"])
        ]
        print("practice", width)
        if width == 390:
            login(True)
            snap("Today")
            click("Money")
            click("I got paid")
            page.get_by_label("Total dollars").fill("30")
            click("Check entry")
            click("Send to a grown-up")
            wait("Waiting for a grown-up")
            snap("Draft")
            click("Learn")
            wait("Try next")
            snap("Learn")
            page.get_by_text("What did I keep?", exact=False).first.click()
            click("12")
            click("Try new numbers")
            click("8")
            wait("Try it for real")
            click("Today")
            click("Decorate my business")
            click("🎨")
            wait("Saved")
            page.goto(url + "/kid/canvass")
            fill("canvass-name", "Sample")
            fill("canvass-address", "Practice lane")
            page.get_by_test_id("canvass-submit").click()
            wait("Job added")
            page.goto(url + "/kid/route")
            page.get_by_test_id("start-work-btn").click()
            wait("LIVE")
            page.reload()
            wait("LIVE")
            page.locator("[data-testid^=work-complete]").first.click()
            page.locator("[data-testid^=work-complete]").wait_for(state="detached")
            page.get_by_test_id("work-end-btn").click()
            wait("Work finished")
            login()
            click("Money")
            click("Approve")
            wait("$30")
            click("I spent money")
            page.get_by_label("Total dollars").fill("22")
            click("Check entry")
            click("Confirm entry")
            wait("$8")
            click("All costs recorded. Close day")
            wait("Kept")
            snap("Receipt")
            click("Today")
            click("Compare a quote with more sales")
            for text, amount in [
                ("Amount to beat", "12"),
                ("Order you paid", "22"),
                ("New quote", "17"),
                ("Price per extra", "2"),
                ("Cost per extra", "1"),
                ("Extra sales to try", "2"),
            ]:
                page.get_by_label(text).fill(amount)
            page.get_by_label("Same quantity", exact=False).check()
            wait("5 extra sales")
            snap("Compare")
            click("Compare a quote with more sales")
            click("Test one change")
            page.get_by_label("How much do you think").fill("13")
            click("Save prediction")
            wait("Our guess")
            click("Manage")
            wait("Family plan")
            wait("Stay free for now")
            page.get_by_label("Orders per month").fill("2")
            wait("It could cover the cost")
            assert page.get_by_text("Test Grow checkout").count() == 0
            click("Founder certificate")
            snap("Manage")
            page.goto(url + "/signup/trashninjas")
            wait("One payment")
            page.goto(url + "/signup/trashninjas/success")
            wait("Couldn't verify payment")
            page.goto(url + "/register/parent")
            fill("parent-reg-name", "Demo")
            fill("parent-reg-email", "test-adult@example.org")
            fill("parent-reg-password", "DemoTest123")
            page.get_by_test_id("parent-reg-submit").click()
            click("For myself")
            page.get_by_role("checkbox").check()
            click("Next")
            click("Next")
            click("Open my business")
            wait("Congratulations")
            click("Go to dashboard")
            wait("Today")
            snap("Solo")
            click("+ Add business")
            page.get_by_label("Child’s nickname").fill("Demo")
            page.get_by_label("Kid login name").fill("samplechild")
            page.get_by_label("4 to 6 digit PIN").fill("2846")
            page.get_by_role("checkbox").check()
            click("Next")
            click("Next")
            click("Open my business")
            wait("Congratulations")
            click("Go to dashboard")
            wait("Today")
            page.get_by_label("Business", exact=True).select_option("1")
            wait("Money")
            assert not [c for c in calls if "/ai/" in c or "maps.google" in c]
            print(
                "reviews, learning, route, work, signup, certificate and both setup paths passed"
            )
        if width == 768:
            login(False, "grow@example.org")
            click("Learn")
            page.get_by_role("button", name="Delivered cost").click()
            click("Try your numbers")
            click("Save this comparison")
            wait("Saved")
            click("Today")
            click("Saved comparisons")
            wait("Difference")
            login(False, "scale@example.org")
            click("Learn")
            page.get_by_role("button", name="Cash planning").click()
            click("Try your numbers")
            wait("Week 4")
            snap("Scale")
        if width == 320:
            page.goto(url)
            page.wait_for_selector(".receipt")
            page.add_style_tag(content="html {font-size: 125% !important}")
            snap("Large")
        page.close()
    assert not errors, errors
    b.close()
