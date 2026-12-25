# metingtask

Ứng dụng thu âm cuộc họp và tổng hợp công việc theo người phụ trách. Chỉ ghi âm khi tất cả người tham gia đã đồng ý.

## Phòng video qua LiveKit SFU

Mỗi máy gửi media đến LiveKit. Ứng dụng nhận âm thanh cả phòng và tối đa 8 ô video từ xa mỗi trang. Máy chủ Node quản lý lời mời, chat, giơ tay, quyền chủ phòng và đồng ý ghi âm. Giới hạn ứng dụng là 50 người kể cả chủ phòng. Chưa đo tải với 50 máy.

### Thử trên một máy

Cần Node.js 22 và LiveKit Server cài riêng. Trong terminal đầu chạy `livekit-server --dev --bind 127.0.0.1`. Cấu hình mẫu dưới đây chỉ dành cho máy thử cục bộ. Không dùng khóa dev trên mạng công khai.

```sh
npm install
export LIVEKIT_URL=ws://127.0.0.1:7880
export LIVEKIT_API_KEY=devkey
export LIVEKIT_API_SECRET=secret
npm start
```

Mở http://127.0.0.1:4173/room.html và sao chép liên kết sang cửa sổ thứ hai. Chọn thiết bị trước khi vào phòng. Chia sẻ màn hình sẽ tắt camera của bạn. Bật lại camera sau khi dừng chia sẻ nếu muốn.

### Kiểm tra

- `npm test` kiểm tra logic phòng với socket giả, gồm ngưỡng 50 và 51.
- Giữ LiveKit chạy cục bộ. Trong môi trường có ba biến ở trên, chạy `npx playwright install chromium` rồi `npm run test:browser`. Bài thử tự chạy Node ở cổng tạm và dùng hai Chromium context với camera và micro giả. Kiểm tra nhận audio/video, giơ tay, chat, đồng ý ghi âm, tải file, chuyển biên bản và chuyển quyền.
- Trước khi triển khai cần đo tải lần lượt 8, 20 và 50 người trên nhiều máy. Theo dõi CPU, băng thông SFU, mất gói, thời gian tham gia và việc nhận tiếng khi chuyển trang. Kiểm tra bản ghi khi người dùng tắt mic, rút đồng ý và mất kết nối.

### Giới hạn và quyền riêng tư

Dùng một tiến trình Node. Trạng thái phòng nằm trong RAM. Liên kết là quyền vào phòng, tên do người dùng tự khai. JWT chỉ được cấp cho một phòng với ID do server tạo. Token có thể được dùng lại trong thời hạn hiệu lực. Quy tắc 50 người ở lớp ứng dụng, cần đặt thêm giới hạn phòng trên LiveKit trước khi mở công khai.

LiveKit xử lý media, chưa có mã hóa đầu cuối. Chỉ thử với nhóm tin cậy. Khi tất cả đồng ý, chủ phòng có thể ghi âm trên trình duyệt. Rút đồng ý hay rời phòng sẽ dừng ghi khi ứng dụng nhận sự kiện. Tải file trước khi đóng tab. Thao tác này không ngăn công cụ ghi riêng.

Chọn thêm chat hoặc nhập biên bản rồi mở trang phân việc để tách và duyệt nhiệm vụ. Chưa có phiên âm nhóm tự động hay bản ghi tách từng người.

Để chạy nhiều máy cần HTTPS, reverse proxy WebSocket /signal, PUBLIC_ORIGIN đúng origin HTTPS, LIVEKIT_URL dạng wss truy cập được từ cả trình duyệt và Node, khóa riêng trên server và cấu hình cổng media, TURN theo mạng. Không đưa API secret vào trình duyệt hoặc Git.
