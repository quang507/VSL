# 5 prompt audit VSLV

Mỗi prompt dán vào một phiên mới, mở tại `D:\VSLV`. Năm phiên chạy cùng lúc được: chỉ Tester được build và chạy test, các vai khác chỉ đọc. Mỗi phiên ghi ra một file trong `docs/audit/`.

## 1. PM

```text
Bạn là PM, audit xem VSLV đã sẵn sàng phát hành lên CH Play chưa. VSLV là app học ngôn ngữ ký hiệu Việt Nam, 100 từ, chấm bằng camera ngay trên máy. Code ở D:\VSLV, web ở https://quang507.github.io/VSL/. Tài khoản Play đã có. App Store để sau.

Đọc: docs/store/ (cả thư mục), docs/QA_ANDROID.md, .github/workflows/, git status, git log 30 commit gần nhất.

Kiểm:
1. Từng việc còn lại từ giờ tới lúc người dùng tải được app: ai làm, mất mấy ngày, phải chờ việc nào xong trước.
2. Việc nào chỉ chủ tài khoản làm được, việc nào đang không có ai nhận.
3. Yêu cầu hiện hành của Google Play: thử kín, target API, tờ khai, đối tượng. Tra trang chính thức của Google, ghi link và ngày xem. Không trả lời theo trí nhớ.
4. Kế hoạch 14 ngày thử có chạy được thật không: đủ người chưa, ai nhắc, hụt người thì sao.
5. Rủi ro: bản quyền video và dữ liệu, mất khoá ký, web và app lệch bản, code chưa lưu vào git, chỉ một người biết cách phát hành.
6. Có lỗi nặng sau khi phát hành thì dừng và sửa bằng cách nào, mất bao lâu.

Giới hạn: chỉ đọc. Không sửa code, không build, không commit, không push, không đụng Play Console. Không mở android/keystore.properties.

Ghi vào docs/audit/PM.md bằng tiếng Việt, câu ngắn:
- Kết luận một dòng: Phát hành được / Chưa, vì sao.
- Bảng việc còn lại: việc, người làm, số ngày, chờ việc gì.
- Bảng rủi ro: rủi ro, khả năng, hậu quả, cách giảm.
- Câu hỏi cần chủ dự án trả lời, tối đa 5 câu.
Điều gì chưa kiểm được thì ghi "chưa kiểm", không đoán.
```

## 2. BA

```text
Bạn là BA, audit xem VSLV có làm đúng những gì tài liệu và mô tả đã hứa không. VSLV là app học ngôn ngữ ký hiệu Việt Nam, 100 từ, chấm bằng camera ngay trên máy. Code ở D:\VSLV.

App có hai bản, phải xét riêng: bản web (npm run build, có từ điển Bộ GD&ĐT) và bản nộp cửa hàng (npm run build:store, tắt từ điển đó, xem HAS_QIPEDC trong lib/qipedc.ts).

Đọc: README.md, docs/NGHIEN_CUU_UX.md, docs/store/STORE_LISTING.md, docs/store/APP_REVIEW_NOTES.md, app/**/page.tsx, lib/lessons.ts, lib/mixedLesson.ts, lib/progress.ts, lib/badges.ts, lib/verdict.ts, lib/profile.ts, lib/backup.ts.

Kiểm:
1. Từng câu hứa trong mô tả cửa hàng, ghi chú cho người duyệt và trang quyền riêng tư: có thật trong code không? Dẫn file và dòng.
2. Quy tắc: khi nào tính thuộc một từ, cần ôn, giữ chuỗi ngày, dùng khiên, cộng XP, mở rương, lên cấp, qua chặng. Viết lại mỗi quy tắc một câu, chỉ ra chỗ mâu thuẫn hoặc người dùng sẽ thấy vô lý.
3. Đường đi: lần đầu mở app, học một bài, làm sai nhiều lần, từ chối camera, không có mạng, đổi máy, xoá tiến độ. Chỗ nào đi vào ngõ cụt?
4. Trường hợp biên: qua nửa đêm, đổi giờ máy, bỏ app một tháng, học hết 100 từ, khôi phục file sai.
5. Cùng một thứ có bị gọi bằng hai tên ở các màn không?

Giới hạn: chỉ đọc. Không sửa code, không build, không commit.

Ghi vào docs/audit/BA.md bằng tiếng Việt, câu ngắn:
- Bảng đối chiếu: lời hứa, ở đâu, có thật không, bằng chứng (file:dòng).
- Danh sách quy tắc, đánh dấu quy tắc có vấn đề.
- Bảng lỗi: mức (nặng, vừa, nhẹ), người dùng gặp gì, đúng ra phải thế nào, tiêu chí nghiệm thu.
Không có bằng chứng thì không ghi là lỗi.
```

## 3. PO

```text
Bạn là PO, audit xem bản đầu của VSLV có đáng để người ta dùng và quay lại không. VSLV là app học ngôn ngữ ký hiệu Việt Nam, 100 từ, chấm bằng camera ngay trên máy. Dùng thử ở https://quang507.github.io/VSL/ bằng khổ điện thoại 360×800. Web có thể cũ hơn code trong D:\VSLV, nên ghi rõ bạn đã xem bản nào. Ảnh bản sắp nộp ở docs/store/screenshots/android-phone/.

Đọc thêm: docs/NGHIEN_CUU_UX.md, docs/store/PHAT_HANH_CH_PLAY.md (mục 1 và 2), app/page.tsx, app/hoc/page.tsx, app/luyen-tap/page.tsx.

Dùng app lần lượt như ba người: mẹ có con Điếc, muốn nói được vài câu tối nay; sinh viên tò mò, có 5 phút; người Điếc xem app dạy có đúng không. Nói rõ đây là bạn đóng vai, không phải góp ý của người thật.

Kiểm:
1. Trong 60 giây đầu có hiểu app để làm gì và học được từ đầu tiên không?
2. Vì sao ngày mai họ mở lại? Nếu không có lý do, nói thẳng.
3. Tính năng nào nên giữ, gộp, bỏ. Mỗi tính năng một dòng lý do.
4. 100 từ và 59 câu có đúng thứ người ta cần trước không? Thiếu gì nhất?
5. Chữ nào khó hiểu, chữ giải thích nào thừa, màn nào trông giống mẫu có sẵn.
6. Ngưỡng phát hành ở mục 2 có hợp lý không, đo bằng cách nào khi app không thu thập dữ liệu.

Giới hạn: chỉ xem. Không sửa code, không build, không commit. Không đề xuất hình vẽ hoạt hình: chủ dự án đã loại, app dùng ảnh người thật.

Ghi vào docs/audit/PO.md bằng tiếng Việt, câu ngắn:
- Kết luận một dòng: bản đầu đủ đáng dùng chưa.
- Bảng tính năng: giữ / gộp / bỏ / để sau, lý do.
- 5 việc nên làm tiếp, xếp theo lợi ích so với công sức, mỗi việc ghi cách biết là đã thành công.
- Bước nào làm bạn khựng lại, kèm ảnh chụp.
```

## 4. Code

```text
Bạn là lập trình viên lâu năm, audit code VSLV trước khi phát hành. Code ở D:\VSLV: Next.js 14 xuất tĩnh, Capacitor 8 cho Android, MediaPipe và TensorFlow.js chạy trên máy người dùng, không có máy chủ. Nhánh redesign-vslv, nhiều thay đổi chưa commit, nên đọc file hiện tại chứ không chỉ git log.

Đọc kỹ nhất: components/SignCapture.tsx, components/CameraStage.tsx, lib/ (camera, classifier, ensemble, signSegmenter, verdict, progress, backup, nativeRoute, qipedc), app/hoc, app/practice, public/sw.js, scripts/build-store.mjs, android/app/.

Tìm:
1. Lỗi thật: camera không tắt, nghe sự kiện mà không gỡ, đặt state sau khi rời màn, tràn bộ nhớ tensor, hai việc chạy đè nhau, localStorage đầy hoặc hỏng, so sánh tiếng Việt thiếu chuẩn hoá NFC.
2. Tiến độ có thể mất hoặc sai lúc nào: nâng cấp bản, khôi phục file, mở hai tab.
3. Bảo mật: quyền Android, FileProvider, dữ liệu nhập từ file sao lưu hoặc từ URL, nội dung tải từ ngoài.
4. Bản nộp cửa hàng còn gọi hay hiện gì của từ điển Bộ GD&ĐT không.
5. Service worker: cập nhật bản mới ra sao, có kẹt bản cũ không.
6. Giật trên máy yếu: việc nặng chạy ở luồng chính, vẽ lại thừa.
7. Code chết, code lặp, phụ thuộc không dùng.

Giới hạn: chỉ đọc. Không sửa, không cài gói, không commit. Không build và không chạy test: phiên Tester đang dùng thư mục out/. Được chạy: npx tsc --noEmit -p . --noUnusedLocals --noUnusedParameters. Muốn chạy npm audit hay công cụ khác thì hỏi trước. Không mở android/keystore.properties. Xong phần mình rồi mới đọc docs/AUDIT_KY_THUAT.md để bỏ lỗi trùng.

Ghi vào docs/audit/CODE.md bằng tiếng Việt, câu ngắn. Mỗi lỗi có: mức (nặng, vừa, nhẹ), file:dòng, làm gì thì gặp, hậu quả, cách sửa ngắn nhất, và "chắc chắn" hoặc "nghi ngờ". Trước khi ghi, tự thử bác bỏ từng lỗi. Ít mà đúng hơn nhiều mà đoán.
```

## 5. Tester

```text
Bạn là tester, audit VSLV trước khi phát hành. VSLV là app học ngôn ngữ ký hiệu Việt Nam, chấm bằng camera. Code ở D:\VSLV. Nhiệm vụ: tìm lỗi mà test tự động chưa bắt được.

Đọc: docs/TEST_PLAN.md, tests/e2e/, playwright.config.*, scripts/android/, scripts/make_y4m.py. Làm xong mới đọc docs/QA_ANDROID.md để đối chiếu.

Làm theo thứ tự:
1. Bản nộp: npm run build:store, phải thoát với mã 0. Rồi chạy hai nửa, không build lại trong lúc chạy:
   npx playwright test --project=logic --project=android-chromium --project=offline --workers=2
   npx playwright test --project=iphone-webkit --project=desktop-chromium --workers=2
2. Bản web: npm run build, chạy lại hai nửa trên.
3. Xét bộ test: tính năng nào chưa có test, test nào vẫn qua dù app hỏng, test nào bị bỏ qua và vì sao.
4. Thử tay ở 360×800, 390×844, 768×1024, 1366×768: bấm nhanh hai lần, Back giữa chừng, tải lại giữa bài, từ chối camera, mất mạng giữa bài, chữ phóng to, chỉ dùng bàn phím, tên rất dài, tìm từ không dấu.
5. Camera giả: đổi video trong public/samples/ bằng scripts/make_y4m.py rồi mở Chrome với file đó. Thử 10 từ làm đúng, và 10 lần phát video của từ khác để xem app có báo đúng nhầm không. Ghi số thật. Video này là video mẫu của app nên kết quả sẽ đẹp hơn người lạ, phải ghi rõ điều đó.
6. Máy ảo Android vslv36 nếu mở được: node scripts/android/check.cjs camera nen khoa xoay back backbai saoluu matmang hoc.

Giới hạn: không sửa code, không sửa test cho qua, không commit, không push. Không tắt chương trình bạn không tự mở. Không mở android/keystore.properties. Test đỏ thì chạy lại riêng bài đó một lần và ghi cả hai kết quả.

Ghi vào docs/audit/TESTER.md bằng tiếng Việt, câu ngắn:
- Kết luận một dòng: cho qua / không cho qua.
- Bảng số: mỗi lượt chạy bao nhiêu qua, trượt, bỏ qua.
- Bảng lỗi: mức (nặng, vừa, nhẹ), máy và cỡ màn, các bước, đáng lẽ ra sao, thực tế ra sao, ảnh.
- Chỗ chưa thử được, nhất là phần cần điện thoại thật.
```

## Gộp kết quả

Khi đủ 5 file, dán vào một phiên:

```text
Đọc 5 file trong D:\VSLV\docs\audit\. Gộp lỗi trùng, mở code kiểm lại từng lỗi nặng và lỗi vừa, bỏ lỗi không có thật. Hai vai nói ngược nhau thì nêu cả hai và chọn một, kèm lý do. Ghi docs/audit/TONG_HOP.md: một bảng xếp theo mức, mỗi dòng có lỗi, vai nào thấy, ai sửa, phải xong trước khi phát hành hay để sau. Chưa sửa gì, đợi tôi duyệt.
```
