# Camera nhẹ cho nhiều phòng

Ở sảnh, chọn Camera và Camera nhẹ trước khi tham gia. Với buổi thuyết trình, người nghe bỏ chọn Micro. Người dùng có thể chuyển camera bằng Trước và Sau. Bỏ chọn Ưu tiên âm thanh trong phòng sẽ hiện nhiều người cùng lúc, vẫn giữ cấu hình phát nhẹ đến khi rời phòng.

Ứng dụng đề nghị thiết bị phát 160 × 120, giới hạn 5 khung/giây, một lớp video tối đa 85 kbps thay vì mã hóa nhiều lớp. Độ phân giải thực tế tùy thiết bị. Khi mới vào, mỗi người chỉ nhận một hình từ xa. Chế độ này không tắt micro, không giảm số luồng tiếng và không đổi độ phân giải chia sẻ màn hình. Chữ nhỏ và chuyển động nhanh khó nhìn. Chế độ mặc định không đổi.

## Đo cục bộ

Máy Linux giới hạn 4 CPU chạy cả Chromium và LiveKit. Dùng bài nhiều phòng của #63 với bản ứng dụng trên nhánh perf/camera-lite, sau khi build. Chạy LiveKit trên CPU 1–3 và đặt biến môi trường thử nghiệm như trong hướng dẫn nhiều phòng.

```sh
ISOLATE_RECORDERS=1 CAMERA_LITE=1 ROOMS=5 PEERS=10 PUBLISHERS=2 MEETING_SECONDS=60 taskset -c 0-3 node tests/multi-room.js
```

Trong chế độ này PUBLISHERS là số micro mỗi phòng. Tất cả 50 trang phát camera giả có chuyển động, mỗi trang xem một camera khác trong phòng. Trong 61,45 giây, mỗi trang mã hóa ít nhất 300 khung và giải mã ít nhất 299. Đo được 50 luồng hình và 90 luồng tiếng nhận, 4,48 Mbps tổng dữ liệu RTP nhận, 3,73 CPU và 5,75 GiB bộ nhớ ẩn danh cho cả môi trường. Bản ghi âm 5 phòng giữ được khoảng 96,7–97,2% thời gian ghi. Đủ ngưỡng 90% của bài thử, vẫn có thể thiếu tiếng. Bài thử đối chiếu tín hiệu mẫu theo phòng, không đánh giá độ rõ lời nói.

Đổi PUBLISHERS thành 10 thì hết hạn sau 30 người đã xác nhận vào phòng, LiveKit báo NEGOTIATE_FAILED. Chưa tách được chi phí máy phát tải khỏi máy chủ. Chưa thử 50 người chung một phòng, 50 màn hình cùng hiển thị trên một máy, thiết bị thật hoặc một giờ liên tục.
