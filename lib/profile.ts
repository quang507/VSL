// Hồ sơ người dùng lưu trên máy (không cần server).
// Tách khỏi progress.ts để không đụng tới dữ liệu tiến độ cũ.
import { useEffect, useState } from "react";

const KEY = "vsl-profile-v1";

export type Region = "hcm" | "hn" | "hp" | "all";

export interface Profile {
  name: string;
  region: Region;
  onboarded: boolean;
  vibrate: boolean; // rung khi đúng/sai
  flash: boolean; // nháy viền màn hình khi đúng/sai
  slowVideo: boolean; // phát video mẫu chậm mặc định
  autoSign: boolean; // tự chấm khi ký, không cần bấm nút (mặc định bật)
  leftHanded: boolean; // thuận tay trái: tự động lật gương toàn bộ video mẫu
  /** false = chưa hỏi mục tiêu mỗi ngày (luồng chào mừng mới hỏi sau 3 từ đầu tiên). undefined = người dùng luồng cũ, đã chọn rồi */
  goalAsked?: boolean;
  /** Đã xem màn căn khung hình trước lần dùng camera đầu tiên */
  cameraIntroSeen?: boolean;
}

export const REGIONS: { id: Region; name: string }[] = [
  { id: "hcm", name: "TP. Hồ Chí Minh" },
  { id: "hn", name: "Hà Nội" },
  { id: "hp", name: "Hải Phòng" },
  { id: "all", name: "Chưa rõ / Toàn quốc" },
];

export function emptyProfile(): Profile {
  return {
    name: "",
    region: "all",
    onboarded: false,
    vibrate: true,
    flash: true,
    slowVideo: false,
    autoSign: true,
    leftHanded: false,
  };
}

/** Bỏ các trường sai kiểu trong dữ liệu đã lưu (xem cleanProgress) */
export function cleanProfile(raw: unknown): Profile {
  const base = emptyProfile();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const out: Record<string, unknown> = { ...base, ...raw };
  for (const [k, v] of Object.entries(base)) if (typeof out[k] !== typeof v) out[k] = v;
  if (!REGIONS.some((r) => r.id === out.region)) out.region = base.region;
  return out as unknown as Profile;
}

export function loadProfile(): Profile {
  if (typeof window === "undefined") return emptyProfile();
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? cleanProfile(JSON.parse(raw)) : emptyProfile();
  } catch {
    return emptyProfile();
  }
}

export function saveProfile(patch: Partial<Profile>): Profile {
  const p = { ...loadProfile(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* localStorage bị chặn */
  }
  return p;
}

export function resetProfile() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* bỏ qua */
  }
}

// Đọc sau khi mount để tránh lệch hydration. `ready` = đã đọc xong.
export function useProfile() {
  const [profile, setProfile] = useState<Profile>(emptyProfile);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    setProfile(loadProfile());
    setReady(true);
  }, []);
  const update = (patch: Partial<Profile>) => setProfile(saveProfile(patch));
  return { profile, update, ready };
}
