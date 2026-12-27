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
        context = b.new_context(
            viewport={"width": width, "height": 864},
            reduced_motion="reduce" if width != 1440 else "no-preference",
        )
        page = context.new_page()
        page.on("pageerror", lambda e: errors.append(str(e)))
        page.set_default_timeout(4600)
        calls = []
        page.on("request", lambda r: calls.append(r.url))
        page.route("https://**", lambda route: route.abort())
        page.goto(url)
        wait("Learn to run")
        assert not page.locator(".receipt").count()
        snap("Welcome-" + str(width))
        page.get_by_role("button", name="For parents").click()
        page.get_by_role("dialog").wait_for()
        snap("Parents-" + str(width))
        page.keyboard.press("Escape")
        page.get_by_role("dialog").wait_for(state="hidden")
        page.get_by_role("link", name="Play the lemonade game").click()
        page.wait_for_url(url + "/game")
        page.reload()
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
        page.goto(url)
        page.get_by_role("link", name="Try the practice shop", exact=False).click()
        wait("Make your first sale")
        snap("Shop-" + str(width))
        click("I got paid")
        page.get_by_label("Got paid ($)").fill("6")
        click("Save practice sale")
        wait("Multiply")
        page.get_by_label("Got paid ($)").fill("12")
        click("Save practice sale")
        wait("How much did you spend?")
        page.reload()
        page.get_by_label("Spent ($)").fill("5")
        click("Check my receipt")
        wait("Kept $7")
        click("Close practice day")
        wait("Spot a loss")
        click("I got paid")
        page.get_by_label("Got paid ($)").fill("8")
        click("Save practice sale")
        page.get_by_label("Spent ($)").fill("11")
        click("Check my receipt")
        wait("Lost $3")
        click("Close practice day")
        click("Compare the last two days")
        click("Show me the costs")
        click("Day one")
        wait("Kept $7")
        click("Back to my business")
        click("Learn")
        page.get_by_text("What if I lose money?", exact=False).first.click()
        click("3")
        click("Try new numbers")
        click("7")
        wait("Try it for real")
        page.reload()
        wait("1 of 12")
        click("Today")
        click("Start over")
        click("Clear practice")
        wait("Make your first sale")
        assert not [c for c in calls if "/api/" in c]
        print("no-account shop, receipts, lessons and reset", width)
        page.goto(url + "/cashbook")
        wait("What do you sell?")
        snap("StartBook-" + str(width))
        page.get_by_role("button", name="My stand").click()
        wait("What happened today?")
        snap("Book-" + str(width))
        click("I got paid")
        page.get_by_label("Total dollars").fill("12.50")
        click("Check entry")
        click("Confirm entry")
        wait("So far · check all costs")
        click("Today")
        click("I spent money")
        page.get_by_label("Total dollars").fill("5.25")
        click("Check entry")
        click("Confirm entry")
        click("All costs recorded. Close day")
        wait("Kept")
        page.goto(url + "/cashbook")
        wait("Day checked")
        wait("$7.25")
        snap("Checked-" + str(width))
        click("Learn")
        wait("0 of 12")
        page.get_by_text("What did I keep?", exact=False).first.click()
        click("12")
        click("Try new numbers")
        click("8")
        wait("New skill learned!")
        page.reload()
        wait("1 of 12")
        # Opening a new tab reads real entries, with independent practice data.
        other = page.context.new_page()
        other.goto(url + "/cashbook")
        other.get_by_text("$7.25", exact=True).first.wait_for(timeout=5500)
        other.close()
        click("Where is my book saved?")
        with page.expect_download() as export:
            click("Download spreadsheet (CSV)")
        assert "sale,12.50,1,confirmed,Yes" in export.value.path().read_text()
        page.goto(url + "/practice")
        wait("0 of 12")
        click("Start over")
        click("Clear practice")
        page.goto(url + "/cashbook")
        wait("Day checked")
        click("Where is my book saved?")
        click("Remove this book")
        click("Keep my book")
        click("Remove this book")
        click("Yes, erase my cashbook")
        page.get_by_text("What do you sell?",exact=True).wait_for()
        page.reload()
        wait("What do you sell?")
        assert not [c for c in calls if "/api/" in c]
        print("device cashbook, costs, reopening and lesson separation", width)
        if width == 390:
            page.route(
                "**/api/health",
                lambda r: r.fulfill(
                    status=200, content_type="text/html", body="<html>home</html>"
                ),
            )
            for route in ("/login/parent", "/login/kid", "/register/parent"):
                page.goto(url + route)
                wait("Family accounts are offline")
                assert not page.locator("input").count()
            page.unroute("**/api/health")
            click("Check again")
            wait("Create your account")
            page.goto(url + "/login/parent")
            page.route(
                "**/api/auth/parent/login",
                lambda r: r.fulfill(
                    status=422, json={"detail": [{"loc": ["body", "email"]}]}
                ),
            )
            fill("parent-login-email", "demo@example.org")
            fill("parent-login-password", "testpass123")
            page.get_by_test_id("parent-login-submit").click()
            wait("Enter a valid email")
            page.unroute("**/api/auth/parent/login")
            page.route(
                "**/api/auth/parent/login",
                lambda r: r.fulfill(
                    status=200, content_type="text/html", body="<html></html>"
                ),
            )
            page.get_by_test_id("parent-login-submit").click()
            wait("account service")
            page.unroute("**/api/auth/parent/login")
            login(True)
            page.route("**/api/auth/me", lambda r: r.abort())
            page.reload()
            wait("Can’t reach your business")
            page.unroute("**/api/auth/me")
            click("Try again")
            wait("Today")
            page.route(
                "**/api/work/active",
                lambda r: r.fulfill(status=503, body="Unavailable"),
            )
            page.goto(url + "/kid/work")
            wait("We couldn’t check your work shift")
            page.unroute("**/api/work/active")
            click("Back to Today")
            wait("Today")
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
            snap("Certificate")
            click("Go to dashboard")
            wait("Today")
            snap("Solo")
            click("Money")
            page.once("dialog", lambda dialog: dialog.accept())
            click("Close a quiet day")
            wait("Cash result before income tax")
            click("Today")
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
            assert page.get_by_label("Business", exact=True).input_value() == "1"
            page.reload()
            wait("Today")
            assert page.get_by_label("Business", exact=True).input_value() == "1"
            page.get_by_label("Business", exact=True).select_option("0")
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
            wait("Learn to run")
            page.add_style_tag(content="html {font-size: 125% !important}")
            snap("Large")
        context.close()
    assert not errors, errors
    b.close()
