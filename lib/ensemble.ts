/** Trung bình điểm từng lớp của nhiều model (cùng thứ tự nhãn). Một model thì giữ nguyên. */
export function averageProbs(list: ArrayLike<number>[]): number[] {
  const out = Array.from(list[0]);
  for (let m = 1; m < list.length; m++) for (let i = 0; i < out.length; i++) out[i] += list[m][i];
  if (list.length > 1) for (let i = 0; i < out.length; i++) out[i] /= list.length;
  return out;
}
