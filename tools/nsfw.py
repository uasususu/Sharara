"""Removes profile photos that are sexually explicit or show no face.

Model: GantMan/nsfw_model (MIT), converted to ONNX by iola1999/nsfw-detect-onnx.
Runs on GitHub Actions. The repository is public, so it prints counts only.
"""
import hashlib, json, os, re, sys, urllib.error, urllib.request
from datetime import datetime, timedelta, timezone

import cv2
import numpy as np
import onnxruntime as ort

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from verify import Api, Faces

MODEL_URL = "https://github.com/iola1999/nsfw-detect-onnx/releases/download/v1.0.0/model.onnx"
MODEL_SHA = "7205637aef1a3956932670f28ce802538d8980741e747862f8dcb4b5a127c268"
LIMIT = 0.80      # porn + drawn porn. Swimwear and "suggestive" pictures are not removed.
BUCKET = "profile-photos"
ORPHAN_HOURS = 24   # a file no profile uses is only deleted once it is this old


class Model:
    def __init__(self, folder):
        path = os.path.join(folder, "nsfw.onnx")
        if not os.path.exists(path):
            urllib.request.urlretrieve(MODEL_URL, path)
        with open(path, "rb") as f:
            if hashlib.sha256(f.read()).hexdigest() != MODEL_SHA:
                raise SystemExit("model file does not match the expected checksum")
        self.session = ort.InferenceSession(path, providers=["CPUExecutionProvider"])

    def explicit(self, data):
        img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("not a picture")
        img = cv2.cvtColor(cv2.resize(img, (299, 299)), cv2.COLOR_BGR2RGB)
        batch = (img.astype(np.float32) / 255.0)[None]
        out = self.session.run(None, {self.session.get_inputs()[0].name: batch})[0][0]
        # order: drawings, hentai, neutral, porn, sexy
        return float(out[1] + out[3])


def object_path(url):
    return url.split("/" + BUCKET + "/", 1)[1].split("?", 1)[0]


def all_photos(api):
    start = 0
    while True:
        page = api.rows("GET", "/rest/v1/photos?select=id,user_id,url,thumb_url,checked&order=created_at.asc,id.asc"
                               "&limit=500&offset=%d" % start)
        yield from page
        if len(page) < 500:
            return
        start += 500


def promote(api, user_id):
    """If the main photo was removed, the next one takes its place."""
    left = api.rows("GET", "/rest/v1/photos?select=id,position&order=position.asc&user_id=eq." + user_id)
    if left and left[0]["position"] != 0:
        api.rows("PATCH", "/rest/v1/photos?id=eq." + left[0]["id"], {"position": 0})


def listing(api, prefix):
    start = 0
    while True:
        page = api.rows("POST", "/storage/v1/object/list/" + BUCKET,
                        {"prefix": prefix, "limit": 100, "offset": start})
        yield from page
        if len(page) < 100:
            return
        start += 100


def sweep(api, limit=200):
    """Deletes old picture files that no profile uses, left behind by an interrupted delete or upload."""
    cutoff = datetime.now(timezone.utc) - timedelta(hours=ORPHAN_HOURS)
    old = []       # listed before reading the rows, then each one is checked again before deleting
    for folder in list(listing(api, "")):
        for item in listing(api, folder["name"]):
            path = folder["name"] + "/" + item["name"]
            made = item.get("created_at")
            if (made and re.fullmatch(r"[0-9a-f-]{36}/[\w-]+\.webp", path)
                    and datetime.fromisoformat(made.replace("Z", "+00:00")) < cutoff):
                old.append(path)
    used = {object_path(u) for p in all_photos(api) for u in (p["url"], p["thumb_url"])
            if u and "/" + BUCKET + "/" in u}
    orphans = []
    for path in old:
        if len(orphans) >= limit:
            break
        if path in used:
            continue
        # ask again for this one file, in case rows moved while the list was being read
        # (the database requires thumb_url to equal url, so asking about url is enough)
        if not api.rows("GET", "/rest/v1/photos?select=id&limit=1&url=like.*" + path):
            orphans.append(path)
    if orphans:
        api.call("DELETE", "/storage/v1/object/" + BUCKET, {"prefixes": orphans})
    print("unused photo files deleted:", len(orphans))
    return orphans


CHAT = "chat-media"
CHAT_DAYS = 30
CHAT_PATH = re.compile(r"[0-9a-f-]{36}/[0-9a-f-]{36}/[0-9a-z-]{1,40}\.(webp|jpg|webm|m4a|ogg)")


def chat_photos(api, model, budget=200):
    """A photo sent in chat is shown to the other person only after it passes. No face is needed."""
    done = {"checked": 0, "removed": 0, "errors": 0}
    rows = api.rows("GET", "/rest/v1/messages?select=id,media_path&media_kind=eq.photo&media_ok=is.false"
                           "&order=id.asc&limit=%d" % budget)
    for m in rows:
        try:
            path = m["media_path"]
            if not CHAT_PATH.fullmatch(path):
                raise ValueError("unexpected path")
            try:
                bad = model.explicit(api.download(CHAT, path)) >= LIMIT
            except urllib.error.HTTPError as e:
                if e.code not in (400, 404):
                    raise
                bad = True
            except ValueError:         # not a picture
                bad = True
            if bad:
                api.call("DELETE", "/storage/v1/object/" + CHAT, {"prefixes": [path]})
                api.rows("PATCH", "/rest/v1/messages?id=eq.%d" % m["id"], {"media_kind": "removed", "media_path": None})
                done["removed"] += 1
            else:
                api.rows("PATCH", "/rest/v1/messages?id=eq.%d" % m["id"], {"media_ok": True})
            done["checked"] += 1
        except Exception as e:         # no details in a public log
            done["errors"] += 1
            print("one chat photo failed:", type(e).__name__)
    print("chat photos", json.dumps(done))
    return done


def chat_sweep(api, limit=200):
    """Deletes chat files older than CHAT_DAYS, and day-old files that no message uses (unmatch, deleted account)."""
    now = datetime.now(timezone.utc)
    gone = []

    def names(prefix):
        start = 0
        while True:
            page = api.rows("POST", "/storage/v1/object/list/" + CHAT, {"prefix": prefix, "limit": 100, "offset": start})
            yield from page
            if len(page) < 100:
                return
            start += 100

    for match in list(names("")):
        for user in list(names(match["name"])):
            for item in list(names(match["name"] + "/" + user["name"])):
                path = "/".join((match["name"], user["name"], item["name"]))
                if len(gone) >= limit or not item.get("created_at") or not CHAT_PATH.fullmatch(path):
                    continue
                age = now - datetime.fromisoformat(item["created_at"].replace("Z", "+00:00"))
                if age > timedelta(days=CHAT_DAYS) or (
                        age > timedelta(hours=ORPHAN_HOURS)
                        and not api.rows("GET", "/rest/v1/messages?select=id&limit=1&media_path=eq." + path)):
                    gone.append(path)
    if gone:
        api.call("DELETE", "/storage/v1/object/" + CHAT, {"prefixes": gone})
    print("old chat files deleted:", len(gone))
    return gone


def run(api, model, faces, seen, budget=400):
    """seen: keys of photos already checked. Returns (counts, new set of keys)."""
    done = {"checked": 0, "removed": 0, "errors": 0}
    keep = set()
    for p in list(all_photos(api)):
        key = hashlib.sha256(("face2|%s|%s|%s" % (p["id"], p["url"], p["thumb_url"])).encode()).hexdigest()
        if key in seen and p.get("checked"):
            keep.add(key)
            continue
        if done["checked"] >= budget:      # the rest is picked up next run
            continue
        try:
            paths = sorted({object_path(u) for u in (p["url"], p["thumb_url"]) if u})
            # only plain files in the owner's own folder are ever read or deleted
            safe = re.compile(re.escape(p["user_id"]) + r"/[\w-]+\.webp")
            own = [x for x in paths if safe.fullmatch(x)]
            bad = own != paths
            if not bad:
                try:
                    files = [api.download(BUCKET, x) for x in own]
                    # every copy is shown somewhere in the app, so every one must pass
                    bad = any(model.explicit(x) >= LIMIT or not faces.find(x)[1] for x in files)
                except urllib.error.HTTPError as e:
                    if e.code not in (400, 404):
                        raise
                    bad = True             # the row points at a picture that does not exist
            done["checked"] += 1
            if bad:
                api.call("DELETE", "/rest/v1/photos?id=eq." + p["id"])
                if own:
                    api.call("DELETE", "/storage/v1/object/" + BUCKET, {"prefixes": own})
                done["removed"] += 1
                promote(api, p["user_id"])
            else:
                if not p.get("checked"):     # only now may other people see it
                    api.rows("PATCH", "/rest/v1/photos?id=eq." + p["id"], {"checked": True})
                keep.add(key)
        except Exception as e:             # no details in a public log
            done["errors"] += 1
            print("one photo failed:", type(e).__name__)
    print(json.dumps(done))
    return done, keep


if __name__ == "__main__":
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not key:
        print("No key yet: add the SUPABASE_SERVICE_ROLE_KEY secret. Nothing to do.")
        sys.exit(0)
    folder = os.environ.get("MODEL_DIR", "/tmp")
    state = os.path.join(os.environ.get("STATE_DIR", folder), "checked.txt")
    seen = set(open(state).read().split()) if os.path.exists(state) else set()
    api = Api(os.environ["SUPABASE_URL"], key)
    model = Model(folder)
    # chat photos first: someone is waiting to see them
    try:
        chat = chat_photos(api, model)
    except Exception as e:
        chat = {"errors": 1}
        print("chat check failed:", type(e).__name__)
    result, keep = run(api, model, Faces(folder), seen)
    result["errors"] += chat["errors"]
    with open(state, "w") as f:
        f.write("\n".join(sorted(keep)))
    try:
        sweep(api)
        chat_sweep(api)
    except Exception as e:                 # no details in a public log
        print("cleanup failed:", type(e).__name__)
        result["errors"] += 1
    sys.exit(1 if result["errors"] else 0)
