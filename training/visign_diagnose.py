"""Vì sao model app đúng rất ít trên ViSign? Thử từng nghi can, KHÔNG train gì. Chạy trên Colab sau visign_experiment.py
(cần /content/VSL/.eval và bộ nhớ đệm trên Drive còn đó):

    !python /content/drive/MyDrive/vslv-train/visign/visign_diagnose.py

Nghi can: đoạn tay buông trước/sau khi ký · video lật gương · cỡ mặt suy ra bị lệch · ký hiệu khác vùng miền.
"""
import collections, json, os, pickle, sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import visign_experiment as v  # đặt TF_USE_LEGACY_KERAS và dùng lại cách tính đặc trưng, cách chấm

# hệ số đã căn trong lần chạy chính (log: "căn khung mặt theo mốc cơ thể")
K, O = 0.5265213682964742, np.array([-0.0015897412085905671, 0.01761881448328495])
LOG = f"{v.OUT}/diagnose.txt"


def log(*a):
    line = " ".join(str(x) for x in a)
    print(line, flush=True)
    open(LOG, "a", encoding="utf-8").write(line + "\n")


def parts(f):
    """(T,136) → hình dạng (T,2,63), vị trí (T,2,4) so với mặt, vector hai cổ tay (T,2)."""
    h = f[:, :134].reshape(len(f), 2, 67)
    return h[..., :63].copy(), h[..., 63:].copy(), f[:, 134:].copy()


def join(shape, loc, inter):
    return np.concatenate([np.concatenate([shape, loc], -1).reshape(len(shape), -1), inter], -1)


def mirror(f):
    shape, loc, inter = parts(f)
    shape, loc = shape[:, ::-1].copy(), loc[:, ::-1].copy()
    shape[..., 0::3] *= -1
    loc[..., 0::2] *= -1
    inter[:, 1] *= -1
    return join(shape, loc, inter)


def face_scale(f, s):
    shape, loc, inter = parts(f)
    return join(shape, loc / s, inter / s)


def trim_low(f, thr):
    """Cắt hai đầu những khung mà không tay nào giơ cao hơn `thr` bề ngang mặt dưới tâm mặt."""
    shape, loc, _ = parts(f)
    present = np.abs(shape).sum(-1) > 0
    up = (present & (loc[..., 1] < thr)).any(1)
    if up.sum() < 4:
        return f
    i = np.flatnonzero(up)
    return f[i[0]: i[-1] + 1]


def lowest_at_ends(feats):
    """Cổ tay cao nhất nằm ở đâu (đơn vị bề ngang mặt, dương = dưới mặt): khung đầu, khung giữa, khung cuối."""
    out = []
    for f in feats:
        shape, loc, _ = parts(f)
        present = np.abs(shape).sum(-1) > 0
        y = np.where(present, loc[..., 1], np.inf).min(1)
        out.append([y[0], np.min(y), y[-1], len(f)])
    a = np.array(out)
    a = a[np.isfinite(a).all(1)]
    return dict(zip(("đầu", "cao nhất", "cuối", "số khung"), np.round(np.median(a, 0), 2).tolist()))


def main():
    open(LOG, "w").close()
    os.chdir(v.REPO)
    sys.path.insert(0, f"{v.REPO}/training/eval")
    import try_models as tm
    from eval_and_train import load_tfjs

    app = [v.nfc(a) for a in json.load(open("public/labels.json", encoding="utf-8"))]
    M = json.load(open(".eval/visign_manifest.json", encoding="utf-8"))
    C = pickle.load(open(f"{v.WORK}/cache/rich.pkl", "rb"))
    F, y, region = [], [], []
    for m in M:
        (r,) = C[v.md5(m["path"])]
        f = v.proxy_features(tm, r, K, O) if r is not None else None
        if f is not None:
            F.append(f)
            y.append(app.index(m["word"]))
            region.append(m["region"])
    y, region = np.array(y), np.array(region)
    models = [load_tfjs("public/models/vsl"), load_tfjs("/content/vsl_b")]
    D = tm.load(".eval")
    X = tm.features_of(D, "face")
    log("vị trí tay · dataset gốc:", lowest_at_ends(list(X.values())))
    log("vị trí tay · ViSign     :", lowest_at_ends(F))

    variants = {"như đã đo": lambda f: f, "lật gương": mirror}
    for thr in (2.0, 2.5, 3.0):
        variants[f"cắt đoạn tay thấp hơn {thr}"] = lambda f, t=thr: trim_low(f, t)
    for s in (0.8, 1.25, 1.5):
        variants[f"cỡ mặt x{s}"] = lambda f, s=s: face_scale(f, s)
    P = {}
    for name, fn in variants.items():
        P[name] = v.predict(models, [fn(f) for f in F])
        log(f"{name:28}", v.metrics(P[name], y, app))
    for name in ("như đã đo", "cắt đoạn tay thấp hơn 2.5"):
        log(f"-- theo vùng ({name}):", {g: round(v.metrics(P[name][region == g], y[region == g], app)["dung_tu"], 3) for g in sorted(set(region))})
        top = P[name].argmax(1)
        log("   từ model hay đoán ra:", [(app[i], n) for i, n in collections.Counter(top.tolist()).most_common(6)])
        log("   đúng theo từ:", {app[w]: f"{int((top[y == w] == w).sum())}/{int((y == w).sum())}" for w in sorted(set(y.tolist()))})
    log("XONG")


if __name__ == "__main__":
    main()
