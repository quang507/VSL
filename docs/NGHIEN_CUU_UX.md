# VSLV · Nghiên cứu người dùng, persona, hành trình và luồng

Bản 1, ngày 10/12/2026. Viết từ mã nguồn nhánh `redesign-vslv`, số đo camera trong `.eval/segments`, và tài liệu công khai.

## 1. Tài liệu này dựa trên gì

Chưa có buổi phỏng vấn hay thử nghiệm nào với người dùng thật ngoài chủ dự án. Vì vậy mỗi nhận định dưới đây thuộc một trong ba mức:

| Mức | Nghĩa là | Ví dụ |
|---|---|---|
| **Đo được** | Có số đo hoặc đọc thẳng từ mã | Ngồi sát máy thì app chỉ chọn đúng từ 54% số lần |
| **Tài liệu** | Lấy từ nguồn công khai, có dẫn link | Ba vùng ký hiệu Hà Nội, Hải Phòng, TP.HCM |
| **Giả định** | Suy luận, chưa ai kiểm | Người học chính là người nghe có người thân Điếc |

Persona và hành trình ở mục 4 và 5 phần lớn là **giả định**. Mục 9 là kế hoạch biến chúng thành dữ kiện.

## 2. Bối cảnh (tài liệu)

- **Quy mô.** Báo chí thường dẫn con số khoảng 2,5 triệu người điếc hoặc nghe kém ở Việt Nam, nói là theo Tổng cục Thống kê; có bài ghi khoảng 2 triệu. Chưa đối chiếu được bảng số liệu gốc. [Tuổi Trẻ 4/2026](https://tuoitre.vn/2-5-trieu-tre-khiem-thinh-khong-can-thiep-ngay-dau-doi-tre-se-ngheo-ngon-ngu-20260420084504232.htm), [Báo Đầu tư](https://baodautu.vn/samsung-thuc-hien-giai-phap-ho-tro-nguoi-khiem-thinh-d157404.html), [SGGP](https://www.sggp.org.vn/ung-dung-phien-dich-ao-cho-nguoi-khiem-thinh-post739005.html)
- **Trẻ Điếc.** Ngân hàng Thế giới ước tính khoảng 116.000 trẻ Điếc, phần lớn chỉ dựa vào đọc môi hoặc máy trợ thính. [World Bank 2022](https://www.worldbank.org/en/news/feature/2022/11/17/how-vietnam-opened-new-doors-for-deaf-children)
- **Thiếu người biết ký.** Cả nước chỉ có khoảng 20 phiên dịch ngôn ngữ ký hiệu (theo Báo Đầu tư, link trên). Dự án IDEO của Ngân hàng Thế giới dạy ký hiệu cho cả gia đình trẻ Điếc dưới 6 tuổi và ghi nhận trẻ tiến bộ về ngôn ngữ và nhận thức. [World Bank 2015](https://www.worldbank.org/en/news/press-release/2015/08/10/helping-deaf-children-in-vietnam-communicate-and-access-education-through-sign-language), [chuyện hai bà mẹ](https://blogs.worldbank.org/en/eastasiapacific/a-long-journey-with-my-deaf-child-two-vietnamese-mothers-tell-their-stories)
- **Không có một bộ ký hiệu duy nhất.** Ba ngôn ngữ ký hiệu cộng đồng ở Hà Nội, Hải Phòng và TP.HCM; các nguồn ghi độ giống nhau về từ vựng cơ bản chỉ khoảng 50–58%. [Wikipedia](https://en.wikipedia.org/wiki/Vietnamese_sign_languages), [VietnamPlus](https://www.vietnamplus.vn/ngon-ngu-ky-hieu-mo-loi-tri-thuc-trong-the-gioi-khong-am-thanh-post1144206.vnp)

**Ý nghĩa cho VSLV:** người cần học ký hiệu nhiều nhất có thể là người nghe sống quanh người Điếc, và "đúng" hay "sai" một ký hiệu phụ thuộc vùng.

## 3. Bằng chứng từ chính sản phẩm (đo được)

| # | Phát hiện | Nguồn |
|---|---|---|
| E1 | Video mẫu phát vào camera, khung thấy cả người: app chọn đúng từ 160/180 lần (89%), báo Đúng 150/180 (83%) với luật chấm mới | `scripts/calibrate-verdict.cjs`, 10/12 |
| E2 | Cùng video, khung ngồi sát (chỉ thấy từ ngực trở lên): chọn đúng từ 58/108 (54%); 43/100 từ không chấm được lần nào | như trên |
| E3 | Trước 10/12, ngồi sát vẫn được app báo "Tốt rồi". Nay nhắc "Lùi ra: cần thấy từ đầu tới bụng" | `lib/hint.ts` |
| E4 | Ở chế độ tự chấm, app chỉ hiện kết quả khi đã nhận ra đúng từ đang tập. Nên mọi lần "Chưa đúng" đều là "đúng từ nhưng thiếu điểm" | `components/SignCapture.tsx` |
| E5 | Chủ dự án ký "Chào" nhiều lần, app ghi "AI nhận thấy: Chào 35%" và báo Chưa đúng. Phản ứng: "làm hoài ko đúng dc, cái đơn giản thôi á" | phiên 10/12 |
| E6 | Bộ dữ liệu ViSign-V1 (12 người, 3 vùng) ký nhiều từ khác video mẫu của app; app chỉ đúng 12% trên bộ đó | `training/visign_experiment.py`, 8/12 |
| E7 | Chọn vùng chỉ đổi video trong Từ điển; bài học và chấm camera dùng một bộ ký hiệu | `lib/qipedc.ts` |
| E8 | Phần chào mừng có 6 màn (chào, tên, vùng, trình độ, mục tiêu ngày, camera). Câu trả lời "trình độ" chỉ dùng để đánh dấu sẵn 15 hoặc 23 từ là đã thuộc (bản đầu của tài liệu ghi nhầm là không dùng) | `app/chao-mung/page.tsx` |
| E9 | Từ trong một chặng khoá tuần tự; chặng sau chỉ mở khi đạt 80% bài thi 5 câu của chặng trước. Bài thi mặc định là trắc nghiệm, không cần camera | `app/page.tsx`, `app/quiz/page.tsx` |
| E10 | Nút "Tôi đã làm đúng động tác" chỉ hiện sau 2 lần trượt | `app/practice/page.tsx` |
| E11 | Camera được giải thích ở màn chào mừng cuối, nhưng hộp xin quyền chỉ hiện sau đó, ở bước 3 của bài học đầu tiên | `app/chao-mung/page.tsx` |

Các số ở E1 và E2 đo bằng video mẫu, là dữ liệu model đã học. Với người thật, kết quả gần như chắc chắn thấp hơn; chưa đo được bao nhiêu.

## 4. Persona (giả định, chưa kiểm chứng)

### P1 · Chị Hạnh, 34 tuổi, mẹ của bé Điếc 6 tuổi (persona chính)

- **Bối cảnh:** nhân viên văn phòng ở TP.HCM, người nghe. Con học trường chuyên biệt và ký nhanh hơn mẹ. Học buổi tối, 5–10 phút, bằng điện thoại Android tầm trung đặt trên bàn.
- **Muốn:** hỏi con những câu hằng ngày ("ăn chưa", "đau ở đâu", "mẹ thương con") và hiểu con trả lời.
- **Rào cản:** không biết mình ký đúng chưa; sợ dạy con sai; ít thời gian; cô giáo của con ký khác video trên mạng.
- **Cần ở app:** câu dùng được ngay hôm nay; phản hồi tin được; ký hiệu đúng với trường của con.
- **Phải kiểm:** nhóm này có thật sự là người dùng chính không; họ học bằng điện thoại hay máy tính; họ cần từ đơn hay câu.

### P2 · Minh, 21 tuổi, sinh viên công tác xã hội, tình nguyện ở câu lạc bộ người Điếc

- **Bối cảnh:** người nghe, học trên laptop ở ký túc xá, ngồi sát webcam. Quen Duolingo.
- **Muốn:** thuộc 100 từ cơ bản trước đợt tình nguyện; có gì đó để khoe tiến độ.
- **Rào cản:** bỏ cuộc khi app chấm sai vài lần liền; không có chỗ đứng lùi ra xa.
- **Cần ở app:** chấm ổn định khi ngồi bàn; ôn tập ngắn; bỏ qua được từ đã biết.
- **Phải kiểm:** tỉ lệ người học trên laptop so với điện thoại. E2 và E5 cho thấy tư thế ngồi bàn là điểm yếu nhất của app.

### P3 · Tuấn, 19 tuổi, người Điếc, dùng ký hiệu Hà Nội

- **Bối cảnh:** ký hiệu là ngôn ngữ thứ nhất, tiếng Việt viết là ngôn ngữ thứ hai. Muốn có công cụ chỉ cho bố mẹ và bạn nghe học.
- **Muốn:** tra một từ, đưa điện thoại cho người nhà xem video.
- **Rào cản:** câu chữ dài; âm thanh vô nghĩa; video mẫu ký khác vùng mình; bị máy chấm "sai" ngôn ngữ mẹ đẻ.
- **Cần ở app:** ít chữ, nhiều hình; đúng vùng; phản hồi bằng hình và rung.
- **Phải kiểm:** người Điếc có muốn dùng app này không, hay họ chỉ là người giới thiệu. Đây là giả định yếu nhất trong ba persona.

## 5. Hành trình của P1 (giả định, kèm bằng chứng nơi có)

| Giai đoạn | Chị Hạnh làm gì | Nghĩ và cảm thấy | Điểm đau | Cơ hội |
|---|---|---|---|---|
| 1. Biết đến | Cô giáo của con hoặc nhóm phụ huynh gửi link | "Thử xem, miễn phí mà" | Chưa biết app dạy ký hiệu vùng nào | Trang store nói rõ vùng và 100 từ |
| 2. Mở lần đầu | Trả lời tên, vùng, trình độ, mục tiêu; đọc về camera | "Hỏi nhiều thế, cho học đi" | 6 màn trước khi thấy một ký hiệu (E8) | Vào bài ngay, hỏi sau |
| 3. Từ đầu tiên | Xem video "Chào", bấm tập trước camera | Hồi hộp, tò mò | Hộp xin quyền camera bật lên giữa chừng (E11) | Giải thích ngay tại nút bấm |
| 4. Lần ký đầu | Cầm điện thoại gần mặt, ký | "Mình làm đúng mà?" | Ngồi sát nên app nhận kém (E2); "Chưa đúng" dù app thấy đúng từ (E4, E5) | Bước căn khung hình một lần; kết quả ba mức |
| 5. Kẹt | Thử lại 3–4 lần | Bực, nghi app hỏng | Lối thoát chỉ hiện sau 2 lần trượt (E10) | Cho tự so với mẫu ngay lần đầu |
| 6. Ngày hôm sau | Nhận nhắc, mở lại | "Hôm qua học gì nhỉ" | Tab Luyện tập có 7 chế độ, ngày đầu thấy "0 từ cần ôn" | Một nút "Ôn 3 từ hôm qua" |
| 7. Dùng với con | Ký "ăn chưa" với con | Vui nếu con hiểu; hụt hẫng nếu con ký khác | Ký hiệu của app khác trường của con (E6, E7) | Nói rõ nguồn ký hiệu; cho ghi chú "ở trường con ký khác" |

Khoảnh khắc quyết định là giai đoạn 4 và 5: lần đầu đứng trước camera. Nếu ở đó app báo sai một người làm đúng, các giai đoạn sau không xảy ra.

## 6. Luồng hiện tại (đọc từ mã)

```mermaid
flowchart TD
  A[Mở app lần đầu] --> B[Chào mừng]
  B --> B1[Tên] --> B2[Vùng ký hiệu] --> B3[Trình độ] --> B4[Mục tiêu mỗi ngày] --> B5[Giải thích camera]
  B5 --> L[Lộ trình]

  L -->|Học tiếp| P1[Bài học: 1 Xem mẫu]
  P1 -->|tuỳ chọn| P2[2 Soi gương, không chấm]
  P1 --> P3[3 Tập và chấm]
  P2 --> P3
  P3 --> Q{Cho quyền camera?}
  Q -->|Không| ERR[Báo lỗi camera, chỉ xem mẫu]
  Q -->|Có| S[Ký trước camera]
  S --> R{App chấm}
  R -->|Đúng| N[Từ tiếp theo, tự chuyển sau 3 giây]
  R -->|Chưa đúng| T[Thử lại]
  T --> S
  T -->|sau 2 lần trượt| OV[Tôi đã làm đúng động tác]
  OV --> N
  N -->|hết chặng| CK[Thi vượt chặng 5 câu, đạt 80%]
  CK -->|Đạt| L
  CK -->|Chưa đạt| CK

  L --- TAB2[Luyện tập]
  L --- TAB3[Từ điển]
  L --- TAB4[Hồ sơ]
  TAB2 --> M1[Ôn từ đến hạn]
  TAB2 --> M2[Thẻ ghi nhớ]
  TAB2 --> M3[Đố vui]
  TAB2 --> M4[Câu giao tiếp]
  TAB2 --> M5[Dịch ký hiệu liên tục]
  TAB3 --> D1[Chi tiết từ]
  D1 -->|100 từ có chấm| P1
  D1 -->|3.315 từ còn lại| D2[Tự so với mẫu, không chấm]
  TAB4 --> ST[Cài đặt] --> B
```

## 7. Luồng này vướng ở đâu

| # | Vấn đề | Bằng chứng | Nguyên tắc |
|---|---|---|---|
| F1 | 6 màn hỏi trước khi người học thấy ký hiệu đầu tiên | E8 | NN/g: đừng bắt làm việc trước khi thấy giá trị |
| F2 | Không có bước căn khung hình trước lần ký đầu, dù tư thế quyết định app nhận đúng 89% hay 54% | E1, E2 | NN/g số 5: ngăn lỗi trước khi xảy ra |
| F3 | Kết quả chỉ có hai mức Đúng và Chưa đúng, trong khi app có ba trạng thái thật: chắc là đúng, chưa chắc, khác hẳn | E4, E5 | NN/g số 9: giúp nhận ra và sửa lỗi |
| F4 | Vòng "Thử lại" không có lối ra trong 2 lần đầu | E10 | NN/g số 3: người dùng kiểm soát |
| F5 | Xin quyền camera cách xa chỗ giải thích | E11 | HIG: xin quyền đúng lúc cần, kèm lý do |
| F6 | Hai mô hình tập cho cùng một việc: có chấm (100 từ) và tự so (3.315 từ), vào từ hai nơi khác nhau, tên khác nhau | mục 6 | NN/g số 4: nhất quán |
| F7 | Khoá tuần tự từng từ; người đã biết ký không bỏ qua được | E9 | NN/g số 7: linh hoạt cho người thạo |
| F8 | "Soi gương" đánh số là bước 2 nhưng không bắt buộc | mục 6 | NN/g số 4 |

## 8. Luồng đề xuất

```mermaid
flowchart TD
  A[Mở app lần đầu] --> B[Một màn: app dạy gì, chọn vùng]
  B --> P1[Từ đầu tiên: xem mẫu]
  P1 --> P3[Thử trước camera]
  P3 --> G{Lần đầu dùng camera?}
  G -->|Có| F[Căn khung hình: vì sao cần camera, đứng sao cho thấy từ đầu tới bụng]
  F --> Q{Cho quyền?}
  Q -->|Không| SELF
  Q -->|Có| S
  G -->|Không| S[Ký]
  S --> R{App thấy gì}
  R -->|Chắc là đúng| OK[Đúng]
  R -->|Chưa chắc| SELF[Tự so: mình và mẫu cạnh nhau]
  R -->|Khác hẳn| SLOW[Xem lại mẫu, phát chậm]
  SELF -->|Tôi làm đúng| OK
  SELF -->|Thử lại| S
  SLOW --> S
  OK --> N{Đã xong 3 từ đầu?}
  N -->|Chưa| P1
  N -->|Rồi| ASK[Hỏi mục tiêu mỗi ngày và giờ nhắc]
  ASK --> L[Lộ trình: xem được video mọi từ, chặng mở bằng bài trắc nghiệm]
```

Khác biệt chính so với hiện tại:

1. **Giá trị trước, câu hỏi sau.** Chỉ còn một màn trước bài đầu tiên. Mục tiêu và giờ nhắc hỏi sau 3 từ, khi người học đã có lý do để quay lại. Bỏ câu hỏi trình độ.
2. **Căn khung hình một lần**, gộp với lời giải thích và hộp xin quyền camera.
3. **Kết quả ba mức.** "Chưa chắc" dẫn sang tự so với mẫu, không còn là ngõ cụt.
4. **Tự so là một nhánh chính thức**, dùng chung cho cả 100 từ có chấm lẫn 3.315 từ từ điển. Người từ chối camera cũng đi nhánh này.
5. **Lộ trình mở để xem**, chỉ khoá phần tính tiến độ.

### Đã làm trong app (10/12/2026)

| Đề xuất | Trạng thái |
|---|---|
| 1. Chào mừng còn một màn (chọn vùng), vào thẳng từ đầu tiên; mục tiêu hỏi ở Lộ trình sau 3 từ đã thuộc; bỏ câu hỏi trình độ và tên | Xong |
| 2. Màn "Trước khi mở camera" ở lần dùng camera đầu tiên, máy chỉ hỏi quyền sau khi bấm "Mở camera" | Xong |
| 3. Kết quả ba mức: Đúng, Gần đúng (app thấy đúng từ nhưng chưa chắc), Chưa đúng | Xong |
| 4. Gần đúng có ngay "Tự so với mẫu" và "Tôi đã ký đúng"; app thấy từ khác thì vẫn chờ 2 lần trượt | Xong. Chưa gộp với phần tự so của 3.315 từ trong Từ điển |
| 5. Bỏ khoá từng từ trong chặng; chặng sau vẫn mở bằng bài vượt chặng | Xong, một phần: chưa mở xem video các chặng chưa vượt |

Người đã biết ký không còn được đánh dấu sẵn từ đã thuộc; họ bấm thẳng vào từ muốn tập, hoặc thi vượt chặng.

## 9. Có cần vẽ lại user flow không

**Có, nhưng chỉ ba đoạn. Khung bốn tab giữ nguyên.**

| Đoạn | Vẽ lại? | Lý do |
|---|---|---|
| Mở app → lần ký đúng đầu tiên | **Có** | F1, F2, F5. Đây là đoạn quyết định người học ở lại hay bỏ |
| Vòng ký → chấm → kết quả | **Có** | F3, F4. Luồng hiện tại coi model như luôn đúng; số đo cho thấy không phải vậy |
| Mở khoá chặng và từ | **Có, nhẹ** | F7. Chỉ đổi luật khoá, không đổi màn |
| Bốn tab, Từ điển, Hồ sơ, Cài đặt | Không | Chưa có bằng chứng là chúng gây vướng |
| Tab Luyện tập (7 chế độ) | Chưa | Nghi là quá nhiều lựa chọn, nhưng nên đợi kết quả thử nghiệm ở mục 10 |

Kết luận này dựa trên luồng đang chạy trong mã. Nếu bản vẽ trên Figma khác với mã, cần đối chiếu lại.

## 10. Kế hoạch kiểm chứng

**Mục tiêu:** biến mục 4 và 5 từ giả định thành dữ kiện, và đo E1, E2 trên người thật.

- **Ai:** 5 người, không ai trong nhóm làm app. Nên có 2 phụ huynh hoặc người thân của người Điếc, 2 người nghe học vì công việc hoặc tình nguyện, 1 người Điếc.
- **Thiết bị:** chính máy họ hay dùng. Ghi lại là điện thoại hay laptop, và họ tự đặt máy thế nào.
- **Việc giao (không hướng dẫn):**
  1. Mở app lần đầu và học từ đầu tiên.
  2. Ký ba từ "Chào", "Cảm ơn", "Xin lỗi" trước camera.
  3. Tìm cách ký từ "Mẹ".
  4. Ngày hôm sau: mở lại và ôn.
- **Đo:**
  - thời gian từ lúc mở app đến lần được báo Đúng đầu tiên;
  - số lần thử cho mỗi từ, và số lần người quan sát thấy ký đúng mà app báo chưa đúng;
  - họ có tự lùi ra khi được nhắc không;
  - chỗ họ dừng lại, hỏi, hoặc bỏ.
- **Hỏi sau buổi thử:**
  - Anh chị học ký hiệu để nói chuyện với ai?
  - Người đó ký có giống video trong app không?
  - Lúc app báo chưa đúng, anh chị nghĩ lỗi do mình hay do app?
  - Điều gì sẽ khiến anh chị mở lại app ngày mai?
- **Xong thì:** sửa persona theo người thật, cập nhật mục 5 và 7, rồi mới vẽ luồng mới trên Figma.

## 11. Chưa biết

- Ai thật sự là người dùng chính (P1, P2 hay P3).
- Độ chính xác của app với người lạ ký theo đúng video mẫu.
- Video mẫu của app thuộc vùng ký hiệu nào, và người Điếc ở TP.HCM, Hà Nội có nhận là đúng không.
- Người học cần từ đơn hay câu trước.
