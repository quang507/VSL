"use client";

import { useEffect } from "react";

/** Đo mức phóng chữ của Android (WebView phóng cả cỡ chữ px, CSS không tự biết được) rồi ghi vào biến --tz.
 *  Chỗ nào không thể xuống dòng, như thanh điều hướng, dùng biến này để chữ không đè lên nhau. */
export default function TextZoom() {
  useEffect(() => {
    const s = document.createElement("span");
    s.textContent = "x";
    s.style.cssText = "position:absolute;visibility:hidden;font-size:100px;line-height:1;display:block";
    document.body.appendChild(s);
    document.documentElement.style.setProperty("--tz", String(Math.max(1, s.offsetHeight / 100)));
    s.remove();
  }, []);
  return null;
}
