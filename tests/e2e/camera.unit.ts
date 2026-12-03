import { test, expect } from "@playwright/test";
import { CAMERA_CONSTRAINTS } from "../../lib/camera";

/**
 * Ràng buộc camera chỉ được là MONG MUỐN (ideal), không được BẮT BUỘC (min / max / exact).
 * Ràng buộc bắt buộc mà camera không đáp ứng được thì getUserMedia từ chối hẳn (OverconstrainedError)
 * và app báo "Chưa mở được camera": đo 02/12/2026 với min 640×480, camera 448×448 không mở được
 * (webcam cũ, camera ảo, và camera giả của scripts/eval-auto-capture.mjs).
 */
test("ràng buộc camera không có điều kiện bắt buộc về kích thước", () => {
  const video = CAMERA_CONSTRAINTS.video;
  expect(typeof video).toBe("object");
  const v = video as MediaTrackConstraints;
  for (const key of ["width", "height", "aspectRatio", "frameRate"] as const) {
    const c = v[key];
    if (c === undefined || typeof c === "number") continue; // số trần = ideal
    expect(Object.keys(c).filter((k) => k !== "ideal"), `${key} có ràng buộc bắt buộc`).toEqual([]);
  }
});
