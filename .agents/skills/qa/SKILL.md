---
name: qa
description: Dùng khi tái hiện lỗi, kiểm thử hồi quy, kiểm tra trình duyệt hoặc tải.
---

# Kiểm thử · MetingTask

1. Chọn luồng trong docs/TESTING.md. Ghi đầu vào, kết quả mong đợi và cách nhận biết thất bại.
2. Dùng localhost, dữ liệu mẫu, thiết bị giả. Chỉ dừng dịch vụ tạm do lượt thử tạo.
3. Chạy lại đúng luồng lỗi sau khi sửa. Với tải, ghi riêng số người phát và nhận cùng thời gian thử.
4. Báo đạt, thất bại, chưa thử và lý do. Không đưa token, âm thanh riêng hoặc log thô vào PR.
