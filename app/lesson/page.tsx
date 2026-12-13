"use client";

import { Suspense, useMemo } from "react";
import { useSearchParams } from "next/navigation";
import Faces from "@/components/Faces";
import { Btn, TopBar } from "@/components/ui";
import { buildLessons } from "@/lib/lessons";
import { useLabels } from "@/lib/useLabels";
import { useProgress } from "@/lib/useProgress";
import { learnUrl } from "@/lib/nav";
import { countLearned } from "@/lib/progress";

function LessonInner() {
  const id = useSearchParams().get("id") ?? "";
  const { labels, loading } = useLabels();
  const [progress] = useProgress();
  const lessons = useMemo(() => buildLessons(labels), [labels]);
  const lesson = lessons.find((l) => l.id === id);

  if (loading)
    return (
      <main className="app">
        <TopBar title="Bài học" back="/" />
        <div className="skeleton" style={{ height: 180, borderRadius: 28 }} />
      </main>
    );

  if (!lesson)
    return (
      <main className="app">
        <TopBar title="Bài học" back="/" />
        <div className="card">Không tìm thấy bài học này.</div>
      </main>
    );

  const done = countLearned(progress, lesson.words);

  return (
    <main className="app app--plain">
      <TopBar back="/" />
      <div className="row row--between" style={{ alignItems: "baseline" }}>
        <h1 className="page-title">{lesson.title}</h1>
        <span className="h4 num">
          {done}/{lesson.words.length}
        </span>
      </div>
      <Btn href={learnUrl(lesson.id)}>{done === 0 ? "Bắt đầu bài học" : done === lesson.words.length ? "Ôn lại" : "Học tiếp"}</Btn>
      <Faces big words={lesson.words} lessonId={lesson.id} progress={progress} />
    </main>
  );
}

export default function LessonPage() {
  return (
    <Suspense fallback={<main className="app">Đang tải…</main>}>
      <LessonInner />
    </Suspense>
  );
}
