# metingtask

Ứng dụng thu âm cuộc họp và tổng hợp công việc theo người phụ trách. Chỉ ghi âm khi tất cả người tham gia đã đồng ý.

## Phòng video thử nghiệm

Dùng Node.js 20 trở lên. Chạy `npm install` rồi `npm start`. Mở http://127.0.0.1:4173/room.html trong hai cửa sổ bằng cùng liên kết mời. Mỗi người chọn thiết bị trước khi vào phòng.

- Giới hạn 6 người. Ai có liên kết đều có thể vào nếu còn chỗ và chưa ghi. Tên do người tham gia tự khai. Chỉ thử với nhóm tin cậy.
- Khi mọi người đồng ý, chủ phòng có thể ghi âm nhóm. Rút đồng ý hoặc rời phòng sẽ dừng ghi. Tải bản ghi trước khi đóng tab. Tính năng này không ngăn người khác ghi bằng công cụ riêng.
- Chọn thêm tin nhắn vào biên bản hoặc nhập nội dung nghe được. Mở trang phân việc để dùng quy tắc hay AI và duyệt kết quả. Chưa tự chuyển bản ghi nhóm thành văn bản. Kiểm tra người phụ trách, đặc biệt khi trùng tên.
- Máy chủ giữ trạng thái phòng trong bộ nhớ và chuyển tiếp chat cùng tín hiệu WebRTC. Media truyền trực tiếp giữa các máy, có thể lộ IP cho người cùng phòng. Chưa cấu hình STUN/TURN nên có thể không gọi được giữa các mạng khác nhau.
- Để thử trên nhiều máy cần HTTPS, reverse proxy hỗ trợ WebSocket /signal và PUBLIC_ORIGIN trùng origin HTTPS, không có dấu / cuối. Chưa có đăng nhập hay cấu hình triển khai công khai.

## Kiểm thử

Chạy `npm test` để kiểm tra quy tắc phòng. Sau `npx playwright install chromium`, chạy `npm run test:browser`. Bài thử tự mở server localhost cổng ngẫu nhiên và hai phiên Chromium với camera và micro giả lập. Không cần dùng API quản lý công việc.
