"""Private receipt copies. No path-based file store and no financial writes."""

from datetime import datetime, timezone
from hashlib import sha256
from io import BytesIO
import re
from threading import Lock
from urllib.parse import unquote
from fastapi import Depends, Request, Response, HTTPException
from starlette.concurrency import run_in_threadpool
from pymongo.errors import DuplicateKeyError
from .books import need, get_book

LIMIT = 2097152
render_lock = Lock()


def utc():
    return datetime.now(timezone.utc).isoformat()


def hints(text):
    lines = [line.strip()[:120] for line in text.splitlines() if line.strip()][:80]
    total = re.search(r"(?im)^\s*(?:grand\s+)?total\s*[:$ ]+\s*([\d.,]+)", text)
    day = re.search(
        r"\b(?:\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4})\b", text
    )
    return dict(
        merchant=lines[0] if lines else "",
        date=day[0] if day else "",
        total=total[1] if total else "",
        items=[
            s
            for s in lines[1:]
            if re.search(r"\d+[.]\d\d$", s) and not re.search("tax|total", s, re.I)
        ][:15],
    )


def normalize(data, mime, extract):
    from PIL import Image, ImageOps
    import pypdfium2 as pdf

    buf = BytesIO()
    text = ""
    try:
        if mime == "application/pdf":
            if not data.startswith(b"%PDF-"):
                raise ValueError()
            pages = []
            with render_lock, pdf.PdfDocument(data) as doc:
                if not 1 <= len(doc) <= 5:
                    raise ValueError()
                for page in doc:
                    w, h = page.get_size()
                    if min(w, h) < 1 or max(w, h) > 15000:
                        raise ValueError()
                    if extract:
                        try:
                            chars = page.get_textpage()
                            if chars.count_chars():
                                text += (
                                    chars.get_text_range(
                                        0, min(4000, chars.count_chars())
                                    )
                                    + "\n"
                                )
                        except Exception:
                            # Optional suggestions must never block a readable scan.
                            pass
                    bitmap = page.render(scale=min(3, 1850 / max(w, h)))
                    pages.append(bitmap.to_pil().convert("RGB"))
            pages[0].save(
                buf,
                "PDF",
                save_all=True,
                append_images=pages[1:],
                resolution=144,
                quality=86,
            )
        else:
            fmt = {"image/jpeg": "JPEG", "image/png": "PNG", "image/webp": "WEBP"}[mime]
            with Image.open(BytesIO(data), formats=[fmt]) as src:
                if src.width * src.height > 20000000:
                    raise ValueError()
                src.thumbnail((2400, 2400))
                im = ImageOps.exif_transpose(src).convert("RGBA")
                white = Image.new("RGB", im.size, "white")
                white.paste(im, mask=im.getchannel("A"))
                white.save(buf, "JPEG", quality=88)
            mime = "image/jpeg"
    except Exception:
        raise HTTPException(
            422, "Choose a readable JPEG, PNG, WebP or PDF with up to five pages."
        )
    need(buf.tell() <= LIMIT, "Try a smaller copy or fewer pages.", 413)
    return buf.getvalue(), mime, hints(text) if text.strip() else None


def bind(api, db, business):
    def scope(ctx):
        return {"bid": ctx[0]["id"], "owner": ctx[1]["id"], "removed": None}

    @api.get("/receipts/{bid}")
    async def index(ctx=Depends(business)):
        return (
            await db.receipts.find(scope(ctx), {"data": 0, "owner": 0})
            .sort("created", -1)
            .to_list(500)
        )

    @api.post("/receipts/{bid}/{line}")
    async def attach(line: str, request: Request, ctx=Depends(business)):
        biz, u = ctx
        book = await get_book(db, biz["id"])
        row = next(
            (
                r
                for r in book["rows"]
                if r["id"] == line
                and r["kind"] in ["cost", "startup", "fee"]
                and r["status"] == "confirmed"
            ),
            None,
        )
        need(row, "Pick a saved, confirmed expense.")
        payload = bytearray()
        async for chunk in request.stream():
            need(len(payload) + len(chunk) <= LIMIT, "Choose a file under 2 MB.", 413)
            payload.extend(chunk)
        key = sha256((biz["id"] + "|" + line + "|").encode() + payload).hexdigest()
        query = scope(ctx)
        if await db.receipts.find_one({**query, "_id": key}, {"_id": 1}):
            return {"id": key}
        need(
            await db.receipts.count_documents(query) < 500, "Receipt storage full.", 409
        )
        data, mime, guess = await run_in_threadpool(
            normalize,
            bytes(payload),
            request.headers.get("content-type"),
            request.headers.get("x-read-text") == "yes",
        )
        fields = {
            **query,
            "data": data,
            "mime": mime,
            "line": line,
            "created": utc(),
            "day": row["day"],
            "category": row["kind"],
            "label": row.get("label", ""),
            "cents": row["cents"],
            "supplier": unquote(request.headers.get("x-supplier", ""))[:60],
            "guess": guess,
        }
        try:
            await db.receipts.update_one(
                {"_id": key}, {"$setOnInsert": fields}, upsert=True
            )
        except DuplicateKeyError:
            pass
        await db.receipts.update_one(
            {"_id": key, "owner": u["id"], "removed": {"$ne": None}}, {"$set": fields}
        )
        return {"id": key}

    @api.get("/receipts/{bid}/copy/{key}")
    async def download(key: str, ctx=Depends(business)):
        f = await db.receipts.find_one({**scope(ctx), "_id": key})
        need(f, "Unknown receipt.", 404)
        return Response(
            bytes(f["data"]),
            media_type=f["mime"],
            headers={
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy": "sandbox",
            },
        )

    @api.delete("/receipts/{bid}/copy/{key}")
    async def remove(key: str, ctx=Depends(business)):
        await db.receipts.update_one(
            {**scope(ctx), "_id": key},
            {
                "$unset": {"data": "", "guess": "", "supplier": ""},
                "$set": {"removed": utc()},
                "$push": {"deletions": utc()},
            },
        )
        return {"ok": True}
