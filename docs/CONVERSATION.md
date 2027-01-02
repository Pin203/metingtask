# Kiểm thử hội thoại có người chen lời

Ưu tiên kịch bản này để đánh giá buổi họp thông thường. Vẫn giữ `tests/load.js` và `tests/multi-room.js` để đo tải khi nhiều nguồn phát liên tục.

## Cách chạy

Dùng Node, Chromium và FFmpeg có bộ lọc flite, libopus. Chạy từ thư mục dự án. Với thử trực tiếp, khởi động LiveKit cục bộ và đặt các biến môi trường theo README. Dùng dữ liệu giả. Mỗi lệnh tải phải chạy riêng.

```sh
npm test
node tests/conversation-remix.js
npm run build
node tests/conversation.js
ROOMS=5 CAMERAS=1 node tests/conversation.js
```

Mặc định một phòng 10 người, chỉ âm thanh. ROOMS từ 1 đến 5, PEERS từ 4 đến 10, MEETING_SECONDS từ 50 đến 3600 và chia hết cho 5. CAMERAS=1 dùng thiết bị giả, đề nghị 160 × 120 và tối đa 5 khung/giây, mỗi người xem một camera từ xa. Một Chromium mỗi phòng, một trang cho mỗi người. Tất cả micro luôn mở. Kiểm tra từng trang nhận các micro còn lại trước khi ghi, chờ đủ xác nhận đồng ý của máy chủ và đo số luồng RTP có byte tăng. Im lặng vẫn có thể truyền gói tin. Không lấy số người đang nói để suy ra số luồng kết nối hay mức giảm CPU.

## Cách đọc kết quả

Trong 60 giây có 12 lượt chính dài 4 giây, mỗi lượt chừa một giây nghỉ. Có 8 câu chen lời, 4 câu nhỏ hơn và 2 câu ngắn hơn, tối đa 4 người nói cùng lúc. Hai giọng tổng hợp tiếng Anh lặp lại câu mẫu. Mỗi micro có một tần số đánh dấu riêng để kiểm tra bản ghi, kể cả khi nhiều người cùng nói. Đây là phép đo tín hiệu, chưa đo độ rõ lời nói, tiếng Việt hay độ chính xác phiên âm.

Bộ đo đếm cửa sổ 50 ms có tín hiệu trong khoảng từ 100 ms trước đến 450 ms sau lượt dự kiến. Cần phát hiện ít nhất 70% thời lượng mỗi lượt. Lượt dưới ngưỡng có thể bị thiếu, quá nhỏ hoặc lệch mốc. Kiểm thử đơn vị cố ý xóa một lượt nói nhỏ trong khi giữ nguyên độ dài tệp.

Bài trực tiếp báo trượt khi nguồn âm chạy dưới 98% mốc tại lần đo đầu, có phòng dừng sớm, thiếu luồng, thiếu lượt theo mốc hoặc bản ghi dưới 90% thời gian thực. Khi thiết bị ảo chậm, bài cho nguồn phát thêm tối đa một phút để lấy dữ liệu chẩn đoán. Không dùng thời gian thêm để thay đổi ngưỡng đạt. Mốc theo đồng hồ trình duyệt chỉ phù hợp các trang trên cùng máy.

Bài ngoại tuyến tạo tệp WebM Opus riêng, ghép bằng scripts/remix.mjs và kiểm tra WAV. Năm bộ tệp được xử lý lần lượt, không mô phỏng kết nối, trễ mạng hoặc thời gian ghi trên máy thật.

## Kết quả trên máy ảo 4 CPU

- Ngoại tuyến đạt 130/130 lượt đánh dấu trong 5 bộ, mỗi bộ 10 tệp 60 giây.
- Trực tiếp 1 phòng 10 người chỉ âm thanh có 10 luồng gửi và 90 luồng nhận. Tại mốc đo 60 giây, đồng hồ nguồn chỉ đạt 41,14–50,15 giây. Sau khi chờ thêm, bản ghi dài 58,92 giây trong 86,26 giây thực tế. 18/26 lượt dưới ngưỡng theo mốc. Không thể quy toàn bộ sai lệch cho ứng dụng vì chính thiết bị giả cũng chạy chậm.
- Trực tiếp 5 phòng × 10 người bật camera, ba lượt đều mở được 50 trang. Lượt đầu bị cập nhật lại ô đồng ý khi có nhiều phản hồi, đồng thời chạy ghép tệp nên không dùng để ước lượng tải. Lượt hai đã bắt đầu ghi, hết hạn khi đợi lại xác nhận ở cuối. Đã sửa để không bấm lại khi phòng đã dừng và giữ kết quả các phòng khác. Lượt cuối trượt ở bước chờ đủ micro trước khi ghi sau 90 giây, có lỗi LiveKit 503 khi loại người tham gia. Chưa xác nhận đủ 50 camera truyền hình liên tục.
