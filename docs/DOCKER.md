### Docker cho ứng dụng họp

Dùng Docker BuildKit và chạy `docker build -t metingtask:local .`. Nếu đã có bộ nhớ đệm npm riêng cho dự án, thêm `--build-context npmcache=/duong/dan/cache` trước dấu chấm. Chỉ dùng builder tin cậy. Không đưa khóa vào ảnh.

Tạo tệp biến môi trường bên ngoài thư mục dự án, chỉ cho chủ máy đọc. Đặt LIVEKIT_URL (wss), LIVEKIT_API_KEY, LIVEKIT_API_SECRET và PUBLIC_ORIGIN (https, không có dấu / cuối). Chạy sau proxy HTTPS có chuyển tiếp WebSocket /signal.

```sh
docker run --name metingtask --read-only --cap-drop ALL --security-opt no-new-privileges \
  --env-file "$HOME/metingtask.env" -p 127.0.0.1:4173:4173 metingtask:local
```

Kiểm tra `docker inspect -f '{{.State.Health.Status}}' metingtask` và GET /health. Kiểm tra này chỉ xác nhận ứng dụng HTTP trả lời. LiveKit chạy riêng và cần thử cả gọi hai chiều. Không đưa máy chủ vào chế độ ngủ khi còn phiên họp. Trạng thái phòng nằm trong RAM nên khởi động lại làm mất phòng. Cấu hình một bản ứng dụng cho đến khi có trạng thái chia sẻ. Chưa bao gồm cơ sở dữ liệu trên nhánh tài khoản, máy AI hay dịch vụ gửi email.
