// Những từ mà động tác cần CẢ HAI TAY. Xem bằng mắt từng video trong public/samples (12/12/2026).
// Từ chỉ làm một tay còn tay kia để yên trước bụng ("Chào", "Mua", "Khóc"…) và từ khó phân định
// ("Ăn", "Ăn mừng", "Cho", "Lây bệnh", "Virus"…) cố ý không đưa vào: nhắc oan còn tệ hơn không nhắc.
const WORDS = new Set([
  "An ủi", "Bàn tay", "Ban ngày", "Ban đêm", "Bạn thân", "Bế mạc", "Bệnh nhân", "Bệnh viện",
  "Cám dỗ", "Cần", "Chân", "Chấp nhận", "Chạy", "Chậm lại", "Chiều", "Con gấu", "Có thể", "Cơ thể", "Cứu", "Cách ly",
  "Dễ", "Giúp", "Hâm mộ", "Hôm nay", "Hy sinh", "Khẩu trang", "Khu cách ly", "Mời vào",
  "Nặng", "Ngón tay", "Nhà", "Nhớ", "Ô tô", "Phạt", "Phục hồi", "Rau", "Rẽ phải", "Rẽ trái",
  "San sẻ", "Tập luyện", "Thất lạc", "Thăm", "Thức ăn", "Trưa", "Trường học",
  "Ủng hộ", "Vâng lời", "Xa", "Xe máy", "Xe đạp", "Xin lỗi", "Xin phép", "Xuất viện",
]);

export const needsTwoHands = (word?: string): boolean => !!word && WORDS.has(word);
