---
name: backend
description: Dùng khi thay đổi NestJS, quản lý phòng, quyền ghi âm hoặc vé LiveKit.
---

# Máy chủ · MetingTask

1. Theo dõi từ backend/src/main.ts đến meetings.service.ts, hub.ts hoặc livekit.service.ts theo lỗi.
2. Giữ kiểm tra nguồn WebSocket và quyền chủ phòng. Không đưa khóa ký vào frontend hay log.
3. Kiểm tra cách ly phòng, rút đồng ý và chuyển chủ. Phân biệt người đã rời với lỗi dịch vụ.
4. Chạy npm test và thêm kiểm thử trình duyệt nếu thay giao thức.
