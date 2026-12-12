"use client";

import { useEffect, useState } from "react";
import { canSpeak } from "./feedback";

/** true khi máy đọc to được. Bản cài Android không có → ẩn nút loa, khỏi có nút bấm mà không xảy ra gì. */
export function useCanSpeak() {
  const [ok, setOk] = useState(false);
  useEffect(() => setOk(canSpeak()), []);
  return ok;
}
