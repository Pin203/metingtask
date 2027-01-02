# Nghe chọn lọc cho buổi thuyết trình

Khách có thể chọn **Chỉ nghe chủ phòng** ở sảnh. Trong phòng, dùng mục **Nghe** để chuyển sang một người khác hoặc **Cả phòng**. Khi người được chọn rời phòng, ứng dụng chuyển về chủ phòng. Nếu khách được chuyển quyền chủ phòng, ứng dụng nhận lại tất cả micro. Người có tên trùng nhau có thể khó phân biệt, nên dùng tên hiển thị khác nhau.

Đây là lựa chọn phát lại trên máy khách. Nó không tắt micro của bạn, không ngăn người khác nghe và không thay đổi yêu cầu đồng ý ghi âm. Khách sẽ bỏ lỡ lời những người không được chọn. Hãy dùng chế độ mặc định khi cần thảo luận tự do.

Với 5 phòng × 10 người cùng mở micro, mỗi chủ phòng nhận 9 luồng, mỗi khách có thể chọn chỉ nghe 1 luồng. Tổng cộng 90 thay vì 450 luồng nhận. Chưa đo được mức giảm CPU tương ứng.

## Thử riêng đường âm thanh

Sau khi build, cấu hình Chromium và LiveKit cục bộ như README. Chạy từ thư mục gốc bằng `node tests/sdk-audio.js`. Dùng thiết bị giả, không bật camera. Bài này có thể dùng hết CPU. Năm trang chủ phòng dùng giao diện ứng dụng. Mỗi phòng có thêm một trang chạy chín kết nối LiveKit SDK. Các khách dùng bản sao cùng một tín hiệu micro giả trong phòng và chỉ nhận tiếng chủ phòng. Bài này không kiểm tra 50 giao diện độc lập hay độ rõ của 50 giọng khác nhau.

Đợi toàn bộ khách kết nối trước khi phát từng nhóm năm micro. So sánh bộ đếm byte RTP trong 60 giây, kiểm tra tệp có tín hiệu và thời lượng ít nhất 90% theo đồng hồ từng máy ghi. Dữ liệu đi qua mạng không chứng minh tất cả lời nói đã được lưu.

Trên máy thử dùng chung giới hạn 4 CPU, lượt đo kết hợp #62–65 và thay đổi này có 50 nguồn gửi và 90 luồng nhận. Năm tệp dài 35,22–37,74 giây trong khoảng ghi thực tế 73,37–76,17 giây. Cả năm đều trượt. Một lượt tách CPU riêng cho máy ghi gặp lỗi kết nối khi dừng. Bài 50 camera và micro dùng giao diện đầy đủ hết hạn sau 25 người, lượt thử giảm tiến trình trình duyệt sau 35. Máy ảo có thời gian chờ CPU cao. Không suy ra giới hạn máy chủ từ số người này. Cần tách riêng máy ghi, LiveKit và máy tạo tải để đo tiếp.
