import Link from "next/link";
import { Check } from "lucide-react";
import { practiceUrl } from "@/lib/nav";
import { isLearned, type Progress } from "@/lib/progress";
import { thumbUrl } from "@/lib/theme";

/** Cả chặng là ảnh từng người làm mẫu: chưa học thì xám, học xong có màu. Không khoá từ nào. */
export default function Faces({ words, lessonId, progress, big }: { words: string[]; lessonId: string; progress: Progress; big?: boolean }) {
  const cur = words.findIndex((w) => !isLearned(progress, w));
  return (
    <div className={`faces ${big ? "faces--big" : ""}`}>
      {words.map((w, i) => {
        const ok = isLearned(progress, w);
        return (
          <Link key={w} href={practiceUrl(w, lessonId)} className={ok ? "" : i === cur ? "is-cur" : "is-new"} aria-label={`Bài học ${w}, ${ok ? "đã hoàn thành" : "bắt đầu học"}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={thumbUrl(w)} alt="" loading="lazy" />
            {ok && (
              <i aria-hidden>
                <Check size={14} strokeWidth={4} />
              </i>
            )}
            <span>{w}</span>
          </Link>
        );
      })}
    </div>
  );
}
