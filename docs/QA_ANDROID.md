# VSLV · Báo cáo QA Android

12/12/2026 · chạy trên máy ảo Android 16 (API 36), bản debug. **Chưa thử trên điện thoại Android thật.**

VSLV là app web đóng gói bằng Capacitor: một Activity chứa một WebView, chấm điểm bằng MediaPipe và TensorFlow.js chạy ngay trong WebView. App không có giao dịch tiền, không tài khoản, không thông báo đẩy. Vì vậy "mất mạng giữa giao dịch" ở đây là mất mạng khi đang xem video từ điển, và "thông báo đẩy" là thông báo của app khác.

## 1. Tóm tắt

| Mức | Vấn đề | Trạng thái |
|---|---|---|
| Nặng | Máy thiếu RAM, Android giết tiến trình vẽ của WebView → cả app sập | Đã sửa, đã chạy lại |
| Nặng | Đổi cỡ chữ hệ thống, hoặc app bị tắt ngầm → mất bài đang học, về trang chủ | Đã sửa, đã chạy lại |
| Nặng | Chữ hệ thống 200%: nhãn 4 tab dưới đáy đè lên nhau | Đã sửa, đã chạy lại |
| Vừa | App báo "Làm theo mẫu" rồi đứng hình 4,1 giây | Đã dời vào lúc còn ghi đang tải |
| Vừa | Từ chối camera 2 lần: Android không hỏi nữa, app không có lối vào Cài đặt | Đã thêm nút "Mở cài đặt" |
| Vừa | Vùng chạm 44dp, Android khuyên 48dp | Đã nâng lên 48 |
| Vừa | Ghi file sao lưu trên luồng giao diện | Đã chuyển sang luồng nền |
| Vừa | Mỗi khung camera chặn luồng giao diện 90–160 ms (số của máy ảo) | Chưa sửa, xem 3.2 |
| ~~Chặn nộp~~ | Chưa có văn bản cho phép của QIPEDC | Đã tắt từ điển của Bộ trong bản nộp, xem 6.4 |

### Đợt 2: kiểm bằng công cụ

| Cách kiểm | Kết quả |
|---|---|
| Monkey trên bản phát hành, 4 lượt, hơn 14.000 thao tác ngẫu nhiên | VSLV không sập lần nào. 2 lượt dừng sớm vì chính giao diện máy ảo (`com.android.systemui`) treo |
| Bấm loạn trên bản web, 18 lượt, 1.143 lần bấm | Không lỗi JS, không giữ camera sai chỗ |
| Dữ liệu độc hại: HTML trong tên và đường dẫn, số khổng lồ, dữ liệu hỏng | Không chạy được mã lạ, không màn trắng |
| 100 video mẫu, bài học, nhãn | Đủ, giải mã được hết, không trùng, không kèm tiếng |
| 40 video lấy ngẫu nhiên từ từ điển Bộ GD&ĐT | Còn đủ 40, mỗi lần gọi mất khoảng 1,4 giây |
| Đo lại nhận diện: 34 từ, video mẫu làm camera | Đúng 129/134 lần chấm (96%). Từ **"Uống" luôn trượt** (24–26%, dưới ngưỡng), xem `lib/constants.ts` |
| Khởi động nguội bản phát hành, máy ảo | 2,1–2,9 giây (5 lần) |
| Nâng Next.js 14.2.5 → 14.2.35 | 359 test web đạt. Bản phát hành cài mới, học tới màn chấm điểm, thêm 4.000 thao tác ngẫu nhiên: không sập |

Lỗi tìm ra và đã sửa:

| Mức | Lỗi |
|---|---|
| Nặng | "Nhìn tay đoán chữ", chế độ cả từ: mỗi chữ chỉ hiện 0,8 giây trong khi video dài 2,7–4 giây, nên chưa kịp thấy bàn tay. Giờ phát xong mới sang chữ kế |
| Nặng | Cùng trò đó: video của Bộ in sẵn đáp án ở góc. Đã che |
| Nặng | Video từ điển đôi khi tải xong mà vẫn đứng hình, nên trò đoán chữ bị kẹt. Giờ tự chạy tiếp (`components/DictVideo.tsx`): thử 16 lượt, 5 lần đứng, đều qua được |
| Vừa | Đáp án đúng rơi vào hai ô góc 67% số lần (đúng ra 50%), do xáo trộn sai cách |
| Vừa | 7 nút dùng kiểu không tồn tại nên thành nút xám. Ô ghép đúng/sai không có màu |
| Vừa | Máy chủ trả lỗi một lần là danh sách từ trống tới khi mở lại app |
| Nhẹ | Trang từ điển bị lệch ngang 30px khi trình duyệt cuộn tới một nút |

## 2. Test case

Cột "Đã chạy": **Đạt** = đã chạy trên máy ảo. **Chưa** = cần máy thật hoặc cấu hình khác.
Chạy lại bằng máy: `node scripts/android/lifecycle.cjs <tên>` và `node scripts/android/check.cjs <tên>`.

### 2.1 Vòng đời Activity

| ID | Phân loại | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi | Đã chạy |
|---|---|---|---|---|---|
| VD-01 | Positive | Đang chấm điểm bằng camera | 1. Bấm Home 2. Chờ 4 giây 3. Mở lại app | Camera tắt khi ở nền. Mở lại vẫn ở đúng bài, camera tự bật | Đạt · `nen` |
| VD-02 | Positive | Đang chấm điểm | 1. Khoá máy 2. Mở khoá | Camera tắt khi khoá, tự bật lại | Đạt · `khoa` |
| VD-03 | Edge Case | Đang chấm điểm | 1. Xoay ngang 2. Xoay dọc lại | Giữ đúng bài, camera không tắt, không cuộn ngang | Đạt · `xoay` |
| VD-04 | Negative | Đang ở bài "Chào", app ở nền | 1. `adb shell am kill vn.vslv.app` 2. Mở lại app | Về đúng bài "Chào", không mất tiến độ | Đạt sau sửa · `thieuram` |
| VD-05 | Negative | Đang ở bài học | 1. Giết tiến trình vẽ của WebView (cần `adb root`) | App không tắt, tự mở lại đúng bài | Đạt sau sửa · `webviewchet` |
| VD-06 | Edge Case | Đang chấm điểm | 1. Cài đặt → Cỡ chữ → tăng 2. Quay lại app | Vẫn ở đúng bài, chữ to theo | Đạt sau sửa · `cochuluc` |
| VD-07 | Edge Case | Mở app | 1. Đổi cỡ chữ 24 lần 2. Ép dọn rác 3. Xem `dumpsys meminfo` | Không cộng dồn Activity, bộ nhớ không tăng dần | Đạt: 107 MB, không tăng |
| VD-08 | Negative | Bảng chọn nơi lưu file đang mở | 1. `am kill` app 2. Bấm Lưu | File có đủ dữ liệu, app mở lại ở Cài đặt | Đạt · `luufile` |
| VD-09 | Edge Case | Đang đếm 3-2-1 (chế độ Bấm nút) | 1. Bấm Home lúc đang đếm 2. Mở lại | Không báo sai oan, bấm làm lại được | Chưa |
| VD-10 | Edge Case | Chia đôi màn hình với app khác | 1. Kéo thanh chia từ 50% xuống 30% | Giao diện co theo, camera vẫn chạy khi còn nhìn thấy app | Chưa |

### 2.2 Gián đoạn kết nối

| ID | Phân loại | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi | Đã chạy |
|---|---|---|---|---|---|
| MG-01 | Positive | Bật chế độ máy bay | 1. Mở bài "Chào" 2. Bật camera, làm theo mẫu | Video mẫu và phần chấm chạy đủ, không cần mạng | Đạt · `matmang` |
| MG-02 | Negative | Từ điển, mất cả Wi-Fi lẫn 4G | 1. Mở một từ của Bộ GD&ĐT | Hiện "Không tải được video…", có nút Thử lại, không phải ô đen | Đạt · `mangchap` |
| MG-03 | Positive | Tiếp theo MG-02 | 1. Bật mạng lại 2. Bấm Thử lại | Video chạy, không phải mở lại trang | Đạt · `mangchap` |
| MG-04 | Edge Case | Đang có Wi-Fi và 4G | 1. Tắt Wi-Fi 2. Mở một từ trong từ điển 3. Bật Wi-Fi lại | Video tải qua 4G, đổi mạng không làm dừng video | Đạt |
| MG-05 | Edge Case | Mạng rất chậm: `adb emu network speed edge`, `adb emu network delay gprs` | 1. Mở từ điển 2. Đổi nhanh qua 5 từ | Không đứng máy, video hiện đúng từ cuối cùng | Chưa |
| MG-06 | Negative | Wi-Fi có kết nối nhưng không ra Internet (Wi-Fi quán cà phê chưa đăng nhập) | 1. Mở một từ trong từ điển | Báo không tải được, không xoay mãi | Chưa |
| MG-07 | Negative | Máy chủ qipedc.moet.gov.vn hỏng, máy vẫn có mạng | 1. Mở một từ trong từ điển | Báo lỗi có nút Thử lại, 100 từ trong Lộ trình vẫn học được | Chưa |

### 2.3 Quyền camera

| ID | Phân loại | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi | Đã chạy |
|---|---|---|---|---|---|
| QQ-01 | Positive | Cài mới | 1. Làm trước camera → Mở camera 2. Chọn "Trong khi dùng ứng dụng" | Camera mở, vào trạng thái chấm | Đạt |
| QQ-02 | Negative | Cài mới | 1. Chọn "Không cho phép" | Báo lý do và có nút Thử lại. Video mẫu vẫn xem được | Đạt · `tuchoi2` |
| QQ-03 | Negative | Đã từ chối 2 lần | 1. Bấm Mở cài đặt 2. Bật quyền camera 3. Quay lại, bấm Thử lại | Vào đúng trang cài đặt của VSLV, về app là chấm được | Đạt sau sửa |
| QQ-04 | Edge Case | Cài mới | 1. Chọn "Chỉ lần này" 2. Để app ở nền 75 giây 3. Mở lại | Android thu quyền và tắt app. Mở lại không sập, bấm camera thì hỏi lại | Đạt · `chilannay` |
| QQ-05 | Negative | Đang bật camera | 1. Cài đặt → thu hồi quyền camera 2. Mở lại app | Android tắt app. Mở lại đúng bài, hỏi quyền lại | Đạt · `thuhoi` |
| QQ-06 | Negative | App khác đang giữ camera (gọi video nổi) | 1. Mở camera trong VSLV | Báo đóng app đang dùng camera, có nút Thử lại | Chưa |
| QQ-07 | Edge Case | Tắt camera toàn máy ở bảng cài đặt nhanh | 1. Mở camera trong VSLV | Android hỏi bật lại. Không hiện khung đen mà không nói gì | Chưa |
| QQ-08 | Positive | Cài mới | 1. Lưu file sao lưu 2. Chia sẻ một từ | Không xin quyền nào | Đạt |

### 2.4 Tương tác hệ thống

| ID | Phân loại | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi | Đã chạy |
|---|---|---|---|---|---|
| HT-01 | Edge Case | Đang chấm điểm | 1. Có cuộc gọi đến 2. Nghe 3. Cúp máy | App không sập, cúp máy xong chấm tiếp được | Đạt · `cuocgoi` |
| HT-02 | Edge Case | Đang chấm điểm | 1. Thông báo app khác đè lên 2. Kéo thanh thông báo xuống rồi đóng | Camera và bài học giữ nguyên | Đạt · `thongbao` |
| HT-03 | Positive | Đã đi qua 4 tab | 1. Vuốt Back nhiều lần | Lùi từng màn, hết thì về màn hình chính | Đạt · `back` |
| HT-04 | Positive | Vào bài từ Lộ trình, camera đang chạy | 1. Vuốt Back | Về Lộ trình, camera tắt ngay | Đạt · `backbai` |
| HT-05 | Edge Case | App vừa mở lại sau khi bị kill (VD-04) | 1. Vuốt Back 2. Mở lại app | Về màn hình chính của máy. Mở lại vẫn ở bài đang học | Đạt |
| HT-06 | Edge Case | Cuộc gọi video hiện toàn màn hình | 1. Nghe máy 2. Kết thúc 3. Về app | Camera trả lại cho VSLV, chấm tiếp được | Chưa, cần máy thật |
| HT-07 | Edge Case | Bật tiết kiệm pin | 1. Chấm điểm 2 phút | Vẫn nhận ra được ký hiệu, máy không nóng bất thường | Chưa, cần máy thật |

### 2.5 Màn hình và tiếp cận

| ID | Phân loại | Điều kiện tiên quyết | Các bước thực hiện | Kết quả mong đợi | Đã chạy |
|---|---|---|---|---|---|
| MH-01 | Edge Case | Máy nhỏ 320dp | 1. Mở 5 màn chính 2. Bật camera | Không cuộn ngang, khung camera nằm gọn trong màn | Đạt · `chiadoi` |
| MH-02 | Edge Case | Màn gập: đóng 344dp, mở 692dp | 1. Làm như MH-01 ở cả hai cỡ | Như trên | Đạt về kích thước. Chưa thử gập lúc đang chấm |
| MH-03 | Edge Case | Máy bảng ngang 1280dp | 1. Làm như MH-01 | Như trên | Đạt · `chiadoi` |
| MH-04 | Edge Case | Cỡ chữ 200% | 1. Mở 8 màn | Không chữ nào đè nhau, nút vẫn bấm được | Đạt sau sửa |
| MH-05 | Positive | Bật TalkBack | 1. Vuốt qua Lộ trình, bài học, đố vui, cài đặt | Nút nào cũng có tên | Đạt phần tên nút. Chưa nghe TalkBack đọc thật |

## 3. Đánh giá code

Trong app chỉ có 2 file Java tự viết. Không có Kotlin, Fragment hay `CoroutineScope`, nên các mục đó không áp dụng.

### 3.1 Rò rỉ bộ nhớ

Không thấy rò.

- **Activity, WebView**: dựng lại 24 lần rồi ép dọn rác, số Activity về lại 1–2, bộ nhớ đứng ở 107 MB.
- **Camera**: mở rồi đóng 20 lần, bộ nhớ JS giữ nguyên 81 MB. `cam.dispose()` gỡ cả listener lẫn luồng camera.
- **TensorFlow.js**: mỗi lần chấm đều `dispose()` trong `finally`.

### 3.2 Hiệu năng

| Đo trên máy ảo | Số | Nhận xét |
|---|---|---|
| Mở Từ điển (đọc file JSON 459 KB) | Không lần nào chặn quá 50 ms | Ổn |
| Lần dò tay đầu tiên | Chặn 4,1 giây, sau khi đã báo sẵn sàng | Đã dời vào lúc đang tải |
| Mỗi khung hình lúc chấm | Chặn trung bình 90–160 ms | Cần sửa |
| ANR | 0 | |

Nguyên nhân: dò tay và dò mặt chạy chung luồng với giao diện. Máy ảo chậm hơn máy thật nên số này chưa đại diện, nhưng máy rẻ tiền có thể bị tương tự. **Đo trên một máy Android tầm 3–4 triệu trước**, nếu vẫn quá 50 ms thì chuyển sang Web Worker (4.5).

### 3.3 Kiến trúc

- **Tách lớp**: MVVM của Android không áp dụng thẳng cho app này, nhưng ranh giới tương đương là rõ: `app/` là View, `lib/use*.ts` là ViewModel, còn lại trong `lib/` là logic thuần, có test riêng.
- **Lỗi**: lỗi camera có kiểu riêng (`CameraProblem`), mỗi loại có câu báo riêng. Tốt.
- **Trùng code**: vòng lặp camera viết hai lần, khoảng 60 dòng giống nhau, ở `lib/useSignPractice.ts` và `lib/useContinuousSign.ts`. Sửa một bên dễ quên bên kia. Nên gộp thành một hàm `runFrameLoop()`.
- **Ký bản phát hành**: thiếu file khoá thì Gradle âm thầm ký bằng khoá debug. Nên cho build dừng hẳn (4.6).
- **Next.js 14.2.5** có lỗ hổng mức nghiêm trọng theo `npm audit`. App xuất tĩnh, không chạy máy chủ Next nên rủi ro thấp, nhưng nên nâng lên bản 14.2 mới nhất.

## 4. Code viết lại

Mục 4.1 đến 4.4 đã nằm trong code. Mục 4.5 và 4.6 là đề xuất.

### 4.1 WebView chết không kéo sập app · `MainActivity.java`

```java
getBridge().addWebViewListener(new WebViewListener() {
    @Override
    public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
        long now = SystemClock.elapsedRealtime();
        boolean loop = lastRendererCrash != 0 && now - lastRendererCrash < 10_000;
        lastRendererCrash = now;
        if (loop) return false; // chết liên tiếp: để hệ thống đóng app
        recreate();
        return true;
    }
});
```

Trả về `false`, là mặc định của Capacitor, thì Android tắt cả app.

### 4.2 Mở lại đúng trang đang học · `MainActivity.java`

```java
// onSaveInstanceState
if (web != null) out.putString(KEY_URL, web.getUrl());

// onCreate
String url = savedInstanceState == null ? null : savedInstanceState.getString(KEY_URL);
if (url != null && url.startsWith(getBridge().getLocalUrl() + "/")) getBridge().getWebView().loadUrl(url);
```

Capacitor không lưu địa chỉ trang. Chỉ nhận địa chỉ của chính app để không bị đưa sang trang lạ.

### 4.3 Ghi file ở luồng nền · `VslvPlugin.java`

```java
getBridge().execute(() -> {
    try (OutputStream os = getContext().getContentResolver().openOutputStream(data.getData(), "wt")) {
        if (os == null) throw new IOException("Không mở được file để ghi");
        os.write(call.getString("content", "").getBytes(StandardCharsets.UTF_8));
        out.put("saved", true);
        call.resolve(out);
    } catch (Exception e) {
        call.reject("Không ghi được file", e);
    }
});
```

Người dùng có thể chọn lưu vào Google Drive. Ghi qua mạng trên luồng giao diện có thể gây ANR.

### 4.4 Làm nóng bộ dò tay lúc đang tải · `lib/handLandmarker.ts`

```ts
const t = Math.max(performance.now(), lastHandTimestamp + 1);
hl.detectForVideo(blankCanvas, t);
lastHandTimestamp = t;
fd?.detect(blankCanvas);
```

Khi app báo "Làm theo mẫu" là làm được ngay. Tổng thời gian chờ không ngắn đi.

### 4.5 Đề xuất: dò tay trong Web Worker

```ts
// giao diện: mỗi lần chỉ gửi một khung, khung đến lúc đang bận thì bỏ
if (!busy) {
  busy = true;
  const frame = await createImageBitmap(video);
  worker.postMessage({ frame, t: performance.now() }, [frame]);
}
worker.onmessage = (e) => { busy = false; onHands(e.data); };

// worker.ts
onmessage = ({ data }) => {
  const res = landmarker.detectForVideo(data.frame, data.t);
  data.frame.close(); // không đóng là rò bộ nhớ GPU
  postMessage({ landmarks: res.landmarks, handedness: res.handedness });
};
```

Việc này đổi nhịp khung hình đưa vào model, nên phải chạy lại `npm run eval:auto` để chắc độ chính xác không giảm.

### 4.6 Đề xuất: không cho ký bản phát hành bằng khoá debug · `app/build.gradle`

```groovy
gradle.taskGraph.whenReady { graph ->
    if (!keystorePropertiesFile.exists() && graph.allTasks.any { it.name == "bundleRelease" })
        throw new GradleException("Thiếu android/keystore.properties: không tạo được bản nộp Google Play.")
}
```

## 5. Giao diện và thao tác

### 5.1 Màn hình và cỡ chữ

- 320dp, 344dp, 692dp và 1280dp: không cuộn ngang, khung camera nằm trọn trong màn.
- Chữ 200%: nhãn tab hết đè nhau. Từ của ngày hết bị gãy giữa chữ.
- **Còn lại**: ở 200%, tên chủ đề trong Từ điển và tên bài trên Lộ trình bị cắt bằng dấu "…". Mở ra vẫn đọc được tên đầy đủ.

### 5.2 Tiếp cận

- **Tương phản**: quét 17 màn bằng axe (WCAG AA), 0 lỗi.
- **Vùng chạm**: trước đó nhiều nút 44dp, như Quay lại, Lưu, các tab. Đã nâng lên 48dp.
- **TalkBack**: ở các màn đã quét, nút nào cũng có tên. Chưa có người dùng TalkBack thật thử.

### 5.3 Dùng một tay

Vị trí nút chính trên màn 360×800 (0% là mép trên):

| Màn | Nút | Vị trí | Nhận xét |
|---|---|---|---|
| Chào mừng | Bắt đầu | 94% | Tốt |
| Chơi 2 người | Bắt đầu | 90% | Tốt |
| Bài học | Làm trước camera | 73% | Tốt |
| Thẻ ghi nhớ | Lật thẻ | 59% | Tốt |
| **Luyện câu** | Làm trước camera | **116%** | Nằm dưới màn hình, phải cuộn mới thấy |
| Mọi màn | Quay lại | Góc trên trái | Khó với, nhưng vuốt Back thay được |

### 5.4 Ba thay đổi nên làm

Mục tiêu là để người mới **được chấm lần đầu** nhanh hơn.

1. **Bỏ màn "Trước khi mở camera".** Bấm "Làm trước camera" là hỏi quyền luôn, 3 lời dặn hiện ngay trong khung lúc camera đang tải. Bớt 1 màn, 1 lần bấm.
2. **Tải bộ chấm lúc đang xem video mẫu.** Hiện chỉ tải khi mở camera, đo được 5,5 đến 8 giây chờ trên máy ảo. Tải trước thì phần lớn thời gian này trùng lúc người dùng xem mẫu.
3. **Ghim nút "Làm trước camera" xuống đáy ở màn Luyện câu.** Đang phải cuộn mới thấy nút chính.

## 6. Google Play

### 6.1 Quyền

| Quyền | Rủi ro | Cách xử lý |
|---|---|---|
| `CAMERA` | Thấp. Là tính năng chính, chỉ hỏi khi bấm luyện | Nói rõ trong mô tả: xử lý trên máy, không lưu, không gửi |
| `INTERNET`, `VIBRATE` | Không | |
| Bộ nhớ, ảnh, micro, vị trí, danh bạ | **App không xin** | Lưu file qua bảng chọn của Android nên không cần quyền bộ nhớ. App không đọc ảnh nên cũng không cần Photo Picker |

`file_paths.xml` đang mở cả bộ nhớ ngoài (`external-path path="."`), có sẵn từ mẫu Capacitor và app không dùng. Nên xoá dòng đó.

### 6.2 An toàn dữ liệu (Data Safety)

Không có SDK quảng cáo, đo lường hay báo lỗi. Đã rà thư viện trong bản build: máy chủ duy nhất app tự gọi là `qipedc.moet.gov.vn`, để phát video từ điển.

| Câu hỏi trong form | Trả lời |
|---|---|
| Có thu thập hay chia sẻ dữ liệu không? | **Không.** Google định nghĩa "thu thập" là gửi dữ liệu ra khỏi máy. Hình camera chỉ xử lý trên máy nên không phải khai ([Google](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en)) |
| Chính sách quyền riêng tư | Vẫn bắt buộc, kể cả khi không thu thập. Đã có ở `/quyen-rieng-tu/` |
| Mã quảng cáo (AD_ID) | Không dùng |

**Một chỗ chưa khớp**: trang quyền riêng tư nói dữ liệu học "chỉ nằm trên máy", nhưng `allowBackup="true"` cho phép Android sao lưu vào Google Drive của người dùng. Nên giữ sao lưu, vì đổi máy không mất tiến độ, và thêm một câu nói rõ việc này.

### 6.3 Yêu cầu kỹ thuật

| Yêu cầu | Hiện tại | Đạt |
|---|---|---|
| Target API 36, bắt buộc từ 31/8/2026 ([Google](https://support.google.com/googleplay/android-developer/answer/11926878?hl=en)) | 36 | Có |
| File `.aab`, ký khoá riêng | Có, 37 MB, khoá VSLV, tạo lại 12/12 | Có |
| Thư viện native 16 KB | Không có file `.so` nào | Không áp dụng |
| Màn lớn phải co giãn, phải tự chừa thanh hệ thống ([Android 16](https://developer.android.com/about/versions/16/behavior-changes-16)) | Không khoá hướng xoay, có chừa lề an toàn | Có |
| Android cũ (minSdk 24) | Chưa thử. Giao diện cần WebView 108 trở lên | **Chưa** |

**Báo cáo trước khi phát hành (pre-launch report)** chấm độ ổn định, hiệu năng và tiếp cận ([Google](https://support.google.com/googleplay/android-developer/answer/9844487?hl=en)). Với app này, dễ gặp nhất:

- Robot của Google không có ai làm ký hiệu, nên màn chấm sẽ không có kết quả. Không phải lỗi.
- Cảnh báo vùng chạm nhỏ: đã nâng lên 48dp.
- Cảnh báo khởi động chậm trên máy yếu: xem khi có báo cáo thật.

### 6.4 Việc cần làm trước khi nộp

**Bắt buộc**

- [x] Chưa có văn bản cho phép của QIPEDC nên đã tắt từ điển Bộ GD&ĐT trong bản nộp (`npm run build:store`, 13/12).
- [x] Bản nộp không còn nội dung của nhà nước. Bản web ghi trong Cài đặt: nguồn từ điển là qipedc.moet.gov.vn, **VSLV không đại diện cho cơ quan nhà nước**. Google yêu cầu điều này với app đăng thông tin của nhà nước ([Google](https://support.google.com/googleplay/android-developer/answer/9514050?hl=en)).
- [x] Tạo lại `.aab` từ code mới (12/12).
- [ ] Nếu tài khoản cá nhân tạo sau 13/11/2023: thử kín với **ít nhất 12 người trong 14 ngày liên tục** rồi mới được xin phát hành ([Google](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)).
- [ ] Điền các mục App content (câu trả lời soạn sẵn ở `docs/store/PHAT_HANH_CH_PLAY.md`): quyền riêng tư, an toàn dữ liệu, quảng cáo (không), độ tuổi, xếp hạng nội dung, ứng dụng nhà nước (không).
- [x] Chụp lại ảnh cửa hàng và ảnh bìa từ bản nộp (13/12).

**Nên làm**

- [ ] Chọn độ tuổi từ 13 trở lên. Chọn dưới 13 sẽ phải theo chính sách Gia đình, chặt hơn nhiều.
- [ ] Thử trên ít nhất một máy Android thật tầm rẻ và một máy Android 10 trở xuống.
- [x] Sửa câu sao lưu trong trang quyền riêng tư (6.2).
- [x] Bỏ quyền mở cả bộ nhớ ngoài, `external-path` trong `file_paths.xml`.

Chính sách Google tra ngày 12/12/2026 qua kết quả tìm kiếm. Mở lại các link trên để đối chiếu lần cuối trước khi nộp.
