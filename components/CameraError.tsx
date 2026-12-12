"use client";

import { useEffect, useState } from "react";
import { CameraOff, RotateCcw, Settings } from "lucide-react";
import type { CameraProblem } from "@/lib/camera";
import { isAndroidApp, openAppSettings } from "@/lib/share";

const TEXT: Record<CameraProblem, string> = {
  denied: "Chưa mở được camera. Cho phép camera trong cài đặt rồi bấm Thử lại.",
  missing: "Chưa mở được camera. Máy này không có camera.",
  busy: "Chưa mở được camera. Đóng app khác đang dùng camera rồi bấm Thử lại.",
  load: "Chưa tải được bộ nhận diện tay. Kiểm tra mạng rồi bấm Thử lại.",
  other: "Chưa mở được camera. Bấm Thử lại, hoặc khởi động lại máy.",
};

/**
 * Báo lỗi camera kèm cách khắc phục và nút thử lại (Nielsen #9: giúp người dùng tự gỡ lỗi).
 * Trình duyệt chỉ hỏi quyền lại sau khi tải lại trang.
 */
export default function CameraError({ problem = "other", note }: { problem?: CameraProblem; note?: string }) {
  const [canOpenSettings, setCanOpenSettings] = useState(false);
  useEffect(() => setCanOpenSettings(problem === "denied" && isAndroidApp()), [problem]);
  return (
    <div className="tile t-red" role="alert" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 12, alignItems: "flex-start" }}>
        <CameraOff size={22} color="var(--neg)" aria-hidden style={{ flex: "none", marginTop: 2 }} />
        <span className="bm" style={{ color: "var(--txt)" }}>
          {TEXT[problem]}
          {note ? ` ${note}` : ""}
        </span>
      </div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        {canOpenSettings && (
          <button type="button" className="btn btn--accent btn--md" onClick={() => void openAppSettings()}>
            <Settings size={20} aria-hidden /> Mở cài đặt
          </button>
        )}
        <button type="button" className="btn btn--tertiary btn--md" onClick={() => window.location.reload()}>
          <RotateCcw size={20} aria-hidden /> Thử lại
        </button>
      </div>
    </div>
  );
}
