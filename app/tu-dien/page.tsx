"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search, X, CheckCircle2, ChevronRight, Camera, RotateCcw, WifiOff, Play } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import { Segmented } from "@/components/ui";
import { useLabels } from "@/lib/useLabels";
import { useProgress } from "@/lib/useProgress";
import { useProfile } from "@/lib/profile";
import { buildLessons } from "@/lib/lessons";
import { dueWords, isLearned } from "@/lib/progress";
import { practiceUrl } from "@/lib/nav";
import { thumbUrl } from "@/lib/theme";
import { shuffle } from "@/lib/shuffle";
import DictVideo from "@/components/DictVideo";
import { useSaved } from "@/lib/saved";
import { useOnline } from "@/lib/useOnline";
import { speakVietnamese } from "@/lib/feedback";
import { HAS_QIPEDC, QIPEDC_SOURCE, fold, useQipedc, wordUrl, videoUrl, preferredVariant, type QEntry } from "@/lib/qipedc";

// Chữ cái đầu theo bảng chữ Việt: bỏ dấu thanh, giữ Ă Â Đ Ê Ô Ơ Ư
const initial = (w: string) =>
  w.normalize("NFD").replace(/[̣̀́̃̉]/g, "").normalize("NFC").charAt(0).toUpperCase();

const ALPHABET = "A Ă Â B C D Đ E Ê G H I K L M N O Ô Ơ P Q R S T U Ư V X Y".split(" ");
type Tab = "cam" | "abc" | "all";

function groupByLetter(words: string[]) {
  const g: [string, string[]][] = [];
  for (const w of words) {
    const k = initial(w);
    if (g.length && g[g.length - 1][0] === k) g[g.length - 1][1].push(w);
    else g.push([k, [w]]);
  }
  return g;
}

function QRow({ e, trained }: { e: QEntry; trained: boolean }) {
  const first = e.s[0];
  const n = Object.keys(first.v).length;
  return (
    <Link href={wordUrl(e.w)}>
      <span className="col col--tight grow" style={{ minWidth: 0 }}>
        <span className="bb">{e.w}</span>
        <span className="sm" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
          {[e.s.length > 1 ? `${e.s.length} nghĩa` : first.t, n > 1 ? `${n} miền` : "", first.d].filter(Boolean).join(" · ")}
        </span>
      </span>
      {trained && <Camera size={20} color="var(--acc)" aria-label="Chấm được bằng camera" />}
      <ChevronRight size={20} color="var(--txt3)" aria-hidden />
    </Link>
  );
}

export default function Dictionary() {
  const { labels, loading } = useLabels();
  const { entries, loading: qLoading } = useQipedc();
  const [progress] = useProgress();
  const { profile } = useProfile();
  const { saved } = useSaved();
  const online = useOnline();
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<Tab>("cam");
  const [topic, setTopic] = useState<string>("all");
  const [letter, setLetter] = useState("A");
  const listRef = useRef<HTMLDivElement>(null);
  const lessons = useMemo(() => buildLessons(labels), [labels]);
  const topicOf = useMemo(() => {
    const m: Record<string, string> = {};
    for (const l of lessons) for (const w of l.words) m[w] = l.title;
    return m;
  }, [lessons]);
  const trainedSet = useMemo(() => new Set(labels.map(fold)), [labels]);
  const due = useMemo(() => new Set(dueWords(progress, labels)), [progress, labels]);

  // Nhớ tab; hỗ trợ URL param ?tab=cam|abc|all
  useEffect(() => {
    if (!HAS_QIPEDC) return; // chỉ còn một danh sách
    try {
      const sp = new URLSearchParams(window.location.search);
      const urlTab = sp.get("tab") as Tab | null;
      if (urlTab === "all" || urlTab === "cam" || urlTab === "abc") {
        setTab(urlTab);
      } else {
        const t = localStorage.getItem("vsl-dict-tab");
        if (t === "all" || t === "cam" || t === "abc") setTab(t);
      }
    } catch {}
  }, []);
  const pickTab = (t: Tab) => {
    setTab(t);
    try {
      localStorage.setItem("vsl-dict-tab", t);
    } catch {}
  };

  const alphabetEntries = useMemo(() => entries.filter((e) => e.k === 2), [entries]);
  const numberEntries = useMemo(() => entries.filter((e) => e.k === 1), [entries]);

  const wordOfDay = useMemo(() => {
    if (!labels.length) return "";
    const d = new Date();
    return labels[(d.getFullYear() * 372 + d.getMonth() * 31 + d.getDate()) % labels.length];
  }, [labels]);

  // Từ đã học gần đây: theo lần luyện cuối
  const recent = useMemo(
    () =>
      Object.entries(progress.words)
        .filter(([w, s]) => labels.includes(w) && s.attempts > 0)
        .sort((a, b) => (b[1].last ?? 0) - (a[1].last ?? 0))
        .slice(0, 3),
    [progress, labels]
  );

  const f = fold(q);
  const camList = useMemo(() => {
    const base = topic === "all" ? labels : lessons.find((l) => l.id === topic)?.words ?? [];
    return (f ? base.filter((w) => fold(w).includes(f)) : base).slice().sort((a, b) => a.localeCompare(b, "vi"));
  }, [labels, lessons, topic, f]);
  const groups = useMemo(() => groupByLetter(camList), [camList]);

  // ---- Fingerspelling Speed & Receptive Trainer State (Lingvano Style) ----
  const [trainerActive, setTrainerActive] = useState(false);
  const [trainerMode, setTrainerMode] = useState<"letter" | "word">("letter");
  const [trainerSpeed, setTrainerSpeed] = useState(1); // tốc độ phát video
  const [trainerTarget, setTrainerTarget] = useState<QEntry | null>(null);
  const [trainerChoices, setTrainerChoices] = useState<string[]>([]);
  const [trainerScore, setTrainerScore] = useState(0);
  const [trainerStreak, setTrainerStreak] = useState(0);
  const [trainerFeedback, setTrainerFeedback] = useState<"ok" | "no" | null>(null);
  // Video chữ cái lấy từ server Bộ GD&ĐT: mạng rớt / server lỗi thì báo rõ thay vì ô đen
  const [failedVid, setFailedVid] = useState<string | null>(null);

  // Word Fingerspelling State
  const [wordTarget, setWordTarget] = useState<string>("");
  const [wordLetterEntries, setWordLetterEntries] = useState<QEntry[]>([]);
  const [wordCharIndex, setWordCharIndex] = useState<number>(0);
  const [wordIsPlaying, setWordIsPlaying] = useState<boolean>(false);
  const roundTimerRef = useRef<ReturnType<typeof setTimeout>>(); // hẹn sang câu sau / xoá báo sai

  const letterMap = useMemo(() => {
    const map = new Map<string, QEntry>();
    for (const e of entries) {
      if (e.k === 2 || e.k === 1) {
        map.set(e.w.toUpperCase(), e);
      }
    }
    return map;
  }, [entries]);

  const RECEPTIVE_WORDS = useMemo(
    () => ["BA", "AN", "NAM", "HOA", "LAN", "VUI", "XE", "MAI", "EM", "ANH", "TAY", "BAN", "CAM", "TAI", "CHO", "HAI", "SAO", "CON", "SAU", "MUA"],
    []
  );

  const [wordRun, setWordRun] = useState(0); // đổi số thì video phát lại từ chữ đầu
  const replayWord = () => {
    setWordCharIndex(0);
    setWordIsPlaying(true);
    setWordRun((n) => n + 1);
  };
  // Chữ này phát xong mới sang chữ kế: mỗi video dài 2,7–4 giây, đổi theo giờ cố định thì chưa kịp thấy bàn tay
  const nextLetter = () => {
    if (wordCharIndex + 1 < wordLetterEntries.length) setWordCharIndex(wordCharIndex + 1);
    else setWordIsPlaying(false);
  };

  useEffect(() => () => clearTimeout(roundTimerRef.current), []);

  const startNextTrainerRound = (entriesPool: QEntry[], mode = trainerMode) => {
    if (!entriesPool.length) return;
    clearTimeout(roundTimerRef.current);
    setTrainerFeedback(null);

    if (mode === "letter") {
      const pool = entriesPool.filter((e) => e.k === 2 || e.k === 1);
      if (!pool.length) return;
      const target = pool[Math.floor(Math.random() * pool.length)];
      const otherPool = pool.filter((e) => e.w !== target.w);
      const distractors: string[] = [];
      while (distractors.length < 3 && otherPool.length > 0) {
        const rand = otherPool[Math.floor(Math.random() * otherPool.length)].w;
        if (!distractors.includes(rand)) distractors.push(rand);
      }
      const shuffled = shuffle([target.w, ...distractors]);
      setTrainerTarget(target);
      setTrainerChoices(shuffled);
    } else {
      // Receptive Word Mode
      const validWords = RECEPTIVE_WORDS.filter((w) =>
        w.split("").every((char) => letterMap.has(char))
      );
      const poolWords = validWords.length >= 4 ? validWords : RECEPTIVE_WORDS;
      const targetWord = poolWords[Math.floor(Math.random() * poolWords.length)];
      const otherWords = poolWords.filter((w) => w !== targetWord);
      const distractors: string[] = [];
      while (distractors.length < 3 && otherWords.length > 0) {
        const rand = otherWords[Math.floor(Math.random() * otherWords.length)];
        if (!distractors.includes(rand)) distractors.push(rand);
      }
      const shuffled = shuffle([targetWord, ...distractors]);

      const seqEntries = targetWord
        .split("")
        .map((char) => letterMap.get(char))
        .filter(Boolean) as QEntry[];

      setWordTarget(targetWord);
      setWordLetterEntries(seqEntries);
      setTrainerChoices(shuffled);
      replayWord();
    }
  };

  const handleTrainerAnswer = (chosen: string) => {
    if (trainerFeedback !== null) return;
    const isCorrect = trainerMode === "letter" ? chosen === trainerTarget?.w : chosen === wordTarget;
    if (isCorrect) {
      setTrainerScore((s) => s + (trainerMode === "word" ? 15 : 10));
      setTrainerStreak((st) => st + 1);
      setTrainerFeedback("ok");
      speakVietnamese(trainerMode === "letter" ? (trainerTarget?.w ?? "") : wordTarget);
      roundTimerRef.current = setTimeout(() => {
        startNextTrainerRound(entries, trainerMode);
      }, 700);
    } else {
      setTrainerStreak(0);
      setTrainerFeedback("no");
      roundTimerRef.current = setTimeout(() => {
        setTrainerFeedback(null);
      }, 900);
    }
  };

  // Kết quả tìm trong từ điển Bộ GD&ĐT: khớp đầu từ trước, rồi khớp giữa
  const qHits = useMemo(() => {
    if (!f) return [];
    const starts: QEntry[] = [], inside: QEntry[] = [];
    for (const e of entries) {
      const k = fold(e.w);
      if (k.startsWith(f)) starts.push(e);
      else if (k.includes(f)) inside.push(e);
    }
    return [...starts, ...inside];
  }, [entries, f]);

  const words = useMemo(() => entries.filter((e) => e.k === 0), [entries]);
  const letters = useMemo(() => {
    const have = new Set(words.map((e) => initial(e.w)));
    return ALPHABET.filter((l) => have.has(l));
  }, [words]);
  const byLetter = useMemo(
    () => (letter === "#" ? entries.filter((e) => e.k !== 0) : words.filter((e) => initial(e.w) === letter)).sort((a, b) => a.w.localeCompare(b.w, "vi")),
    [entries, words, letter]
  );

  const openTopic = (id: string) => {
    setTopic(id);
    pickTab("cam");
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };
  const savedHere = HAS_QIPEDC ? saved : saved.filter((w) => labels.includes(w));
  const savedHref = (w: string) => (labels.includes(w) ? practiceUrl(w) : wordUrl(w));

  return (
    <main className="app app--nav app--plain">
      <h1 className="page-title">Từ điển</h1>

      <label className="search">
        <Search size={20} color="var(--acc)" aria-hidden />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tìm từ bạn muốn học" aria-label="Tìm từ, gõ có dấu hoặc không dấu" />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="Xoá tìm kiếm" style={{ border: "none", background: "none", minWidth: 48, minHeight: 48 }}>
            <X size={20} aria-hidden />
          </button>
        )}
      </label>

      {q ? (
        /* ---------- Kết quả tìm: cả hai nguồn ---------- */
        <section className="col" style={{ gap: 16 }} aria-live="polite">
          {camList.length > 0 && (
            <div className="col" style={{ gap: 8 }}>
              <span className="sub">{HAS_QIPEDC ? "Luyện được với camera" : "Tìm thấy"} · {camList.length}</span>
              <div className="rows">
                {camList.map((w) => (
                  <Link key={w} href={practiceUrl(w)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img className="thumb" src={thumbUrl(w)} alt="" loading="lazy" />
                    <span className="col col--tight grow">
                      <span className="bb">{w}</span>
                      <span className="sm">{topicOf[w]}</span>
                    </span>
                    {isLearned(progress, w) ? <CheckCircle2 size={24} fill="var(--pos)" color="#fff" aria-label="Đã thuộc" /> : <Camera size={20} color="var(--acc)" aria-hidden />}
                  </Link>
                ))}
              </div>
            </div>
          )}
          {(qLoading || qHits.length > 0 || camList.length === 0) && (
            <div className="col" style={{ gap: 8 }}>
              {HAS_QIPEDC && <span className="sub">Từ điển Bộ GD&ĐT · {qLoading ? "…" : qHits.length}</span>}
              {qHits.length > 0 ? (
                <div className="rows">
                  {qHits.slice(0, 60).map((e) => (
                    <QRow key={e.w} e={e} trained={trainedSet.has(fold(e.w))} />
                  ))}
                </div>
              ) : (
                !qLoading && (
                  <div className="card" style={{ gap: 6 }}>
                    <span className="h4">Chưa có “{q}”</span>
                    <span className="bm">Thử gõ ngắn hơn hoặc không dấu, ví dụ “benh vien”.</span>
                  </div>
                )
              )}
              {qHits.length > 60 && <span className="sm">Còn {qHits.length - 60} từ nữa, gõ cụ thể hơn để thu hẹp.</span>}
            </div>
          )}
        </section>
      ) : (
        <>
          {!wordOfDay && <div className="skeleton bleed" style={{ aspectRatio: "2 / 1", borderRadius: 0 }} />}
          {wordOfDay && (
            <Link href={practiceUrl(wordOfDay)} className="wod bleed">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={thumbUrl(wordOfDay)} alt="" />
              <span>
                <b>{wordOfDay}</b>
                Từ của ngày
              </span>
            </Link>
          )}

          <section className="col" style={{ gap: 14 }} aria-label="Chủ đề">
            <h2 className="h4">Chủ đề</h2>
            <div className="faces faces--big">
              {lessons.map((l) => (
                <button key={l.id} type="button" onClick={() => openTopic(l.id)}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={thumbUrl(l.words[0])} alt="" loading="lazy" />
                  <span>{l.title.split(" & ")[0]}</span>
                </button>
              ))}
            </div>
          </section>

          {recent.length > 0 && (
            <section className="col" style={{ gap: 4 }} aria-label="Từ đã học gần đây">
              <div className="row row--between" style={{ alignItems: "baseline" }}>
                <h2 className="h4">Từ đã học gần đây</h2>
                {due.size > 0 && <span className="bb">{due.size} từ cần ôn</span>}
              </div>
              <div className="lines">
                {recent.map(([w, s]) => (
                  <Link key={w} href={practiceUrl(w)}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={thumbUrl(w)} alt="" loading="lazy" />
                    <b>{w}</b>
                    <span className="num">
                      Đúng {s.correct}/{s.attempts}
                    </span>
                    <ChevronRight size={22} aria-hidden />
                  </Link>
                ))}
              </div>
            </section>
          )}

          {savedHere.length > 0 && (
            <section className="col" style={{ gap: 14 }} aria-label="Đã lưu">
              <div className="row row--between" style={{ alignItems: "baseline" }}>
                <h2 className="h4">Đã lưu</h2>
                <span className="bb num">{savedHere.length} từ</span>
              </div>
              <div className="faces">
                {savedHere.map((w) => (
                  <Link key={w} href={savedHref(w)}>
                    {labels.includes(w) ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumbUrl(w)} alt="" loading="lazy" />
                    ) : (
                      <em aria-hidden>{w.charAt(0).toUpperCase()}</em>
                    )}
                    <span>{w}</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Tất cả từ: hai nguồn */}
          <div ref={listRef} className="col" style={{ gap: 12, scrollMarginTop: 16 }}>
            <h2 className="h4">Tất cả từ</h2>
            {HAS_QIPEDC && (
              <Segmented<Tab>
                label="Nguồn từ điển"
                value={tab}
                onChange={pickTab}
                items={[
                  { v: "cam", label: `Chấm điểm · ${labels.length}` },
                  { v: "abc", label: "Chữ cái & Số" },
                  { v: "all", label: `Bộ GD&ĐT · ${entries.length ? entries.length.toLocaleString("vi") : "…"}` },
                ]}
              />
            )}
          </div>

          {tab === "cam" ? (
            <section className="col" style={{ gap: 8 }} aria-label="Danh sách từ chấm bằng camera">
              <div className="chips" role="group" aria-label="Chủ đề">
                <button type="button" className="chip" aria-pressed={topic === "all"} onClick={() => setTopic("all")}>
                  Tất cả
                </button>
                {lessons.map((l) => (
                  <button key={l.id} type="button" className="chip" aria-pressed={topic === l.id} onClick={() => setTopic(l.id)}>
                    {l.title}
                  </button>
                ))}
              </div>
              <span className="sm">{camList.length} từ</span>
              {loading ? (
                <div className="skeleton" style={{ height: 300 }} />
              ) : (
                groups.map(([l, ws]) => (
                  <div key={l}>
                    <div className="letter">{l}</div>
                    <div className="rows">
                      {ws.map((w) => (
                        <Link key={w} href={practiceUrl(w)}>
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img className="thumb" src={thumbUrl(w)} alt="" loading="lazy" />
                          <span className="col col--tight grow">
                            <span className="bb">{w}</span>
                            <span className="sm">{topicOf[w]}</span>
                          </span>
                          {isLearned(progress, w) && <CheckCircle2 size={24} fill="var(--pos)" color="#fff" aria-label="Đã thuộc" />}
                          <ChevronRight size={20} color="var(--txt3)" aria-hidden />
                        </Link>
                      ))}
                    </div>
                  </div>
                ))
              )}
              <p className="sm" style={{ margin: "8px 0 0" }}>
                Video mẫu: ViSignLanguage-Video (PTIT AI Challenge), giấy phép CC-BY-4.0.
              </p>
            </section>
          ) : tab === "abc" ? (
            <section className="col" style={{ gap: 20 }} aria-label="Bảng chữ cái và chữ số ngón tay">
              {/* Fingerspelling Speed Trainer */}
              <div className="col" style={{ gap: 12 }}>
                {!trainerActive ? (
                  <div className="col" style={{ gap: 12 }}>
                    <h3 className="h4">Nhìn tay đoán chữ</h3>

                    {/* Lựa chọn Chế độ & Tốc độ */}
                    <div className="col" style={{ gap: 8 }}>
                      <div className="row" style={{ gap: 8 }}>
                        <button
                          type="button"
                          className="chip"
                          aria-pressed={trainerMode === "letter"}
                          onClick={() => setTrainerMode("letter")}
                          style={{ minHeight: 48 }}
                        >
                          Từng chữ cái
                        </button>
                        <button
                          type="button"
                          className="chip"
                          aria-pressed={trainerMode === "word"}
                          onClick={() => setTrainerMode("word")}
                          style={{ minHeight: 48 }}
                        >
                          Cả từ
                        </button>
                      </div>

                      <div className="row" style={{ gap: 6, alignItems: "center" }}>
                        <span className="sm" style={{ color: "var(--txt2)", marginRight: 4 }}>Tốc độ:</span>
                        {[
                          { label: "Chậm", val: 0.7 },
                          { label: "Vừa", val: 1 },
                          { label: "Nhanh", val: 1.5 },
                        ].map((sp) => (
                          <button
                            key={sp.val}
                            type="button"
                            className="chip"
                            aria-pressed={trainerSpeed === sp.val}
                            onClick={() => setTrainerSpeed(sp.val)}
                            style={{ minHeight: 48, padding: "0 10px", fontSize: 13 }}
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn--accent btn--md"
                      style={{ marginTop: 4, alignSelf: "flex-start", display: "inline-flex", alignItems: "center", gap: 8, minHeight: 48 }}
                      onClick={() => {
                        setTrainerActive(true);
                        setTrainerScore(0);
                        setTrainerStreak(0);
                        startNextTrainerRound(entries, trainerMode);
                      }}
                    >
                      <Play size={18} fill="currentColor" aria-hidden />
                      Bắt đầu
                    </button>
                  </div>
                ) : (
                  <div className="col" style={{ gap: 14 }}>
                    <div className="row row--between" style={{ alignItems: "center" }}>
                      <div className="row" style={{ gap: 8, alignItems: "center" }}>
                        <span className="bb" style={{ color: "var(--acc)" }}>Đúng liền: {trainerStreak}</span>
                        <span className="sm num" style={{ color: "var(--txt2)" }}>Điểm: {trainerScore}</span>
                      </div>
                      <div className="row" style={{ gap: 8, alignItems: "center" }}>
                        {trainerMode === "word" && (
                          <button
                            type="button"
                            className="btn btn--tertiary btn--sm"
                            style={{ minHeight: 48, display: "inline-flex", alignItems: "center", gap: 6 }}
                            onClick={replayWord}
                            aria-label="Phát lại"
                          >
                            <RotateCcw size={16} aria-hidden />
                            Phát lại
                          </button>
                        )}
                        <button
                          type="button"
                          className="btn btn--tertiary btn--sm"
                          style={{ minHeight: 48 }}
                          onClick={() => {
                            clearTimeout(roundTimerRef.current);
                            setTrainerActive(false);
                          }}
                        >
                          Dừng lại
                        </button>
                      </div>
                    </div>

                    {/* Header thông tin vòng chơi */}
                    <div className="row row--between" style={{ alignItems: "center", fontSize: 13, color: "var(--txt2)" }}>
                      <span>Chế độ: <strong>{trainerMode === "letter" ? "Từng chữ cái" : "Cả từ"}</strong></span>
                      {trainerMode === "word" && wordLetterEntries.length > 0 && (
                        <span>
                          {wordIsPlaying
                            ? `Chữ ${wordCharIndex + 1}/${wordLetterEntries.length}`
                            : "Chọn đáp án"}
                        </span>
                      )}
                    </div>

                    {/* Sequence Indicator Dots */}
                    {trainerMode === "word" && wordLetterEntries.length > 0 && (
                      <div className="row" style={{ gap: 8, justifyContent: "center" }}>
                        {wordLetterEntries.map((_, i) => (
                          <span
                            key={i}
                            style={{
                              width: 10,
                              height: 10,
                              borderRadius: "50%",
                              background: i === wordCharIndex ? "var(--acc)" : i < wordCharIndex ? "var(--pos)" : "var(--line)",
                              transition: "all 0.2s ease",
                              transform: i === wordCharIndex ? "scale(1.3)" : "scale(1)",
                            }}
                          />
                        ))}
                      </div>
                    )}

                    {/* Video ký tự hiển thị */}
                    {((trainerMode === "letter" && trainerTarget) ||
                      (trainerMode === "word" && wordLetterEntries.length > 0)) && (
                      <div className="col" style={{ alignItems: "center", gap: 12 }}>
                        <div
                          style={{
                            width: "100%",
                            maxWidth: 320,
                            aspectRatio: "16 / 9",
                            background: "#111",
                            borderRadius: 16,
                            overflow: "hidden",
                            position: "relative",
                          }}
                        >
                          {(() => {
                            const curTarget =
                              trainerMode === "letter"
                                ? trainerTarget
                                : wordLetterEntries[wordCharIndex];
                            if (!curTarget) return null;
                            const sense = curTarget.s[0];
                            const vKey = preferredVariant(sense, profile.region);
                            const vidId = sense.v[vKey as keyof typeof sense.v];
                            // Tải sẵn chữ kế tiếp để không bị khựng
                            const nextSense = trainerMode === "word" ? wordLetterEntries[wordCharIndex + 1]?.s[0] : undefined;
                            const nextVidId = nextSense?.v[preferredVariant(nextSense, profile.region) as keyof typeof nextSense.v];
                            if (vidId && failedVid === vidId)
                              return (
                                <div className="col" role="alert" style={{ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", gap: 8, color: "#fff", textAlign: "center", padding: 12 }}>
                                  <WifiOff size={24} aria-hidden />
                                  <span className="bb">Không tải được video. Cần có mạng để xem từ điển Bộ GD&ĐT.</span>
                                  <button type="button" className="btn btn--tertiary btn--md" onClick={() => setFailedVid(null)} style={{ minHeight: 48 }}>
                                    <RotateCcw size={16} aria-hidden /> Thử lại
                                  </button>
                                </div>
                              );
                            return vidId ? (
                              <>
                              <span className="sm" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", color: "#fff" }}>Đang tải video…</span>
                              <DictVideo
                                onError={() => setFailedVid(vidId)}
                                key={`${vidId}-${wordCharIndex}-${wordRun}`}
                                id={vidId}
                                rate={trainerSpeed}
                                onEnded={trainerMode === "word" ? nextLetter : undefined}
                                loop={trainerMode === "letter"}
                                style={{
                                  position: "relative", // nằm trên chữ "Đang tải"
                                  width: "100%",
                                  height: "100%",
                                  objectFit: "cover",
                                  transform: profile.leftHanded ? "scaleX(-1)" : undefined,
                                }}
                              />
                              {/* Video của Bộ GD&ĐT in sẵn đáp án ở góc trên bên phải: che lại */}
                              <span aria-hidden style={{ position: "absolute", top: 0, [profile.leftHanded ? "left" : "right"]: 0, width: "36%", height: "15%", background: "#196f8e" }} />
                              {nextVidId && <video key={nextVidId} src={videoUrl(nextVidId)} preload="auto" muted hidden aria-hidden />}
                              </>
                            ) : null;
                          })()}
                        </div>

                        {/* 4 Lựa chọn phản xạ */}
                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, width: "100%", maxWidth: 320 }}>
                          {trainerChoices.map((choice) => {
                            const isWin =
                              trainerFeedback === "ok" &&
                              (trainerMode === "letter" ? choice === trainerTarget?.w : choice === wordTarget);
                            return (
                              <button
                                key={choice}
                                type="button"
                                className="btn btn--tertiary"
                                style={{
                                  fontSize: 20,
                                  fontWeight: 700,
                                  minHeight: 52,
                                  minWidth: 48,
                                  background: isWin ? "var(--pos)" : "var(--surface)",
                                  color: isWin ? "#fff" : "var(--txt)",
                                }}
                                onClick={() => handleTrainerAnswer(choice)}
                              >
                                {choice}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="col" style={{ gap: 10 }}>
                <div className="row row--between">
                  <h3 className="h4">Bảng chữ cái & Dấu thanh</h3>
                  <span className="sm num">{alphabetEntries.length} ký tự</span>
                </div>
                {qLoading ? (
                  <div className="skeleton" style={{ height: 160 }} />
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 10 }}>
                    {alphabetEntries.map((e) => (
                      <Link
                        key={e.w}
                        href={wordUrl(e.w)}
                        className="tile"
                        style={{
                          padding: "12px 6px",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "var(--acc-subtle)",
                          borderRadius: 16,
                          minHeight: 68,
                          textDecoration: "none",
                        }}
                        aria-label={`Ký tự ${e.w}`}
                      >
                        <span className={e.w.length > 2 ? "bb" : "h3"} style={{ color: "var(--acc)", lineHeight: 1.2, textAlign: "center" }}>{e.w}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <div className="col" style={{ gap: 10 }}>
                <div className="row row--between">
                  <h3 className="h4">Chữ số ngón tay</h3>
                  <span className="sm num">{numberEntries.length} số</span>
                </div>
                {qLoading ? (
                  <div className="skeleton" style={{ height: 120 }} />
                ) : (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 10 }}>
                    {numberEntries.map((e) => (
                      <Link
                        key={e.w}
                        href={wordUrl(e.w)}
                        className="tile"
                        style={{
                          padding: "12px 6px",
                          alignItems: "center",
                          justifyContent: "center",
                          background: "var(--acc-subtle)",
                          borderRadius: 16,
                          minHeight: 68,
                          textDecoration: "none",
                        }}
                        aria-label={`Số ${e.w}`}
                      >
                        <span className={e.w.length > 2 ? "bb" : "h3"} style={{ color: "var(--acc)", lineHeight: 1.2, textAlign: "center" }}>{e.w}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </div>

              <p className="sm" style={{ margin: 0 }}>
                Nguồn video: {QIPEDC_SOURCE}.
              </p>
            </section>
          ) : (
            <section className="col" style={{ gap: 12 }} aria-label="Từ điển Bộ GD&ĐT">
              {!online && (
                <div className="tile t-yel" role="status" style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <WifiOff size={22} color="var(--yel-txt)" aria-hidden style={{ flex: "none" }} />
                  <span className="bm" style={{ color: "var(--txt)" }}>
                    Đang không có mạng. Video của từ điển này cần mạng. 100 từ ở tab “Chấm điểm” vẫn học được.
                  </span>
                </div>
              )}
              <div className="letters" role="group" aria-label="Chọn chữ cái">
                {letters.map((l) => (
                  <button key={l} type="button" aria-pressed={l === letter} onClick={() => setLetter(l)}>
                    {l}
                  </button>
                ))}
                <button type="button" aria-pressed={letter === "#"} onClick={() => setLetter("#")} style={{ width: "auto", padding: "0 12px" }}>
                  Số, chữ
                </button>
              </div>
              {qLoading ? (
                <div className="skeleton" style={{ height: 300 }} />
              ) : (
                <>
                  <div className="row row--between">
                    <span className="h3" style={{ color: "var(--acc)" }}>
                      {letter === "#" ? "Số & chữ cái" : letter}
                    </span>
                    <span className="sm num">{byLetter.length} từ</span>
                  </div>
                  <div className="rows">
                    {byLetter.map((e) => (
                      <QRow key={e.w} e={e} trained={trainedSet.has(fold(e.w))} />
                    ))}
                  </div>
                </>
              )}
              <p className="sm" style={{ margin: 0 }}>
                Nguồn: {QIPEDC_SOURCE}. Video phát qua mạng.
              </p>
            </section>
          )}
        </>
      )}
      <BottomNav />
    </main>
  );
}
