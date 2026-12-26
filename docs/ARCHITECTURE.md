# Kiến trúc MetingTask

## Khi bạn vào phòng
1. Trình duyệt tải `frontend/room.html`. Khi bạn bấm tham gia, `room.js` xin quyền dùng thiết bị đã chọn.
2. Trình duyệt kết nối WebSocket đến `/signal`. Đây là đường truyền hai chiều để cập nhật danh sách, tin nhắn và trạng thái ghi âm.
3. `backend/hub.js` kiểm tra số người và trạng thái phòng. `backend/server.js` ký vé vào đúng phòng bằng khóa bí mật. Trình duyệt chỉ nhận vé ngắn hạn.
4. LiveKit chuyển âm thanh và hình ảnh giữa các máy. `frontend/subscriptions.js` chọn video cần nhận theo trang.

## Khi bạn tạo công việc
Chủ phòng ghi âm trên trình duyệt khi mọi người đồng ý. Nếu chọn phiên âm, `frontend/voice.js` chuẩn bị WAV rồi gọi Whisper trên máy của người mở trang. Sau khi duyệt, biên bản được chuyển qua sessionStorage sang `frontend/index.html`. Trang này hỗ trợ tách việc theo quy tắc hoặc Ollama và duyệt trước khi đồng bộ.

## Vì sao tách thư mục
Mã trong frontend chạy trên máy người dùng và có thể được xem. Khóa ký phải nằm ở backend. Máy chủ chỉ phục vụ các tệp được liệt kê trong server.js. Dùng chung cổng giúp giữ nguyên liên kết mời và cho phép hai trang dùng chung nguồn dữ liệu của trình duyệt.

Hiện trạng thái phòng nằm trong RAM của một tiến trình Node. Khởi động lại sẽ mất trạng thái. Whisper, Ollama và LiveKit chạy độc lập. Chưa có cơ sở dữ liệu hay dịch vụ AI Python trong repo.

## Cách kiểm tra
Từ thư mục gốc, dùng npm test để kiểm tra quy tắc phòng, chọn luồng và âm thanh. Dùng npm run test:assignees để thử phân công trong trình duyệt. Dùng npm run test:browser với LiveKit theo README để kiểm tra hai thành viên.
