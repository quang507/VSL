// Điều khiển app đã cài trên máy ảo Android qua cổng gỡ lỗi của WebView.
const { execFileSync } = require("child_process"); const fs = require("fs");
const ADB = process.env.LOCALAPPDATA + "/Android/Sdk/platform-tools/adb.exe";
const adb = (...a) => execFileSync(ADB, a, { encoding: "utf8" }).trim();
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (n) => fs.writeFileSync(`.eval/and-${n}.png`, execFileSync(ADB, ["exec-out", "screencap", "-p"], { maxBuffer: 5e7 }));
async function attach() {
  for (let k = 0; k < 20; k++) {
    try {
      const pid = adb("shell", "pidof", "vn.vslv.app"); adb("forward", "tcp:9333", `localabstract:webview_devtools_remote_${pid}`);
      const t = (await (await fetch("http://127.0.0.1:9333/json")).json()).find((x) => x.type === "page");
      const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
      let id = 0; const wait4 = new Map(); const logs = [];
      ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) { wait4.get(d.id)?.(d); wait4.delete(d.id); } else if (d.method === "Runtime.exceptionThrown") logs.push("LỖI JS " + (d.params.exceptionDetails.exception?.description ?? d.params.exceptionDetails.text).slice(0, 250)); else if (d.method === "Runtime.consoleAPICalled" && d.params.type === "error") logs.push("console " + d.params.args.map((a) => a.value ?? a.description).join(" ").slice(0, 200)); };
      const send = (method, params = {}) => new Promise((r) => { const i = ++id; wait4.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
      await send("Runtime.enable");
      const ev = async (expression) => { const r = await send("Runtime.evaluate", { expression: `(async()=>{${expression.includes("return") ? expression : "return " + expression}})()`, awaitPromise: true, returnByValue: true, userGesture: true }); if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description?.slice(0, 200)); return r.result?.result?.value; };
      return { ev, logs, close: () => ws.close(),
        url: () => ev("decodeURIComponent(location.pathname+location.search)"),
        text: async (n = 260) => (await ev("document.body?document.body.innerText:''")).replace(/\n+/g, " | ").slice(0, n),
        click: async (re, ms = 15000) => { const t0 = Date.now(); for (;;) { const ok = await ev(`const r=new RegExp(${JSON.stringify(re)}); const e=[...document.querySelectorAll('button,a')].find(x=>x.offsetParent!==null&&!x.disabled&&r.test((x.getAttribute('aria-label')||x.innerText).trim())); if(e){e.scrollIntoView({block:'center'});e.click();return true} return false`); if (ok) return; if (Date.now() - t0 > ms) throw new Error("không thấy nút " + re); await wait(300); } },
        until: async (re, ms = 30000) => { const t0 = Date.now(); while (!(await ev(`new RegExp(${JSON.stringify(re)}).test((document.body?document.body.innerText:""))`))) { if (Date.now() - t0 > ms) return false; await wait(300); } return true; } };
    } catch (e) { await wait(1000); if (k === 19) throw e; }
  }
}
const focus = () => adb("shell", "dumpsys", "window").match(/mCurrentFocus=.*/)?.[0];
module.exports = { adb, wait, shot, attach, focus };
