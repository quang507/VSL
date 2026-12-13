# Phát hành VSLV lên CH Play

13/12/2026 · bản 1.0 (versionCode 2) · package `vn.vslv.app`

## 1. Bản đầu có gì

| Có | Để sau, và vì sao |
|---|---|
| 100 từ có video người thật, chấm bằng camera | Từ điển 3.315 từ của Bộ GD&ĐT: chưa có văn bản cho phép |
| Bài học trộn, ôn tập, thẻ ghi nhớ, đố vui, tình huống, chơi 2 người | Chữ cái và số: dùng chung video của Bộ |
| 59 câu giao tiếp, Dịch ký hiệu (ghi rõ "Thử nghiệm") | Chọn vùng ký hiệu: chỉ có tác dụng với video của Bộ |
| Chạy không cần mạng, không tài khoản, không quảng cáo | Trẻ dưới 13: phải theo chính sách Gia đình |

Bản web vẫn có đủ từ điển. Bản nộp tạo bằng `npm run build:store`.

## 2. Điều kiện để phát hành

| Điều kiện | Ngưỡng |
|---|---|
| Test tự động, cả bản web và bản nộp | 0 lỗi |
| Sập app trong 14 ngày thử | 0 lần chưa rõ nguyên nhân |
| Mở được camera trên máy người thử | Tất cả, hoặc biết rõ lý do máy nào không được |
| Người thử tự học xong một bài, không ai giúp | Từ 8/10 người |
| Làm đúng theo mẫu, trong 3 lần thử được báo đúng ít nhất 1 lần | Từ 7/10 từ |
| Báo "Đúng" khi cố tình làm sai | Không quá 1/10 lần |

Không đạt hai dòng cuối thì vẫn phát hành được, nhưng phải để phần chấm là "đang cải thiện" trong mô tả (hiện đã ghi vậy).

## 3. Tờ khai trong Play Console

**Trước khi khai:** đưa bản mới lên web, vì trang quyền riêng tư đang chạy còn thiếu câu về sao lưu Google.

Mục **App content**. Chép theo bảng, chỗ nào Play hỏi khác thì dừng lại xem kỹ.

| Mục | Trả lời |
|---|---|
| Chính sách quyền riêng tư | https://quang507.github.io/VSL/quyen-rieng-tu/ |
| Quảng cáo | Không |
| Quyền truy cập ứng dụng | Dùng được hết, không cần đăng nhập |
| Xếp hạng nội dung | Loại: tham khảo, giáo dục. Bạo lực, tình dục, chất cấm, cờ bạc, người dùng trò chuyện với nhau, chia sẻ vị trí, mua hàng: Không |
| Đối tượng | 13–15, 16–17, 18 trở lên. App không nhắm tới trẻ em |
| An toàn dữ liệu | Không thu thập, không chia sẻ. Hình camera chỉ xử lý trên máy |
| Mã quảng cáo (AD_ID) | Không dùng |
| App của cơ quan nhà nước | Không |
| Tính năng tài chính | Không có |
| App sức khoẻ | Không. Chặng "Y tế" chỉ dạy từ vựng |
| Tư cách người bán (trader) | **Chủ tài khoản tự khai**, vì đây là khai báo pháp lý. Gợi ý để cân nhắc: app miễn phí, không bán gì |

Trang cửa hàng: chữ lấy ở `STORE_LISTING.md`, ảnh ở `screenshots/android-phone/`, `screenshots/android-tablet/`, `play/`.

## 4. Thử kín 14 ngày

Bắt buộc nếu tài khoản **cá nhân** tạo sau 13/11/2023: ít nhất 12 người, tham gia liên tục 14 ngày. Nên mời 16–18 người phòng khi có người rút. Nên có ít nhất 3 người Điếc, 2 máy rẻ, 1 máy Android 10 trở xuống.

| Ngày | Việc |
|---|---|
| Trước ngày 1 | Testing → Closed testing → tạo danh sách email, tải `.aab`, gửi duyệt. Duyệt xong mới có link mời |
| 1 | Gửi tin mời. Đếm đủ 12 người **đã bấm Tham gia**, chưa đủ thì chưa tính ngày |
| 3 | Hỏi vòng 1. Sửa lỗi nặng |
| 7 | Tải bản sửa lên (tăng `versionCode`), nhắc mọi người cập nhật |
| 10 | Hỏi vòng 2 |
| 14 | Kiểm đủ 12 người và đủ 14 ngày trong Play Console rồi bấm xin phát hành |

### Tin mời

> Mình đang làm app học ngôn ngữ ký hiệu, cần người dùng thử trong 14 ngày trước khi lên CH Play. Cần điện thoại Android và một Gmail. Bạn gửi mình Gmail đang dùng trên CH Play, mình gửi lại link. Nhớ bấm "Tham gia", cài app, và đừng gỡ hay rời nhóm thử trong 2 tuần nhé. Mỗi ngày học 2–3 phút là đủ. Không cần tài khoản, hình camera không gửi đi đâu.

### Câu hỏi vòng 1 (ngày 3)

1. Máy gì, Android mấy?
2. Mở app lên có biết phải bấm gì không? Kẹt ở đâu?
3. Camera có mở được không? Làm theo mẫu thì app có báo đúng không?
4. Có lần nào app tắt ngang, đứng hình, hay chữ bị cắt không? Chụp màn hình gửi mình.

### Câu hỏi vòng 2 (ngày 10)

1. Học được mấy từ? Từ nào làm hoài không được?
2. Có lúc nào làm sai mà app vẫn báo đúng không? Từ nào?
3. Muốn bỏ cái gì, thêm cái gì nhất?
4. Có giới thiệu cho người khác không? Vì sao?

Ghi lỗi theo mẫu: **từ hoặc màn · máy · đã làm gì · app ra sao · ảnh**.

| Mức | Nghĩa là | Xử lý |
|---|---|---|
| Nặng | Sập, không học được, mất tiến độ | Sửa ngay, tải bản mới |
| Vừa | Kẹt nhưng có cách khác | Sửa trước ngày 10 |
| Nhẹ | Chữ, màu, khoảng cách | Gom lại làm sau |

## 5. Trả lời khi xin phát hành

Play hỏi về đợt thử, về app và về mức sẵn sàng. Chỗ `[...]` điền số thật sau 14 ngày, **không điền trước**.

- **Tìm người thử thế nào:** người quen, lớp học ký hiệu, cộng đồng người Điếc. `[số người, số người Điếc]`
- **Họ dùng app ra sao:** `[số người học đủ 10 ngày, tính năng dùng nhiều nhất]`
- **Góp ý chính và đã sửa gì:** `[3 góp ý, 3 chỗ đã sửa, bản nào]`
- **App dành cho ai:** người Điếc, người khiếm thính, người thân và người muốn học ngôn ngữ ký hiệu Việt Nam, từ 13 tuổi.
- **App có gì hay:** xem người thật ký, ký trước camera và được chấm ngay trên máy, không cần mạng, không tài khoản.
- **Vì sao sẵn sàng:** `[đối chiếu bảng ở mục 2]`

## 6. Phát hành

1. Lần phát hành đầu Play mở cho tất cả mọi người, không chia phần trăm được. Vì vậy 14 ngày thử phải làm kỹ.
2. Xem Android vitals mỗi ngày trong tuần đầu. Có sập thì sửa, tăng `versionCode`, tải bản mới.
3. Từ bản cập nhật thứ hai: mở cho 20% trước, 3 ngày không sập thì lên 100%.
4. Trả lời đánh giá mỗi ngày trong tuần đầu.

Bản sau, theo thứ tự: từ điển Bộ GD&ĐT khi có giấy; chấm đúng hơn cho các từ người thử kêu; giảm giật khi chấm trên máy yếu.
