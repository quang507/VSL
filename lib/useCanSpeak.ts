"use client";

import { useEffect, useState } from "react";
import { canSpeak } from "./feedback";

/** true khi máy có giọng tiếng Việt. Không có (nhiều máy Windows, bản cài Android) → ẩn nút loa. */
export function useCanSpeak() {
  const [ok, setOk] = useState(false);
  useEffect(() => {
    if (!("speechSynthesis" in window)) return;
    const synth = window.speechSynthesis;
    const check = () => setOk(canSpeak());
    check();
    synth.addEventListener?.("voiceschanged", check);
    const t = setTimeout(check, 1000); // Safari cũ không báo khi danh sách giọng tới muộn
    return () => {
      synth.removeEventListener?.("voiceschanged", check);
      clearTimeout(t);
    };
  }, []);
  return ok;
}
