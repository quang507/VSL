"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef, type VideoHTMLAttributes } from "react";
import { videoUrl } from "@/lib/qipedc";

/** Video từ điển Bộ GD&ĐT, tự phát, tự gỡ khi đứng hình. `rate` là tốc độ phát.
 *  Đo 12/12/2026 trên Chromium: có lúc video đã tải xong mà vẫn đứng giữa chừng mãi (readyState 2, mạng nghỉ),
 *  nên không bao giờ báo phát xong. Tua tại chỗ thì chạy tiếp ngay. */
const DictVideo = forwardRef<HTMLVideoElement, { id: string; rate?: number } & VideoHTMLAttributes<HTMLVideoElement>>(function DictVideo(
  { id, rate = 1, ...rest },
  outer
) {
  const ref = useRef<HTMLVideoElement>(null);
  useImperativeHandle(outer, () => ref.current!, []);

  useEffect(() => {
    if (ref.current) ref.current.defaultPlaybackRate = ref.current.playbackRate = rate;
  }, [rate]);

  useEffect(() => {
    let last = -1;
    let still = 0;
    const t = setInterval(() => {
      const v = ref.current;
      if (!v) return;
      still = v.currentTime === last ? still + 1 : 0;
      last = v.currentTime;
      // Chỉ gỡ khi đã tải xong (mạng nghỉ); đang tải chậm thì cứ để tải
      const stuck = !v.paused && !v.ended && v.readyState >= 1 && v.networkState === v.NETWORK_IDLE;
      if (stuck && still >= 2) {
        still = 0;
        v.currentTime = last;
      }
    }, 500);
    return () => clearInterval(t);
  }, []);

  return <video ref={ref} src={videoUrl(id)} autoPlay muted playsInline {...rest} />;
});

export default DictVideo;
