"use client";

import { useEffect, useState } from "react";

/** Giờ hiện tại, hoặc null ở lần dựng đầu. Trang được dựng sẵn lúc build, nên lời chào / ngày tháng tính ngay khi
 *  render sẽ khác với bản dựng sẵn và React phải bỏ đi dựng lại cả trang (lỗi #425). Phải đợi mount rồi mới tính. */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  return now;
}

/** Lời chào theo giờ; chưa biết giờ thì lời chào chung */
export function greeting(now: Date | null): string {
  if (!now) return "Xin chào";
  const h = now.getHours();
  return h < 11 ? "Chào buổi sáng" : h < 14 ? "Chào buổi trưa" : h < 18 ? "Chào buổi chiều" : "Chào buổi tối";
}
