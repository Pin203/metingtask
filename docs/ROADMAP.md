# Lộ trình đề xuất

| Ưu tiên | Phạm vi một PR | Điều kiện nghiệm thu |
| --- | --- | --- |
| 1 | Tách bộ phân công thành TypeScript | Hai nhiệm vụ tách riêng đúng hạn. Tên mơ hồ cần xác nhận. Không thay đổi trích dẫn. |
| 2 | Chuyển thẻ công việc sang React | Đổi người hoặc hạn làm mất dấu duyệt cũ. CSV chỉ chứa việc đã duyệt. |
| 3 | Chuyển điều khiển phòng sang React hooks | Không yêu cầu thiết bị sớm hay thu hai lần. Dọn luồng khi thoát. Gọi lại được qua cả hai URL. |
| 4 | Đo tải lại trên Next.js và NestJS | Ghi số kết nối, nguồn phát, số bên nhận, thời gian và lỗi. Tách bài một nguồn phát khỏi bài nhiều nguồn phát. |
| 5 | Thiết kế tài khoản và lưu lịch sử | Xác định quyền xem, thời gian lưu và xóa dữ liệu trước khi thêm PostgreSQL. Kiểm thử cách ly người dùng. |
| 6 | Feedback dành cho development | Có bước xem trước, loại dữ liệu nhạy cảm và xác nhận không có nút trong production. |

Kế hoạch không tự khởi chạy. Chỉ kết nối hệ thống quản lý công việc thật khi có phép riêng. Không thay đổi repo khác.

## Thứ tự triển khai sau #14

1. Sửa phân công theo mẫu và đo tải 10 người cùng phát trên hai nhánh độc lập.
2. Kiểm tra bằng chứng cho đề xuất AI, sau đó chuyển thẻ việc và điều khiển phòng sang React.
3. Siết quyền phòng, đo lại media, thử 60 phút trên nhiều thiết bị trước khi phát hành. Mở rộng dần tới 20, 30, 50 người.
4. Thiết kế quyền và thời hạn lưu trước khi thêm PostgreSQL riêng, Prisma, đăng nhập và lịch sử. Giữ lối vào cho khách.
5. Kiểm thử tiếng Việt với mô hình thật và dữ liệu tổng hợp. Chỉ mô phỏng liên kết Kanban, không truy cập Fullstack.
