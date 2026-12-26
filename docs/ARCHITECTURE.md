# Kiến trúc MetingTask

## Khi bạn vào phòng
1. Trình duyệt tải `frontend/room.html`. Khi bạn bấm tham gia, `room.js` xin quyền dùng thiết bị đã chọn.
2. Trình duyệt kết nối WebSocket đến `/signal`. Đây là đường truyền hai chiều để cập nhật danh sách, tin nhắn và trạng thái ghi âm.
3. `backend/src/hub.ts` kiểm tra số người và trạng thái phòng. `backend/src/livekit.service.ts` ký vé vào đúng phòng bằng khóa bí mật. Trình duyệt chỉ nhận vé ngắn hạn.
4. LiveKit chuyển âm thanh và hình ảnh giữa các máy. `frontend/subscriptions.js` chọn video cần nhận theo trang.

## Khi bạn tạo công việc
Chủ phòng ghi âm trên trình duyệt khi mọi người đồng ý. Nếu chọn phiên âm, `frontend/voice.js` chuẩn bị WAV rồi gọi Whisper trên máy của người mở trang. Sau khi duyệt, biên bản được chuyển qua sessionStorage sang `frontend/index.html`. Trang này hỗ trợ tách việc theo quy tắc hoặc Ollama và duyệt trước khi đồng bộ.

## Vì sao tách thư mục
Mã trong frontend chạy trên máy người dùng và có thể được xem. Khóa ký phải nằm ở backend. Máy chủ chỉ phục vụ các tệp được liệt kê trong app.controller.ts. Dùng chung cổng giúp giữ nguyên liên kết mời và cho phép hai trang dùng chung nguồn dữ liệu của trình duyệt.

Hiện trạng thái phòng nằm trong RAM của một tiến trình Node. Khởi động lại sẽ mất trạng thái. Whisper, Ollama và LiveKit chạy độc lập. Chưa có cơ sở dữ liệu hay dịch vụ AI Python trong repo.

## Cách kiểm tra
Từ thư mục gốc, dùng npm test để kiểm tra quy tắc phòng, chọn luồng và âm thanh. Dùng npm run test:assignees để thử phân công trong trình duyệt. Dùng npm run test:browser với LiveKit theo README để kiểm tra hai thành viên.

## Màn hình vào phòng dùng React

Mở `frontend/src/Lobby.tsx` trước. React giữ tên và hai lựa chọn thiết bị trong bộ nhớ của trang. Khi tên trống, nút gửi bị khóa. Bỏ chọn cả hai thiết bị cho phép tham gia ở chế độ chỉ nghe và xem.

Khi bấm nút, React gọi `window.meeting.join` trong `frontend/room.js`. Kiểu `JoinOptions` giúp TypeScript kiểm tra phía gọi có truyền tên và hai giá trị bật tắt hay không. Phần JavaScript nhận dữ liệu vẫn cần kiểm thử. Cách nối này giữ nguyên cuộc gọi LiveKit trong khi chuyển giao diện từng phần.

Tailwind chỉ tạo kiểu cho sảnh từ `frontend/src/lobby.css`. Các màn hình cũ tiếp tục dùng CSS hiện có. Vite đóng gói sảnh thành hai tệp trong `frontend/dist/`. Máy chủ Node chỉ phục vụ hai tệp đã đóng gói này cùng danh sách tệp công khai cũ. Thư mục dist có thể tạo lại bằng npm run build nên không lưu vào Git.

Khi giải thích dự án, hãy phân biệt lựa chọn bật micro trên giao diện với lúc trình duyệt thật sự xin quyền. Bài thử trong `tests/browser.js` đếm số lần gọi getUserMedia để kiểm tra điều này.

## Backend NestJS trên Node.js

Khi bạn chạy `npm start`, TypeScript biên dịch mã máy chủ từ `backend/src` vào `backend/dist`. Node.js chạy tệp đã biên dịch. NestJS tạo và kết nối các thành phần đã khai báo trong `app.module.ts`.

| Bạn muốn tìm hiểu | Tệp trong backend/src |
| --- | --- |
| Máy chủ mở cổng nào | main.ts |
| Trình duyệt lấy giao diện từ đâu | app.controller.ts |
| Máy chủ nhận kết nối phòng và phát hiện mất mạng thế nào | meetings.service.ts |
| Ai được ghi âm, ai làm chủ phòng khi có người rời đi | hub.ts |
| Vì sao người dùng chỉ vào được phòng ghi trên vé | livekit.service.ts |

Ví dụ, khi Lan bấm tham gia, trình duyệt mở WebSocket tới `/signal`. MeetingsService kiểm tra địa chỉ trang gửi yêu cầu. Sau đó hub kiểm tra số chỗ và trạng thái ghi âm. Nếu được nhận, LiveKitService ký vé có mã phòng và mã thành viên. Trình duyệt dùng vé này để kết nối LiveKit.

NestJS tự tạo LiveKitService và truyền nó vào hàm khởi tạo của MeetingsService. Cách này gọi là dependency injection. Mã xử lý kết nối không phải tự quản lý khóa ký, và có thể dùng dịch vụ giả khi thử riêng phần quản lý phòng.

Vẫn dùng WebSocket chuẩn để tương thích với trình duyệt và các liên kết cũ. NestJS quản lý vòng đời máy chủ. Khi dừng, ứng dụng hủy bộ đếm kiểm tra kết nối và đóng các socket. Trạng thái phòng vẫn nằm trong bộ nhớ.
