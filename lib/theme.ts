// Đường dẫn video và ảnh của người làm mẫu
import { asset } from "./base";

export function sampleUrl(word: string) {
  return asset(`/samples/${encodeURIComponent(word)}.mp4`);
}

/** Ảnh tĩnh 400×400 lấy từ video mẫu, đúng lúc tay đang làm ký hiệu */
export function thumbUrl(word: string) {
  return asset(`/samples/thumbs/${encodeURIComponent(word)}.jpg`);
}
