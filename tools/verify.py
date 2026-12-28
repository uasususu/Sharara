"""Checks waiting verification selfies against the person's main photo.

Runs on GitHub Actions. The repository is public, so it prints counts only:
never names, ids, links or scores.
"""
import hashlib, json, os, sys, urllib.error, urllib.parse, urllib.request

from datetime import datetime, timedelta, timezone

import cv2
import numpy as np

ZOO = "https://media.githubusercontent.com/media/opencv/opencv_zoo/main/models/"
DETECTOR = ("face_detection_yunet/face_detection_yunet_2023mar.onnx", "8f2383e4dd3cfbb4553ea8718107fc0423210dc964f9f4280604804ed2552fa4")
MATCHER = ("face_recognition_sface/face_recognition_sface_2021dec.onnx", "0ba9fbfa01b5270c96627c4ef784da859931e02f04419c829e83484087c34e79")

SAME_PERSON = 0.25  # the turned shot against the straight one; turned faces score lower
SAME = 0.40        # a little stricter than the 0.363 OpenCV publishes
DIFFERENT = 0.25   # below this it is clearly someone else; in between a person decides
TURN = 0.18        # how far the nose moves off centre, as a share of the eye distance
POSES = {"Look slightly left": 1, "Look slightly right": -1}


def model(spec, folder):
    path, sha = spec
    target = os.path.join(folder, os.path.basename(path))
    if not os.path.exists(target):
        urllib.request.urlretrieve(ZOO + path, target)
    with open(target, "rb") as f:
        if hashlib.sha256(f.read()).hexdigest() != sha:
            raise SystemExit("model file does not match the expected checksum")
    return target


class Faces:
    def __init__(self, folder):
        self.det = cv2.FaceDetectorYN.create(model(DETECTOR, folder), "", (320, 320), 0.85)
        self.rec = cv2.FaceRecognizerSF.create(model(MATCHER, folder), "")

    def find(self, data, sure=0.85):
        img = cv2.imdecode(np.frombuffer(data, np.uint8), cv2.IMREAD_COLOR)
        if img is None:
            return None, []
        self.det.setInputSize((img.shape[1], img.shape[0]))
        self.det.setScoreThreshold(sure)
        found = self.det.detect(img)[1]
        faces = [] if found is None else list(found)
        # ignore tiny faces in the background
        if faces:
            biggest = max(f[2] * f[3] for f in faces)
            faces = [f for f in faces if f[2] * f[3] > biggest * 0.25]
        return img, faces

    def feature(self, img, face):
        return self.rec.feature(self.rec.alignCrop(img, face))

    def score(self, a, b):
        return self.rec.match(a, b, cv2.FaceRecognizerSF_FR_COSINE)


def turn(face):
    """Positive when the head is turned to the person's own left (unmirrored picture)."""
    eye_a, eye_b, nose = face[4:6], face[6:8], face[8:10]
    gap = abs(eye_b[0] - eye_a[0])
    return 0.0 if gap < 1 else float((nose[0] - (eye_a[0] + eye_b[0]) / 2) / gap)


def shots(selfie):
    """The app sends two square shots side by side: looking straight, then turned."""
    img = cv2.imdecode(np.frombuffer(selfie, np.uint8), cv2.IMREAD_COLOR)
    if img is None or abs(img.shape[1] / img.shape[0] - 2) > 0.02:
        return None
    half = img.shape[1] // 2
    return [cv2.imencode(".png", part)[1].tobytes() for part in (img[:, :half], img[:, half:])]


def decide_two(faces, straight, turned, photo, pose):
    """The straight shot is matched with the photo; the turned one only has to show the turn."""
    s_img, s_faces = faces.find(straight)
    t_img, t_faces = faces.find(turned, sure=0.6)   # a turned face is harder to detect
    p_img, p_faces = faces.find(photo)
    if len(s_faces) != 1 or len(t_faces) != 1:
        return "rejected"
    if len(p_faces) != 1:
        return "rejected" if not p_faces else None
    front = faces.feature(s_img, s_faces[0])
    score = faces.score(front, faces.feature(p_img, p_faces[0]))
    if score < DIFFERENT or faces.score(front, faces.feature(t_img, t_faces[0])) < SAME_PERSON:
        return "rejected"
    # these come straight from the camera, so no clear turn means try again
    if pose not in POSES or turn(t_faces[0]) * POSES[pose] < TURN:
        return "rejected"
    return "approved" if score >= SAME else None


def decide(faces, selfie, photo, pose):
    """'approved', 'rejected' or None (leave it for a person to look at)."""
    two = shots(selfie)
    if two:
        return decide_two(faces, two[0], two[1], photo, pose)
    s_img, s_faces = faces.find(selfie)          # a single picture, from an older app
    p_img, p_faces = faces.find(photo)
    if len(s_faces) != 1:
        return "rejected"
    if len(p_faces) != 1:          # no face or a group photo: cannot tell who is who
        return "rejected" if not p_faces else None
    score = faces.score(faces.feature(s_img, s_faces[0]), faces.feature(p_img, p_faces[0]))
    if score < DIFFERENT:
        return "rejected"
    # a wrong or unreadable head turn is not approved; some phones mirror selfies, so not rejected either
    if pose not in POSES or turn(s_faces[0]) * POSES[pose] < TURN:
        return None
    return "approved" if score >= SAME else None


class Api:
    def __init__(self, url, key):
        self.url, self.key = url.rstrip("/"), key

    def call(self, method, path, body=None):
        headers = {"apikey": self.key, "Content-Type": "application/json", "Prefer": "return=representation"}
        if self.key.startswith("eyJ"):  # older style keys are also sent as a token
            headers["Authorization"] = "Bearer " + self.key
        req = urllib.request.Request(self.url + path, method=method, headers=headers,
                                     data=None if body is None else json.dumps(body).encode())
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.read()

    def rows(self, method, path, body=None):
        return json.loads(self.call(method, path, body) or b"[]")

    def download(self, bucket, path):
        return self.call("GET", "/storage/v1/object/%s/%s" % (bucket, urllib.parse.quote(path)))


KEEP_DAYS = 7      # an unsure selfie waits this long for a person, then is rejected and deleted


def stored_selfies(api):
    def listing(prefix):
        start = 0
        while True:
            page = api.rows("POST", "/storage/v1/object/list/verification-selfies",
                            {"prefix": prefix, "limit": 100, "offset": start})
            yield from page
            if len(page) < 100:
                return
            start += 100
    for folder in list(listing("")):
        for item in list(listing(folder["name"])):
            yield folder["name"] + "/" + item["name"]


def cleanup(api):
    """Deletes every selfie that no longer has a request waiting on it."""
    since = (datetime.now(timezone.utc) - timedelta(days=KEEP_DAYS)).strftime("%Y-%m-%dT%H:%M:%SZ")
    api.rows("PATCH", "/rest/v1/verification_requests?status=eq.pending&created_at=lt." + since,
             {"status": "rejected"})
    stored = list(stored_selfies(api))     # listed first, so a brand new upload is never missed below
    waiting = {r["selfie_path"] for r in api.rows(
        "GET", "/rest/v1/verification_requests?status=eq.pending&select=selfie_path&limit=1000")}
    old = [p for p in stored if p not in waiting]
    for i in range(0, len(old), 100):
        api.call("DELETE", "/storage/v1/object/verification-selfies", {"prefixes": old[i:i + 100]})
    print("leftover selfies deleted:", len(old))


def run(api, faces):
    done = {"approved": 0, "rejected": 0, "waiting": 0, "errors": 0}
    waiting = api.rows("GET", "/rest/v1/verification_requests?status=eq.pending"
                              "&select=id,user_id,pose,selfie_path,photo_url&order=created_at.asc&limit=100")
    for r in waiting:
        try:
            try:
                selfie = api.download("verification-selfies", r["selfie_path"])
            except urllib.error.HTTPError as e:
                if e.code in (400, 404):   # the person has not sent the picture yet
                    continue
                raise
            prefix = api.url + "/storage/v1/object/public/profile-photos/" + r["user_id"] + "/"
            current = api.rows("GET", "/rest/v1/photos?position=eq.0&select=url&user_id=eq." + r["user_id"])
            if not current or current[0]["url"] != r["photo_url"] or not r["photo_url"].startswith(prefix):
                verdict = "rejected"       # the main photo changed since they asked
            else:
                photo = api.download("profile-photos", r["photo_url"].split("/profile-photos/", 1)[1])
                verdict = decide(faces, selfie, photo, r["pose"])
            if verdict is None:
                done["waiting"] += 1
                continue
            changed = api.rows("PATCH", "/rest/v1/verification_requests?status=eq.pending&id=eq." + r["id"],
                               {"status": verdict})
            if not changed:
                continue
            if verdict == "approved":
                api.rows("PATCH", "/rest/v1/profiles?id=eq." + r["user_id"], {"is_verified": True})
            api.call("DELETE", "/storage/v1/object/verification-selfies", {"prefixes": [r["selfie_path"]]})
            done[verdict] += 1
        except Exception as e:             # keep going; do not print details in a public log
            done["errors"] += 1
            print("one request failed:", type(e).__name__)
    print(json.dumps(done))
    return done


if __name__ == "__main__":
    key = os.environ.get("SUPABASE_SERVICE_ROLE_KEY", "")
    if not key:
        print("No key yet: add the SUPABASE_SERVICE_ROLE_KEY secret. Nothing to do.")
        sys.exit(0)
    folder = os.environ.get("MODEL_DIR", "/tmp")
    api = Api(os.environ["SUPABASE_URL"], key)
    result = run(api, Faces(folder))
    cleanup(api)
    sys.exit(1 if result["errors"] else 0)
