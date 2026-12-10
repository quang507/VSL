// Chấm lại các đoạn đã ghi bằng scripts/capture-segments.cjs với đúng hai model của app, rồi thử luật
// "đứng đầu rõ ràng" (lib/verdict.ts) ở nhiều mức. Đếm: ký đúng được báo Đúng · ký TỪ KHÁC mà lọt.
//   node scripts/calibrate-verdict.cjs .eval/segments
// LƯU Ý: bảng ngưỡng CURRENT bên dưới chép từ lib/constants.ts (WORD_THRESHOLDS); đổi ở đó thì đổi ở đây.
const fs = require("node:fs");
const path = require("node:path");
const tf = require(require.resolve("@tensorflow/tfjs", { paths: [process.cwd()] }));
const DIR = process.argv[2];
const nfc = (s) => s.normalize("NFC");
const labels = JSON.parse(fs.readFileSync("public/labels.json", "utf8")).map(nfc);
const CURRENT = { "Xe đạp": 0.35, "Ban đêm": 0.3, "Cách ly": 0.3, "Ngón tay": 0.3, "Thăm": 0.3, "An ủi": 0.25, "Bệnh nhân": 0.25, "Học sinh": 0.25, "Phục hồi": 0.25, "Xe máy": 0.25, "Thương": 0.22, "Chấp nhận": 0.2 };
const thr = (t) => CURRENT[labels[t]] ?? 0.4;
const SEQ = 30;

async function load(dir) {
  const mj = JSON.parse(fs.readFileSync(path.join(dir, "model.json"), "utf8"));
  const buf = fs.readFileSync(path.join(dir, mj.weightsManifest[0].paths[0]));
  return tf.loadLayersModel(tf.io.fromMemory({ modelTopology: mj.modelTopology, weightSpecs: mj.weightsManifest[0].weights, weightData: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) }));
}
const resample = (fr) => {
  const T = fr.length, out = new Float32Array(SEQ * 136);
  for (let i = 0; i < SEQ; i++) out.set(fr[T === 1 ? 0 : Math.round((i * (T - 1)) / (SEQ - 1))], i * 136);
  return out;
};

// → "pass" | "fail" | "unclear"; min = 0 nghĩa là luật hiện tại
function judge(p, target, min, ratio) {
  const top = p.map((c, i) => ({ i, c })).sort((a, b) => b.c - a.c).slice(0, 3);
  let best = top[0];
  const cand = top.find((t) => t.i === target);
  if (cand && (cand === best || (cand.c >= 0.2 && best.c - cand.c <= 0.15))) best = cand;
  if (best.c < 0.22) return "unclear";
  if (best.i !== target) return "fail";
  if (best.c >= thr(target)) return "pass";
  return min && top[0].i === target && best.c >= min && best.c >= ratio * top[1].c ? "pass" : "fail";
}

(async () => {
  await tf.setBackend("cpu");
  const models = [await load("public/models/vsl"), await load("public/models/vsl-b")];
  for (const kind of fs.readdirSync(DIR).filter((k) => fs.statSync(path.join(DIR, k)).isDirectory())) {
    const rows = [];
    for (const f of fs.readdirSync(path.join(DIR, kind))) {
      const w = labels.indexOf(nfc(f.slice(0, -5)));
      if (w < 0) continue;
      for (const seg of JSON.parse(fs.readFileSync(path.join(DIR, kind, f), "utf8"))) {
        if (!seg.length) continue;
        const x = tf.tensor(resample(seg.map((fr) => Float32Array.from(fr))), [1, SEQ, 136]);
        const ps = models.map((m) => m.predict(x).dataSync());
        x.dispose();
        rows.push({ w, p: Array.from(ps[0], (v, i) => (v + ps[1][i]) / 2) });
      }
    }
    const top1 = rows.filter((r) => r.p.indexOf(Math.max(...r.p)) === r.w).length;
    console.log(`\n===== khung ${kind}: ${rows.length} lần ký, ${new Set(rows.map((r) => r.w)).size} từ · model chọn đúng từ ${top1}`);
    const grid = [[0, 0], [0.3, 2], [0.3, 1.5], [0.25, 3], [0.25, 2], [0.25, 1.5], [0.22, 3], [0.22, 2], [0.22, 1.5]];
    let base = null;
    for (const [min, ratio] of grid) {
      let pass = 0;
      const gained = [], leaks = [];
      for (const r of rows) {
        const j = judge(r.p, r.w, min, ratio);
        if (j === "pass") { pass++; if (min && judge(r.p, r.w, 0, 0) !== "pass") gained.push(`${labels[r.w]} ${Math.round(r.p[r.w] * 100)}`); }
        for (let t = 0; t < labels.length; t++) if (t !== r.w && judge(r.p, t, min, ratio) === "pass") leaks.push(`${labels[r.w]}→${labels[t]} ${Math.round(r.p[t] * 100)}%`);
      }
      if (!min) base = new Set(leaks);
      const fresh = leaks.filter((l) => !base.has(l));
      console.log(`${min ? `điểm ≥ ${min}, gấp ${ratio} lần từ thứ hai` : "luật hiện tại"}: báo Đúng ${pass}/${rows.length} (${((100 * pass) / rows.length).toFixed(1)}%) · ký từ khác lọt ${leaks.length}${min ? ` (mới thêm ${fresh.length}: ${fresh.join(", ") || "không"})` : ""}`);
      if (min === 0.25 && ratio === 2) console.log("   được cứu:", gained.join(", "));
      if (!min) console.log("   đang lọt:", leaks.join(", "));
    }
    const wrong = rows.filter((r) => judge(r.p, r.w, 0.25, 2) !== "pass").map((r) => {
      const top = r.p.map((c, i) => [labels[i], Math.round(c * 100)]).sort((a, b) => b[1] - a[1]).slice(0, 2);
      return `${labels[r.w]} (${top.map((t) => t.join(" ")).join(" / ")})`;
    });
    console.log("còn trượt với luật 0,25 / gấp 2:", wrong.join(", "));
  }
})();
