"use client";

import { asset } from "@/lib/base";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, MapPin, Check } from "lucide-react";
import { Btn, IconBtn, IconCircle } from "@/components/ui";
import { REGIONS, saveProfile, type Region } from "@/lib/profile";
import { useLabels } from "@/lib/useLabels";
import { buildLessons } from "@/lib/lessons";
import { practiceUrl } from "@/lib/nav";

// Luồng chào mừng (docs/NGHIEN_CUU_UX.md mục 8): cho người học thấy ký hiệu đầu tiên càng sớm càng tốt.
// Chỉ hỏi vùng ký hiệu; tên đổi trong Cài đặt, mục tiêu mỗi ngày hỏi ở Lộ trình sau 3 từ đầu tiên,
// camera được giải thích ngay lúc mở camera lần đầu (màn bài học).
export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [region, setRegion] = useState<Region>("hcm");
  const { labels } = useLabels();

  const finish = () => {
    saveProfile({ region, onboarded: true, goalAsked: false });
    const first = buildLessons(labels)[0];
    router.replace(first?.words[0] ? practiceUrl(first.words[0], first.id) : "/");
  };

  // Figma · Onboarding · "Screen / Welcome" (302:9472). App không có tài khoản → thay khối
  // "Đăng nhập nhanh" (Google/Apple/Facebook) bằng một nút Bắt đầu; dữ liệu lưu trên máy.
  if (step === 0)
    return (
      <main className="app" style={{ padding: 0, gap: 0, minHeight: "100dvh", overflow: "hidden" }}>
        {/* Group / Background Decorations (302:9515): x −40, y −43.5, 541×300 */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/img/figma/w-blobs.svg")} alt="" width={541} height={300} style={{ position: "absolute", left: -40, top: -43.5, width: 541, height: 300, zIndex: -1, pointerEvents: "none" }} />
        <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "flex-end", paddingTop: "calc(env(safe-area-inset-top) + 34px)" }}>
          {/* Image / Brand Logo (302:9527): 120×82 */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={asset("/img/logo.webp")} alt="VSLV — Learn. Sign. Connect." style={{ width: 120, height: 82, objectFit: "contain", margin: "0 auto 4px", flex: "none" }} />
          {/* Group / Welcome Artwork (302:9473): khung 402×341, toạ độ theo % */}
          <div className="welcome-art" aria-hidden>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/img/figma/w-string.webp")} alt="" style={{ left: "0%", top: "32.55%", width: "100%", height: "67.45%" }} />
            <span style={{ left: "51%", top: "14.66%", width: "44.36%", height: "53.39%" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={asset("/img/figma/w-mascot.webp")} alt="" style={{ width: "84.12%", height: "85.03%", transform: "rotate(11.72deg)" }} />
            </span>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/img/figma/w-presenter.webp")} alt="" fetchPriority="high" style={{ left: "10.45%", top: "11.73%", width: "69.65%", height: "78.01%" }} />
            <span style={{ left: "50%", top: "0%", width: "27.78%", height: "32.5%" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={asset("/img/figma/w-greeting.webp")} alt="" style={{ width: "80.6%", height: "80.08%", transform: "rotate(16.65deg)" }} />
            </span>
          </div>
        </div>
        {/* Group / Authentication Options (302:9479) — app không có tài khoản: giữ khung, thay nội dung */}
        <section className="welcome-sheet">
          <div className="col center" style={{ gap: 0 }}>
            <h1 className="h3" style={{ color: "var(--txt)", lineHeight: "32px" }}>
              Học ngôn ngữ ký hiệu
            </h1>
            <p className="bm" style={{ margin: 0, fontSize: 16, lineHeight: "24px" }}>
              Cùng khám phá ngôn ngữ ký hiệu Việt Nam nhé.
            </p>
          </div>
          <ul className="col" style={{ listStyle: "none", margin: 0, padding: 0, gap: 10 }}>
            {[
              ["1", "Xem người thật làm mẫu, xem chậm được"],
              ["2", "Làm theo trước camera, app chấm ngay trên máy"],
              ["3", "Biết đúng sai bằng rung và màu, không cần âm thanh"],
            ].map(([n, t]) => (
              <li key={n} className="row" style={{ gap: 12 }}>
                <span className="icon-circle" style={{ width: 28, height: 28, background: "var(--acc-subtle)", color: "var(--acc)", fontWeight: 700, fontSize: 14 }}>
                  {n}
                </span>
                <span className="bm" style={{ color: "var(--txt)", fontSize: 15 }}>
                  {t}
                </span>
              </li>
            ))}
          </ul>
          <Btn onClick={() => setStep(1)} style={{ background: "var(--yel)", color: "var(--txt)", boxShadow: "0 4px 0 #c99a12" }}>
            Bắt đầu
          </Btn>
          <p className="sm center" style={{ margin: 0 }}>
            Không cần tài khoản · tiến độ lưu ngay trên máy
          </p>
        </section>
      </main>
    );

  return (
    <main className="app" style={{ gap: 22 }}>
      <div className="topbar" style={{ gap: 14 }}>
        <IconBtn icon={ChevronLeft} label="Quay lại" onClick={() => setStep(0)} />
      </div>
      <h1 className="h2">Bạn dùng ký hiệu vùng nào?</h1>
      <p className="bm" style={{ margin: 0 }}>
        Ký hiệu có thể khác nhau giữa các vùng. Hiện lựa chọn này chỉ đổi video trong Từ điển; bài học và chấm bằng camera chưa chia theo vùng. Bạn đổi lại được bất cứ lúc nào.
      </p>
      <div className="col">
        {REGIONS.map((r) => {
          const sel = r.id === region;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setRegion(r.id)}
              aria-pressed={sel}
              className="card card--row"
              style={{ border: sel ? "2.5px solid var(--brand)" : "2.5px solid transparent", background: sel ? "var(--brand-soft)" : "var(--surface)", textAlign: "left" }}
            >
              <IconCircle icon={MapPin} bg={sel ? "var(--surface)" : "var(--neu)"} fg="var(--acc)" square size={48} />
              <span className="col col--tight grow">
                <span className="bb">{r.name}</span>
                <span className="sm">{r.sub}</span>
              </span>
              <span className="icon-circle" style={{ width: 26, height: 26, background: sel ? "var(--brand)" : "var(--surface)", border: sel ? "none" : "2px solid var(--line)", color: "#fff" }}>
                {sel && <Check size={16} aria-hidden />}
              </span>
            </button>
          );
        })}
      </div>
      <div className="grow" />
      <Btn onClick={finish}>Học từ đầu tiên</Btn>
    </main>
  );
}
