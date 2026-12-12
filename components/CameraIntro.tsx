"use client";

import { useState } from "react";
import { Camera, ScanFace, ShieldCheck, Sun } from "lucide-react";
import { Btn, IconCircle } from "@/components/ui";
import { loadProfile, saveProfile } from "@/lib/profile";

/** [đã xem màn giới thiệu camera chưa, đánh dấu đã xem] — lưu trong hồ sơ, chỉ hiện một lần cho cả app */
export function useCameraIntro(): [boolean, () => void] {
  const [seen, setSeen] = useState(() => (typeof window !== "undefined" ? !!loadProfile().cameraIntroSeen : true));
  return [
    seen,
    () => {
      saveProfile({ cameraIntroSeen: true });
      setSeen(true);
    },
  ];
}

/** Lần đầu mở camera: vì sao cần, đứng thế nào. Ngồi sát máy thì app chỉ nhận đúng ~54% (thấy cả người: 89%),
 *  nên căn khung hình trước khi ký lần đầu (docs/NGHIEN_CUU_UX.md F2, F5). Bấm nút thì máy mới hỏi quyền camera. */
export default function CameraIntro({ onStart }: { onStart: () => void }) {
  const tips: [typeof ScanFace, string][] = [
    [ScanFace, "Thấy từ đầu tới bụng"],
    [Sun, "Đủ sáng trên mặt và tay"],
    [ShieldCheck, "Video không rời khỏi máy"],
  ];
  return (
    <section className="card" style={{ gap: 16 }} aria-labelledby="cam-intro">
      <h2 id="cam-intro" className="h3" style={{ margin: 0 }}>
        Trước khi mở camera
      </h2>
      <ul className="col" style={{ listStyle: "none", margin: 0, padding: 0, gap: 14 }}>
        {tips.map(([Icon, title]) => (
          <li key={title} className="row" style={{ gap: 12, alignItems: "center" }}>
            <IconCircle icon={Icon} size={40} bg="var(--acc-subtle)" fg="var(--acc)" />
            <span className="bb">{title}</span>
          </li>
        ))}
      </ul>
      <Btn icon={Camera} onClick={onStart}>
        Mở camera
      </Btn>
    </section>
  );
}

