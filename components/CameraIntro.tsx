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
  const tips: [typeof ScanFace, string, string][] = [
    [ScanFace, "Thấy từ đầu tới bụng", "Đặt máy xa khoảng một sải tay, để cả hai bàn tay lọt vào khung."],
    [Sun, "Đủ sáng trên mặt và tay", "Đừng ngồi quay lưng ra cửa sổ."],
    [ShieldCheck, "Video không rời khỏi máy", "App chỉ đọc vị trí bàn tay để chấm, không gửi hình đi đâu."],
  ];
  return (
    <section className="card" style={{ gap: 16 }} aria-labelledby="cam-intro">
      <h2 id="cam-intro" className="h3" style={{ margin: 0 }}>
        Trước khi mở camera
      </h2>
      <ul className="col" style={{ listStyle: "none", margin: 0, padding: 0, gap: 14 }}>
        {tips.map(([Icon, title, desc]) => (
          <li key={title} className="row" style={{ gap: 12, alignItems: "flex-start" }}>
            <IconCircle icon={Icon} size={40} bg="var(--acc-subtle)" fg="var(--acc)" />
            <span className="col col--tight">
              <span className="bb">{title}</span>
              <span className="sm">{desc}</span>
            </span>
          </li>
        ))}
      </ul>
      <Btn icon={Camera} onClick={onStart}>
        Mở camera
      </Btn>
      <span className="sm center">Máy sẽ hỏi quyền dùng camera. Chưa muốn cho phép thì vẫn xem được video mẫu.</span>
    </section>
  );
}

