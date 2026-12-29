"""Production-build playback smoke test. Use family_preview.py --port 8737."""

import os
from playwright.sync_api import sync_playwright

url = os.getenv("KC_PUBLIC_URL", "http://127.0.0.1:8737")
with sync_playwright() as app:
    browser = app.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_BIN") or None
    )
    page = browser.new_page(viewport={"width": 390, "height": 874})
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.add_init_script("""
      window.started=[];
      const original = AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start = function(...args){
        window.started.push([this.buffer.duration,...args]);
        return original.apply(this,args);
      };
    """)
    page.goto(url + "/#founders", wait_until="domcontentloaded")
    page.locator("#founders").wait_for()
    page.wait_for_function(
        "document.getElementById('founders').getBoundingClientRect().top < innerHeight"
    )
    movies = page.locator("video")
    for i in range(2):
        movies.nth(i).scroll_into_view_if_needed()
        movies.nth(i).evaluate("el=>el.play()")
        page.wait_for_function(
            """i=>{
          const el=document.querySelectorAll("video")[i];
          return el.currentTime>0.8 && el.webkitAudioDecodedByteCount>0
        }""",
            arg=i,
        )
    assert movies.first.evaluate("el=>el.paused")
    print("Both story files played and decoded audio. Starting Eli paused Pia.")
    page.goto(url + "/register/parent", wait_until="domcontentloaded")
    page.get_by_text("Read aloud", exact=True).first.click()
    page.wait_for_function("started.length===1")
    page.get_by_text("Mute", exact=True).first.click()
    page.get_by_text("Read aloud", exact=True).first.click()
    page.wait_for_function("started.length===2")
    assert page.evaluate("started[1][2]===0 && started[1][3]<7")
    print("Recorded setup prompt played, stopped and replayed.")
    page.goto(url + "/practice?tab=Learn", wait_until="domcontentloaded")
    page.locator(".academy .act").first.click()
    dialog = page.locator("dialog[open]")
    audio = dialog.locator("audio")
    page.wait_for_function("document.querySelector('audio')?.currentTime>0.3")
    first = dialog.locator("p[aria-live]").inner_text()
    dialog.get_by_text("Pause", exact=True).click()
    assert audio.evaluate("el=>el.paused")
    dialog.get_by_text("Mute", exact=True).click()
    assert audio.evaluate("el=>el.muted")
    dialog.get_by_text("Restart", exact=True).click()
    assert audio.evaluate("el=>el.muted && el.currentTime<1")
    dialog.get_by_text("Unmute", exact=True).click()
    assert not audio.evaluate("el=>el.muted")
    audio.evaluate("el=>{el.currentTime=el.duration-1.8}")
    page.wait_for_function(
        "document.querySelector('progress[aria-label=\"Animation progress\"]').value===4"
    )
    assert dialog.locator("p[aria-live]").inner_text() != first
    dialog.get_by_text("Replay", exact=True).click()
    page.wait_for_function("document.querySelector('audio').currentTime<1")
    assert dialog.locator("p[aria-live]").inner_text() == first
    print("Lesson playback, pause, mute, restart, timed captions and replay passed.")
    dialog.get_by_text("Understand", exact=True).click()
    assert not audio.count()
    dialog.get_by_text("Read aloud", exact=True).click()
    page.wait_for_function("started.length>=1")
    dialog.get_by_text("Practice", exact=True).click()
    dialog.get_by_text("Read aloud", exact=True).click()
    page.wait_for_function("started.length>=2")
    dialog.get_by_text("Close", exact=True).click()
    assert not errors, errors
    print("Dictionary and shuffled question read-aloud passed. No browser errors.")
    if url.startswith("http://127.0.0.1"):
        page.context.set_offline(True)
        page.reload()
        page.locator(".academy .act").first.click()
        page.wait_for_function("document.querySelector('audio')?.currentTime>0.3")
        print("Reopened the same lesson with audio while offline.")
        offline = browser.new_page(service_workers="block")
        offline.route("**/static/voice/*.mp3", lambda route: route.abort())
        offline.goto(url + "/practice?tab=Learn", wait_until="domcontentloaded")
        offline.locator(".academy .act").first.click()
        offline.get_by_text("Audio unavailable.", exact=False).first.wait_for()
        assert offline.locator("dialog[open] p[aria-live]").inner_text()
        print("Captions remain available when recordings cannot load.")
    browser.close()
