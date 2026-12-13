// Bản nộp CH Play / App Store: không có từ điển Bộ GD&ĐT (3.315 từ), vì chưa có văn bản cho phép dùng lại video.
// Có giấy rồi thì bỏ script này và dùng lại `npm run build`.
// Bản web không đổi. Chạy: npm run build:store
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

execSync("npm run build", { stdio: "inherit", env: { ...process.env, NEXT_PUBLIC_QIPEDC: "0" } });
rmSync("out/data", { recursive: true, force: true }); // phần nghĩa của từ cũng là nội dung của Bộ
console.log("Xong bản nộp cửa hàng: out/ (không có từ điển Bộ GD&ĐT)");
