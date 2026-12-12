// Kiểu học "Tình huống": đọc một cảnh đời thường rồi chọn ký hiệu hợp nhất trong 4 video.
// Ba lựa chọn sai chọn bằng tay để không có hai đáp án cùng hợp lý. Mọi từ phải nằm trong 100 từ có video mẫu
// (kiểm bằng tests/e2e/situations.unit.ts).
export interface Situation {
  /** Cảnh, viết ngắn để người đọc tiếng Việt chưa thạo vẫn hiểu */
  text: string;
  answer: string;
  wrong: [string, string, string];
}

export const SITUATIONS: Situation[] = [
  { text: "Bà cho bạn quả cam.", answer: "Cảm ơn", wrong: ["Xin lỗi", "Chào", "Xin phép"] },
  { text: "Bạn làm đổ ly nước của mẹ.", answer: "Xin lỗi", wrong: ["Cảm ơn", "Mời vào", "Đồng ý"] },
  { text: "Bạn gặp cô giáo ở cổng trường.", answer: "Chào", wrong: ["Xin lỗi", "Khóc", "Cảm ơn"] },
  { text: "Khách đang đứng ngoài cửa.", answer: "Mời vào", wrong: ["Xin lỗi", "Xuất viện", "Phạt"] },
  { text: "Cả nhà đang ăn, bạn muốn ra ngoài một lát.", answer: "Xin phép", wrong: ["Mời vào", "Cảm ơn", "Chào"] },
  { text: "Em rủ đi chơi. Bạn cũng muốn đi.", answer: "Đồng ý", wrong: ["Xin lỗi", "Ghét", "Khóc"] },
  { text: "Em bé ngã đau, bạn ôm em.", answer: "An ủi", wrong: ["Phạt", "Ăn mừng", "Nói xấu"] },
  { text: "Bạn vừa thi đỗ, cả nhà rất vui.", answer: "Ăn mừng", wrong: ["An ủi", "Lo lắng", "Phạt"] },
  { text: "Lâu rồi bạn chưa gặp bà.", answer: "Nhớ", wrong: ["Ghét", "Ăn mừng", "Nhầm"] },
  { text: "Khuya rồi mà bố chưa về.", answer: "Lo lắng", wrong: ["Ăn mừng", "Thích", "Hâm mộ"] },
  { text: "Bạn đói bụng.", answer: "Ăn", wrong: ["Uống", "Nghỉ ngơi", "Chạy"] },
  { text: "Bạn khát nước.", answer: "Uống", wrong: ["Ăn", "Nghe", "Đi"] },
  { text: "Trán em nóng ran.", answer: "Sốt", wrong: ["Ho", "Đẹp", "Chạy"] },
  { text: "Ngoài đường nhiều khói bụi. Bạn đeo gì?", answer: "Khẩu trang", wrong: ["Xe đạp", "Rau", "Con gấu"] },
  { text: "Em bị ốm nặng. Đưa em đi đâu?", answer: "Bệnh viện", wrong: ["Trường học", "Phía sau", "Xa"] },
  { text: "Buổi sáng, em đeo cặp sách đi đâu?", answer: "Trường học", wrong: ["Bệnh viện", "Nhà", "Phía sau"] },
  { text: "Xe nào phải đạp mới chạy?", answer: "Xe đạp", wrong: ["Xe máy", "Ô tô", "Chạy"] },
  { text: "Đi bộ cả ngày, bạn rất mỏi chân.", answer: "Nghỉ ngơi", wrong: ["Chạy", "Tập luyện", "Đi"] },
  { text: "Mẹ xách túi rất nặng, bạn chạy lại xách cùng.", answer: "Giúp", wrong: ["Phạt", "Ghét", "Nhìn"] },
  { text: "Sáng rồi, đến giờ đi học.", answer: "Thức dậy", wrong: ["Nghỉ ngơi", "Ban đêm", "Khóc"] },
  { text: "Bố làm ký hiệu nhanh quá, bạn chưa hiểu.", answer: "Chậm lại", wrong: ["Chạy", "Đồng ý", "Xa"] },
  { text: "Bạn làm mất chìa khoá.", answer: "Thất lạc", wrong: ["Mua", "Cho", "Đẹp"] },
  { text: "Bạn lạc mẹ trong chợ. Bạn hỏi mẹ ở chỗ nào.", answer: "Đâu", wrong: ["Mua", "Đẹp", "Thích"] },
  { text: "Cuối tuần, cả nhà về quê gặp ông bà.", answer: "Thăm", wrong: ["Phỏng vấn", "Thất lạc", "Phạt"] },
  { text: "Nhà hết gạo, mẹ ra chợ.", answer: "Mua", wrong: ["Cho", "Nghe", "Thất lạc"] },
  { text: "Bạn gọi sai tên người khác.", answer: "Nhầm", wrong: ["Biết", "Đồng ý", "Đẹp"] },
  { text: "Mặt trời ở giữa đỉnh đầu.", answer: "Trưa", wrong: ["Tối", "Chiều", "Ban đêm"] },
  { text: "Hết nắng, đèn đường vừa bật.", answer: "Tối", wrong: ["Trưa", "Ban ngày", "Hôm nay"] },
];
