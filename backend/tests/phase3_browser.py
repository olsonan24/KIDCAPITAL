"""Use an isolated family_preview.py --port 8735 only. No live accounts."""

import os, uuid, requests, zipfile
from pathlib import Path
from playwright.sync_api import sync_playwright

url = "http://127.0.0.1:8735"
output = Path(os.getenv("KC_SHOTS", "../Phase3"))
output.mkdir(exist_ok=True, parents=True)
kid = "t" + uuid.uuid4().hex[:8]
email = kid + "@example.org"


def check():
    p.goto(url)
    p.wait_for_function("navigator.serviceWorker.controller!==null", timeout=20000)
    click("Open Personal Money →")
    fill("Adult name", "Morgan")
    fill("Adult email", email)
    fill("Password · 6+ characters", "testpw")
    p.locator("input[type=checkbox]").check()
    click("Create family wallet")
    fill("Nickname", "Tess")
    fill("Kid login", kid)
    fill("Six-digit PIN", "112233")
    p.locator("input[type=checkbox]").check()
    click("Add profile")
    wait("Tess · Available")
    click("Jars & goals")
    fill("Jar name", "Bicycle")
    fill("Goal ($) · optional", "50")
    click("Create jar")
    fill("Bicycle (%)", "50")
    click("Save split rules")
    wait("50% of new money")
    click("Money")
    fill("Received ($)", "20")
    wait("Bicycle · $10")
    ctx.set_offline(True)
    wait("Offline ·")
    click("Confirm money received")
    wait("Check the entries")
    ctx.set_offline(False)
    click("Confirm money received")
    wait("Received")
    p.locator(".pocket").get_by_text("$20", exact=True).wait_for()
    p.reload()
    wait("Tess · Available")
    shot("personal-390")
    click("Jars & goals")
    wait("20% of $50")
    shot("budget", p.locator(".extra"))
    click("Chores")
    fill("Chore name", "Water plants")
    fill("Pay ($)", "2")
    click("Assign chore")
    wait("Water plants · $2")
    child = browser.new_page(viewport={"width": 390, "height": 940})
    child.goto(url + "/login/kid")
    child.get_by_test_id("kid-login-username").fill(kid)
    child.get_by_test_id("kid-login-pin").fill("112233")
    child.get_by_test_id("kid-login-submit").click()
    child.get_by_text("Personal Money · Jars & chores").click()
    child.get_by_text("Chores", exact=True).click()
    child.get_by_text("Mark complete").click()
    child.get_by_text("For review", exact=False).first.wait_for()
    assert not child.get_by_text("Approve completion").count()
    child.close()
    p.reload()
    click("Chores")
    click("Approve completion")
    wait("Approved · unpaid")
    shot("chores", p.locator(".extra"))
    click("Record payment already made")
    p.locator(".pocket").get_by_text("$22", exact=True).wait_for()
    click("Giving")
    fill("Service completed", "Walked a neighbor’s dog")
    fill("What did you learn?", "A quiet walk helps us both.")
    click("Save private reflection")
    wait("A quiet walk helps us both.")
    shot("giving", p.locator(".extra"))
    print(
        "Personal-only registration, interrupted save, jars, child login, approval, pay and service passed"
    )
    token = requests.post(
        url + "/api/auth/parent/login", json=dict(email=email, password="testpw")
    ).json()["token"]
    h = {"Authorization": "Bearer " + token}
    b = requests.post(
        url + "/api/businesses",
        headers=h,
        json=dict(
            name="Meadow Lemonade",
            description="Lemonade",
            service_type="Drinks",
            weekly_price=2,
            charging="product",
            consent=True,
            solo=True,
        ),
    ).json()
    path = url + "/api/books/" + b["id"]

    def book():
        return requests.get(path, headers=h).json()

    assert requests.post(
        path,
        headers=h,
        json=dict(
            op="record",
            revision=0,
            day=book()["today"],
            id=str(uuid.uuid4()),
            lines=[
                dict(kind="sale", label="Classic", price=200, units=25),
                dict(kind="cost", label="Cups", price=500),
            ],
        ),
    ).ok
    original = book()
    p.goto(url + "/dashboard/parent")
    click("Money")
    click("Inventory")
    fill("Supply name", "Paper cups")
    fill("Unit of measure", "cups")
    fill("Reorder at", "80")
    fill("Quantity bought", "100")
    fill("Purchase total ($)", "5")
    fill("Supplier", "Meadow Market")
    click("Save stock purchase")
    wait("100 cups left")
    click("Make a recipe")
    fill("Product name", "Cove Classic")
    fill("Selling price ($)", "2")
    fill("Products per batch", "4")
    fill("Paper cups · cups", "4")
    click("Save recipe")
    wait("enough for 100 more")
    click("Make a recipe")
    click("Use a recipe for a saved sale")
    p.get_by_label("Confirmed sale").select_option(index=1)
    p.get_by_label("Recipe to use").select_option(index=1)
    click("Deduct ingredients once")
    wait("75 cups left")
    wait("Time to reorder")
    panel = p.locator(".extra.box").last
    shot("stock-390", panel)
    width(1300)
    shot("stock-desktop", panel)
    click("Receipts")
    p.get_by_label("Supplier on receipt").fill("Meadow Market")
    p.locator("input[name=upload]").set_input_files("frontend/public/icon-192.png")
    click("Attach private copies")
    click("View")
    p.locator("img[alt='Receipt copy']").wait_for()
    shot("receipts", panel)
    with p.expect_download() as dl:
        click("Export all confirmed records + these copies")
    with zipfile.ZipFile(dl.value.path()) as z:
        assert len(z.namelist()) == 3 and b"Meadow Market" in z.read("receipts.json")
        assert b"50.00,5.00,0.00,45.00" in z.read("confirmed.csv")
    p.once("dialog", lambda d: d.accept())
    click("Remove")
    wait("0 matches")
    print(
        "Stock, recipe sale, low stock, upload, private viewing, archive and removal passed"
    )
    click("Learn")
    click("Play Citrus Cove")
    click("1 · My first lemonade stand")
    for label in ["🍋 Buy lemons", "🥤 Buy cups", "🥄 Mix", "🤝 Serve", "$6", "$4"]:
        p.locator(".citrus").get_by_text(label, exact=True).click()
    wait("Day 1 · Profit $4")
    shot("first-stand", p.locator(".citrus"))

    def change():
        p.once("dialog", lambda d: d.accept())
        click("Change level or start over")

    change()
    width(320)
    click("2 · Grow my business")
    shot("simulator-320", p.locator(".citrus"))
    click("Open for business")
    click("Replay this day")
    p.get_by_label("Classic price").select_option("300")
    click("Open for business")
    wait("Replay · same weather")
    shot("replay", p.locator(".citrus"))
    change()
    width(768)
    click("3 · Business owner")
    p.get_by_label("Restock cups").select_option("30")
    fill("Berry drinks", "3")
    p.get_by_label("Buy a press", exact=False).check()
    shot("owner-768", p.locator(".citrus"))
    click("Open for business")
    wait("closing cash")
    shot("results", p.locator(".citrus"))
    click("Challenges & day reports")
    wait("Sell both flavors")
    click("Close simulator")
    click("Explore careers & business ideas")
    wait("Illustrator")
    click("Animals")
    wait("Animal care technician")
    shot("careers", p.locator("details.extra").first)
    assert book()["rev"] == original["rev"] and book()["total"] == original["total"]
    print(
        "Three levels, controlled replay, career exploration and unchanged real book passed"
    )
    width(1440)
    p.goto(url)
    shot("home-new", p.locator(".newlaunch"))
    p.goto(url + "/practice?tab=Learn&lab=citrus")
    wait("1 · My first lemonade stand")
    cached = p.evaluate(
        "async()=> (await Promise.all((await caches.keys()).map(async k=>(await (await caches.open(k)).keys()).map(r=>r.url)))).flat()"
    )
    assert len(cached) > 3 and not any(
        "/api/" in v or "/dashboard" in v for v in cached
    )
    ctx.set_offline(True)
    p.reload()
    wait("1 · My first lemonade stand")
    wait("Money explorer")
    click("Dictionary")
    wait("All topics")
    click("All topics")
    click("1 · My first lemonade stand")
    wait("Buy three lemons")
    p.reload()
    wait("Buy three lemons")
    shot("offline-1440")
    ctx.set_offline(False)
    assert not errors, errors
    print(
        "No private or API entries cached. Offline public Learning Center and simulator reload passed."
    )


with sync_playwright() as driver:
    browser = driver.chromium.launch(executable_path=os.getenv("CHROMIUM_BIN") or None)
    ctx = browser.new_context(
        viewport={"width": 390, "height": 950}, reduced_motion="reduce"
    )
    p = ctx.new_page()
    p.set_default_timeout(6500)
    errors = []
    p.on("pageerror", lambda err: errors.append(str(err)))

    def click(x):
        p.get_by_text(x, exact=True).first.click()

    def fill(k, v):
        p.get_by_label(k, exact=True).first.fill(v)

    def wait(x):
        p.get_by_text(x, exact=False).first.wait_for()

    def width(w):
        p.set_viewport_size({"width": w, "height": 950})

    def shot(name, element=None):
        (element or p).screenshot(
            path=str(output / (name + ".png")),
            style="[data-sonner-toaster]{display:none!important}.navBar{position:static!important}",
        )
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth"), name

    try:
        check()
    except Exception:
        print(p.locator("body").inner_text()[-850:], errors)
        raise
    finally:
        browser.close()
