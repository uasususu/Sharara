"""Removes sexually explicit profile photos.

Model: GantMan/nsfw_model (MIT), converted to ONNX by iola1999/nsfw-detect-onnx.
Runs on GitHub Actions. The repository is public, so it prints counts only.
"""
import hashlib, json, os, sys, urllib.error, urllib.request

import cv2
import numpy as np
import onnxruntime as ort

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from verify import Api

MODEL_URL = "https://github.com/iola1999/nsfw-detect-onnx/releases/download/v1.0.0/model.onnx"
MODEL_SHA = "7205637aef1a3956932670f28ce802538d8980741e747862f8dcb4b5a127c268"
LIMIT = 0.80      # porn + drawn porn. Swimwear and "suggestive" pictures are not removed.
BUCKET = "profile-photos"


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
        page = api.rows("GET", "/rest/v1/photos?select=id,url,thumb_url&order=created_at.asc,id.asc"
                               "&limit=500&offset=%d" % start)
        yield from page
        if len(page) < 500:
            return
        start += 500


def run(api, model, seen, budget=400):
    """seen: keys of photos already checked. Returns (counts, new set of keys)."""
    done = {"checked": 0, "removed": 0, "errors": 0}
    keep = set()
    for p in list(all_photos(api)):
        key = hashlib.sha256(("%s|%s|%s" % (p["id"], p["url"], p["thumb_url"])).encode()).hexdigest()
        if key in seen:
            keep.add(key)
            continue
        if done["checked"] >= budget:      # the rest is picked up next run
            continue
        try:
            paths = sorted({object_path(u) for u in (p["url"], p["thumb_url"]) if u})
            bad = any(model.explicit(api.download(BUCKET, x)) >= LIMIT for x in paths)
            done["checked"] += 1
            if bad:
                api.call("DELETE", "/rest/v1/photos?id=eq." + p["id"])
                api.call("DELETE", "/storage/v1/object/" + BUCKET, {"prefixes": paths})
                done["removed"] += 1
            else:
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
    result, keep = run(Api(os.environ["SUPABASE_URL"], key), Model(folder), seen)
    with open(state, "w") as f:
        f.write("\n".join(sorted(keep)))
    sys.exit(1 if result["errors"] else 0)
