"""Thử thêm ViSign-V1 vào model từ đơn và ĐO TRÊN NGƯỜI KÝ CHƯA GẶP, trước và sau. Chạy trên Colab (đã nối Drive):

    !python /content/drive/MyDrive/vslv-train/visign/visign_experiment.py

ViSign-V1 (Zenodo 23457803, CC BY 4.0): chỉ lấy video góc chính diện của những từ trùng 100 từ của app, đọc từng
file trong zip bằng HTTP Range. 12 người ký chia 3 lượt: lượt nào cũng giữ riêng 4 người KHÔNG cho vào train,
nên mọi video ViSign đều được chấm bởi model chưa từng thấy người ký đó.

Mặt người ký trong ViSign bị làm mờ nên BlazeFace đo bề ngang mặt sai (to gấp đôi). Ở đây suy khung mặt từ mốc
cơ thể (mũi + bề ngang vai), căn hệ số trên dataset gốc là nơi có cả hai.

Kết quả: MyDrive/vslv-train/visign/{report.json, log.txt, model/a, model/b}.
"""
import collections, glob, hashlib, io, json, os, pickle, shutil, struct, subprocess, sys, time, traceback
import unicodedata, urllib.error, urllib.request, zipfile, zlib
from multiprocessing import get_context

import numpy as np

os.environ["TF_USE_LEGACY_KERAS"] = "1"  # bộ xuất TF.js cần Keras 2
REPO = "/content/VSL"
WORK = "/content/drive/MyDrive/vslv-train"
OUT = f"{WORK}/visign"
VIS = "/content/visign_videos"
ZENODO = "https://zenodo.org/api/records/23457803"
# Ngưỡng của app (lib/constants.ts, commit fe1606c) — để chấm đúng như màn Luyện tập
THRESHOLD, MIN_CONF = 0.4, 0.22
WORD_THRESHOLDS = {"Xe đạp": 0.35, "Ban đêm": 0.3, "Cách ly": 0.3, "Ngón tay": 0.3, "Thăm": 0.3, "An ủi": 0.25,
                   "Bệnh nhân": 0.25, "Học sinh": 0.25, "Phục hồi": 0.25, "Xe máy": 0.25, "Thương": 0.22, "Chấp nhận": 0.2}

nfc = lambda s: unicodedata.normalize("NFC", s)
key = lambda s: nfc(s).lower().strip().replace("_", " ")
md5 = lambda p: hashlib.md5(open(p, "rb").read()).hexdigest()


def log(*a):
    line = " ".join(str(x) for x in a)
    print(line, flush=True)
    with open(f"{OUT}/log.txt", "a", encoding="utf-8") as f:
        f.write(line + "\n")


def cached(name, func, init, initargs, paths):
    """Như notebook train: nhớ kết quả theo nội dung file, lưu vào Drive mỗi 200 video."""
    cf = f"{WORK}/cache/{name}.pkl"
    C = pickle.load(open(cf, "rb")) if os.path.exists(cf) else {}
    keys = [md5(p) for p in paths]
    todo = [(j, p) for j, p in enumerate(paths) if keys[j] not in C]
    log(f"{name}: {len(paths)} video, cần trích mới {len(todo)}")

    def save():
        pickle.dump(C, open(cf + ".tmp", "wb"))
        os.replace(cf + ".tmp", cf)

    if todo:
        with get_context("spawn").Pool(os.cpu_count() or 2, initializer=init, initargs=initargs) as pool:
            for k, r in enumerate(pool.imap_unordered(func, todo, chunksize=2)):
                C[keys[r[0]]] = r[1:]
                if k % 200 == 199:
                    log(f"  {name} {k + 1}/{len(todo)}")
                    save()
        save()
    return [C[k] for k in keys]


# ---------------- dataset gốc (y hệt ô 2, 4, 5 của notebook train) ----------------
def build_original(el, er):
    if not os.path.isdir(".eval/videos/dataset"):
        from huggingface_hub import hf_hub_download
        z = hf_hub_download("star092304/ViSignLanguage-Video", "dataset.zip", repo_type="dataset", local_dir="/content/hf")
        with zipfile.ZipFile(z) as f:
            f.extractall(".eval/videos")
    train = ".eval/videos/dataset/train"
    dirs = {nfc(d): d for d in os.listdir(train)}
    for old in glob.glob(f"{train}/*/extra*.mp4"):
        os.remove(old)
    n = 0
    for w in sorted(os.listdir(f"{WORK}/extra")):  # video người dùng đã duyệt ở ô 8
        for p in sorted(glob.glob(f"{WORK}/extra/{w}/*.mp4")):
            shutil.copy(p, f"{train}/{dirs[nfc(w)]}/extra{n:05d}.mp4")
            n += 1
    log("video bổ sung đã duyệt:", n)
    samples = sorted((f"{train}/{d}/{fn}", nfc(d)) for d in os.listdir(train) for fn in os.listdir(f"{train}/{d}") if fn.lower().endswith(".mp4"))
    res = cached("hands", el._extract, el._init, (".eval/hand_landmarker.task",), [p for p, _ in samples])
    labels = sorted({l for _, l in samples})
    l2i = {l: i for i, l in enumerate(labels)}
    kept = [(p, l, r[0]) for (p, l), r in zip(samples, res) if r[0] is not None]
    np.savez_compressed(".eval/landmarks_raw.npz", data=np.concatenate([k[2] for k in kept]),
                        lens=np.array([len(k[2]) for k in kept]), y=np.array([l2i[k[1]] for k in kept]),
                        names=np.array([k[0] for k in kept]))
    json.dump(labels, open(".eval/labels.json", "w", encoding="utf-8"), ensure_ascii=False)
    subprocess.run([sys.executable, "training/eval/audit_data.py", "--data", ".eval"], check=True)
    subprocess.run([sys.executable, "training/eval/scan_frames.py", "--data", ".eval"], check=True)

    z = np.load(".eval/landmarks_raw.npz")
    names, y = [str(x) for x in z["names"]], z["y"]
    A = json.load(open(".eval/audit.json"))
    S = {int(k): np.array(v, bool) for k, v in json.load(open(".eval/solid_frames.json")).items()}
    T = np.load(".eval/thumbs16.npz")
    clean = sorted(int(i) for i in A["group"])
    full = collections.defaultdict(list)
    for i in clean:
        if not S[i].any():
            full[int(y[i])].append((i, T[str(i)].astype(np.int16)))
    padded = {}
    for p in [i for i in clean if S[i].any()]:
        core = T[str(p)][~S[p]].astype(np.int16)
        best, bd = None, 1e9
        for c, t in full[int(y[p])]:
            m = len(core)
            if m == 0 or len(t) < m:
                continue
            d = min(float(np.abs(t[s:s + m] - core).mean()) for s in range(len(t) - m + 1))
            if d < bd:
                best, bd = c, d
        padded[str(p)] = [best, bd]
    json.dump(padded, open(".eval/padded_src.json", "w"))

    res = cached("rich", er._extract, er._init, (".eval",), [names[j] for j in clean])
    lens, aspect = np.zeros(len(names), np.int32), np.ones(len(names), np.float32)
    parts = [[] for _ in range(7)]
    rich = {}
    for j, (r,) in zip(clean, res):
        if r is None:
            continue
        rich[j] = r
        lens[j], aspect[j] = len(r[0]), r[5]
        for k, src in enumerate((0, 1, 2, 3, 4, 6, 7)):
            parts[k].append(r[src])
    np.savez_compressed(".eval/rich.npz", lens=lens, aspect=aspect, y=z["y"], names=z["names"],
                        **{k: np.concatenate(v) for k, v in zip(("hands", "world", "pose", "face", "tpos", "hlab", "hscore"), parts)})
    if os.path.exists(".eval/split.npz"):
        os.remove(".eval/split.npz")
    return rich


# ---------------- ViSign-V1 ----------------
def get_range(url, a, b):
    for k in range(8):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "dataset-fetch", "Range": f"bytes={a}-{b}"})
            with urllib.request.urlopen(req, timeout=180) as r:
                assert r.status == 206, f"máy chủ trả {r.status}, không phải một phần file"
                data = r.read()
            assert len(data) == b - a + 1, "tải thiếu"
            return data
        except urllib.error.HTTPError as e:
            if e.code not in (429, 500, 502, 503, 504) or k == 7:
                raise
            time.sleep(int(e.headers.get("Retry-After") or 20 * (k + 1)))
        except Exception:
            if k == 7:
                raise
            time.sleep(10 * (k + 1))


def fetch_visign(app_labels):
    """→ [{word, region, signer, path}] cho video góc chính diện của các từ trùng với app. Tên file là số, không lấy từ zip."""
    manifest_file = ".eval/visign_manifest.json"
    if os.path.exists(manifest_file):
        M = json.load(open(manifest_file, encoding="utf-8"))
        if M and all(os.path.exists(m["path"]) for m in M):
            return M
    app = {key(a): a for a in app_labels}
    rec = json.load(urllib.request.urlopen(urllib.request.Request(ZENODO, headers={"User-Agent": "dataset-fetch"}), timeout=120))
    url, size = rec["files"][0]["links"]["self"], rec["files"][0]["size"]

    class HttpFile(io.RawIOBase):
        pos = 0
        def seekable(self): return True
        def readable(self): return True
        def tell(self): return self.pos
        def seek(self, off, whence=0):
            self.pos = off if whence == 0 else self.pos + off if whence == 1 else size + off
            return self.pos
        def readinto(self, buf):
            if not len(buf) or self.pos >= size:
                return 0
            data = get_range(url, self.pos, min(size, self.pos + len(buf)) - 1)
            self.pos += len(data)
            buf[: len(data)] = data
            return len(data)

    with zipfile.ZipFile(io.BufferedReader(HttpFile(), 1 << 20)) as z:
        infos = z.infolist()
    want = []
    for i in infos:
        p = i.filename.split("/")
        if len(p) >= 6 and p[-2] == "front" and p[-1].lower().endswith(".mp4") and key(p[1]) in app:
            want.append((i, app[key(p[1])], p[2], p[3]))
    log(f"ViSign: {len(want)} video chính diện của {len({w for _, w, _, _ in want})} từ trùng app, {sum(i.file_size for i, *_ in want) / 1e9:.2f} GB")
    os.makedirs(VIS, exist_ok=True)
    M = []
    for n, (i, word, region, signer) in enumerate(want):
        path = f"{VIS}/{n:04d}.mp4"
        if not (os.path.exists(path) and os.path.getsize(path) == i.file_size):
            blob = get_range(url, i.header_offset, min(size, i.header_offset + 30 + 2048 + i.compress_size) - 1)
            fnlen, extralen = struct.unpack("<HH", blob[26:30])
            data = blob[30 + fnlen + extralen:][: i.compress_size]
            if i.compress_type == zipfile.ZIP_DEFLATED:
                data = zlib.decompress(data, -15)
            else:
                assert i.compress_type == zipfile.ZIP_STORED, f"kiểu nén lạ {i.compress_type}"
            assert zlib.crc32(data) == i.CRC, f"sai CRC: {i.filename}"
            open(path, "wb").write(data)
            time.sleep(0.7)  # Zenodo giới hạn số yêu cầu mỗi phút
        M.append({"word": word, "region": region, "signer": signer, "path": path})
        if n % 50 == 49:
            log(f"  tải {n + 1}/{len(want)}")
    json.dump(M, open(manifest_file, "w", encoding="utf-8"), ensure_ascii=False)
    return M


# ---------------- khung mặt suy từ mốc cơ thể ----------------
def pose_ref(r):
    """→ (mũi, bề ngang vai), đơn vị = bề ngang khung. r = kết quả extract_rich._extract."""
    p = r[2].astype(np.float32).copy()
    p[..., 1] *= float(r[5])
    ok = p[:, 1, 2] > 0
    if not ok.any():
        return None
    u = float(np.median(np.linalg.norm(p[ok, 1, :2] - p[ok, 2, :2], axis=-1)))
    return (np.median(p[ok, 0, :2], 0), u) if u > 1e-3 else None


def face_ref(r):
    f = r[3].astype(np.float32).copy()
    f[:, 1] *= float(r[5])
    ok = f[:, 2] > 0
    return (np.median(f[ok, :2], 0), float(np.median(f[ok, 2]))) if ok.any() else None


def calibrate(rich):
    ratio, off, pairs = [], [], []
    for r in rich.values():
        p, f = pose_ref(r), face_ref(r)
        if p and f:
            ratio.append(f[1] / p[1])
            off.append((f[0] - p[0]) / p[1])
            pairs.append((p, f))
    ratio, off = np.array(ratio), np.array(off)
    k, o = float(np.median(ratio)), np.median(off, 0)
    err_w = [abs(k * p[1] - f[1]) / f[1] for p, f in pairs]
    err_c = [np.linalg.norm(p[0] + o * p[1] - f[0]) / f[1] for p, f in pairs]
    info = {"videos": len(pairs), "mat_tren_vai": k, "lech_tam": [float(o[0]), float(o[1])],
            "sai_be_ngang_trung_vi": float(np.median(err_w)), "sai_be_ngang_90": float(np.percentile(err_w, 90)),
            "sai_tam_trung_vi_theo_be_ngang_mat": float(np.median(err_c))}
    log("căn khung mặt theo mốc cơ thể:", json.dumps(info, ensure_ascii=False))
    return k, o, info


def proxy_features(tm, r, k, o):
    p = pose_ref(r)
    if p is None:
        return None
    asp = float(r[5])
    c, w = p[0] + o * p[1], k * p[1]
    face = np.tile(np.array([c[0], c[1] / asp, w, w / asp], np.float32), (len(r[0]), 1))
    return tm.featurize({"hands": [r[0]], "face": [face], "aspect": [r[5]]}, 0, "face")


# ---------------- chấm ----------------
def seq30(f):
    return f if len(f) == 30 else f[np.linspace(0, len(f) - 1, 30).round().astype(int)]


def predict(models, feats):
    X = np.stack([seq30(f) for f in feats]).astype(np.float32)
    return np.mean([m.predict(X, verbose=0, batch_size=256) for m in models], 0)


def metrics(P, y, app):
    """đúng từ · trong 3 từ đầu · được báo Đúng ở màn Luyện tập (SignCapture: từ đang tập được ưu tiên khi sát nút)."""
    if not len(y):
        return {"n": 0}
    top = np.argsort(-P, 1)
    pt = P[np.arange(len(y)), y]
    first = top[:, 0] == y
    chosen = first | ((pt >= 0.2) & (P.max(1) - pt <= 0.15))
    need = np.array([max(MIN_CONF, WORD_THRESHOLDS.get(app[t], THRESHOLD)) for t in y])
    return {"n": int(len(y)), "dung_tu": float(first.mean()), "top3": float((top[:, :3] == np.array(y)[:, None]).any(1).mean()),
            "bao_dung": float((chosen & (pt >= need)).mean())}


def main():
    os.makedirs(OUT, exist_ok=True)
    open(f"{OUT}/log.txt", "w").close()
    if not os.path.isdir(REPO):
        subprocess.run(["git", "clone", "-q", "--depth", "1", "-b", "redesign-vslv", "https://github.com/quang507/VSL.git", REPO], check=True)
    os.chdir(REPO)
    os.makedirs(".eval", exist_ok=True)
    import importlib.util
    from importlib.metadata import version
    missing = [p for p, m in (("mediapipe", "mediapipe"), ("opencv-python-headless", "cv2"), ("scikit-learn", "sklearn"), ("huggingface_hub", "huggingface_hub")) if importlib.util.find_spec(m) is None]
    if importlib.util.find_spec("tf_keras") is None:
        missing.append("tf-keras==" + ".".join(version("tensorflow").split(".")[:2]) + ".*")
    if missing:
        log("cài", missing)
        subprocess.run([sys.executable, "-m", "pip", "-q", "install", *missing], check=True)
    sys.path.insert(0, f"{REPO}/training/eval")
    import extract_landmarks as el, extract_rich as er
    if not os.path.exists(".eval/hand_landmarker.task"):
        urllib.request.urlretrieve(el.TASK_URL, ".eval/hand_landmarker.task")
    for f, url in er.MODELS.items():
        if not os.path.exists(f".eval/{f}"):
            urllib.request.urlretrieve(url, f".eval/{f}")

    log("== 1. dataset gốc")
    rich = build_original(el, er)
    app = [nfc(a) for a in json.load(open("public/labels.json", encoding="utf-8"))]

    log("== 2. ViSign-V1")
    M = fetch_visign(app)
    res = cached("rich", er._extract, er._init, (".eval",), [m["path"] for m in M])

    # từ đây mới nạp TensorFlow (sau khi các tiến trình trích đã xong)
    import try_models as tm
    from eval_and_train import export_tfjs, load_tfjs

    log("== 3. khung mặt")
    k, o, calib = calibrate(rich)
    with zipfile.ZipFile(f"{WORK}/model/vsl-model.zip") as z:  # model thứ hai của app (vsl-b)
        z.extractall("/content/vsl_b")
    before = [load_tfjs("public/models/vsl"), load_tfjs("/content/vsl_b")]

    D = tm.load(".eval")
    X_orig = tm.features_of(D, "face")
    ids = [i for i in X_orig if i in rich and pose_ref(rich[i])]
    real = metrics(predict(before, [X_orig[i] for i in ids]), D["y"][ids], app)
    proxy = metrics(predict(before, [proxy_features(tm, rich[i], k, o) for i in ids]), D["y"][ids], app)
    log("model app trên dataset gốc, khung mặt THẬT:", real)
    log("model app trên dataset gốc, khung mặt SUY TỪ VAI:", proxy)

    log("== 4. chia người ký ViSign")
    # Thư mục S005, S005_01, S006_1… là các buổi quay của CÙNG một người → gộp theo phần trước dấu "_"
    person = lambda s: s.split("_")[0]
    people = sorted({person(m["signer"]) for m in M})
    fold_of = {p: i % 3 for i, p in enumerate(people)}  # 3 lượt, mỗi lượt giữ riêng 4 người của đủ ba vùng
    V = []  # (đặc trưng, nhãn, người ký, lượt bị giữ riêng, vùng)
    for m, (r,) in zip(M, res):
        f = proxy_features(tm, r, k, o) if r is not None else None
        if f is not None:
            p = person(m["signer"])
            V.append((f, app.index(m["word"]), people.index(p), fold_of[p], m["region"]))
    yv = np.array([v[1] for v in V])
    log(f"ViSign dùng được {len(V)}/{len(M)} video · {len(people)} người · mỗi lượt kiểm tra:", [sum(v[3] == i for v in V) for i in range(3)])

    n0 = len(D["y"])
    sess_of = np.full(n0, -1)
    sess_of[D["reps"]] = D["sess"]
    y = np.concatenate([D["y"], yv])
    sess = np.concatenate([sess_of, [100000 + v[2] for v in V]])

    def train(fold, seed):
        """Train trên dataset gốc + ViSign của những người KHÔNG thuộc lượt fold (None = lấy hết)."""
        X = dict(X_orig)
        X.update({n0 + j: v[0] for j, v in enumerate(V) if v[3] != fold})
        t0 = time.time()
        m, _ = tm.fit("cnn", X, y, np.array(sorted(X)), D["nc"], sess, "face", seed=seed)
        log(f"  lượt {fold}, seed {seed}: {len(X)} video, {(time.time() - t0) / 60:.1f} phút")
        return m, len(X)

    log("== 5. chấm trên người ký chưa gặp")
    P_before = predict(before, [v[0] for v in V])
    log("truoc (app hiện tại) · người ký lạ:", metrics(P_before, yv, app))
    P_after = np.zeros_like(P_before)
    for fold in range(3):
        test = np.array([j for j, v in enumerate(V) if v[3] == fold])
        pair = [train(fold, seed)[0] for seed in (42, 7)]
        P_after[test] = predict(pair, [V[j][0] for j in test])
        log(f"lượt {fold} · trước:", metrics(P_before[test], yv[test], app), "· sau:", metrics(P_after[test], yv[test], app))

    words27 = sorted(set(yv.tolist()))
    report = {"can_khung_mat": calib, "goc_mat_that": real, "goc_mat_suy": proxy, "visign_dung_duoc": len(V),
              "nguoi_ky": people, "ket_qua": {}}
    for name, P in (("truoc (app hiện tại)", P_before), ("sau (train có ViSign)", P_after), ("gop ca bon", (P_before + P_after) / 2)):
        R = {"nguoi_ky_la": metrics(P, yv, app)}
        R["theo_vung"] = {g: metrics(P[[v[4] == g for v in V]], yv[[v[4] == g for v in V]], app) for g in sorted({v[4] for v in V})}
        R["theo_tu"] = {app[w]: [int((P[yv == w].argmax(1) == w).sum()), int((yv == w).sum())] for w in words27}
        report["ket_qua"][name] = R
        log(name, "· người ký lạ:", R["nguoi_ky_la"])
    json.dump(report, open(f"{OUT}/report.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    log("== 6. model cuối (train trên tất cả) + kiểm không hỏng trên dataset gốc")
    final = []
    for name, seed in (("a", 42), ("b", 7)):
        m, n = train(None, seed)
        export_tfjs(m, f"{OUT}/model/{name}")
        json.dump({"features": "face", "arch": "cnn", "videos": n, "seed": seed, "visign": True}, open(f"{OUT}/model/{name}/info.json", "w"))
        final.append(m)
    all_orig = sorted(X_orig)
    yo = D["y"][all_orig]
    mine = np.isin(yo, words27)
    for name, models in (("truoc (app hiện tại)", before), ("sau (train có ViSign)", final)):
        Po = predict(models, [X_orig[i] for i in all_orig])
        R = report["ket_qua"][name]
        R["goc_27_tu"] = metrics(Po[mine], yo[mine], app)  # dữ liệu đã train: chỉ để biết có hỏng không
        R["goc_73_tu_con_lai"] = metrics(Po[~mine], yo[~mine], app)
        log(name, "· gốc 27 từ:", R["goc_27_tu"], "· gốc 73 từ:", R["goc_73_tu_con_lai"])
    json.dump(report, open(f"{OUT}/report.json", "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    log("XONG")


if __name__ == "__main__":
    try:
        main()
    except BaseException:
        log("LỖI\n" + traceback.format_exc())
        raise
