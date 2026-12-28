# Quyết định kỹ thuật

| Lựa chọn hiện tại | Lý do | Giới hạn và lúc cần xem lại |
| --- | --- | --- |
| Next.js App Router xuất trang tĩnh, NestJS phục vụ cùng cổng | Dùng chung nguồn cho giao diện và WebSocket. Giữ URL mời cũ. | Không có xử lý Next.js theo từng yêu cầu trên máy chủ. Xem lại nếu cần trang động phía server. |
| NestJS trên Node.js và WebSocket chuẩn | Tách cấp vé, quản lý kết nối và phục vụ trang. Giữ giao thức hiện có. | Trạng thái ở RAM chỉ phù hợp một tiến trình. Cần thiết kế đồng bộ khi chạy nhiều máy. |
| LiveKit SFU | Mỗi máy phát lên máy chủ, máy chủ chuyển tiếp tới người nhận. Giảm băng thông tải lên so với kết nối từng cặp. | Máy chủ chịu tải chuyển tiếp. Cần đo lại khi thay đổi số bên phát hoặc chất lượng video. |
| Whisper cục bộ và duyệt trước khi giao | Người dùng quyết định khi nào phiên âm. Tên thành viên giúp nhận dạng tiếng Việt. | Mô hình vẫn nghe sai. Không dùng tên gần giống để tự động gán tài khoản. |
| Bàn giao ngắn và tài liệu tách theo việc | Phiên mới đọc trạng thái hiện tại mà không cần nạp toàn bộ hội thoại. | Phải đối chiếu Git và cập nhật khi đổi luồng. Không đảm bảo mức tiết kiệm token cụ thể. |

Khi thêm quyết định, ghi vấn đề thực tế, phương án đã cân nhắc, lý do chọn, giới hạn và cách kiểm chứng. Phân biệt đề xuất với tính năng đã chạy.

### PostgreSQL cho dữ liệu thử nghiệm

Dùng schema meting riêng và truy vấn tham số hóa qua pg. Prisma 6 và 7 đều gặp HTTP 403 khi tải checksum schema-engine trên máy thử. Không bỏ xác minh. SQL trực tiếp giúp kiểm thử PostgreSQL mà không cần binary này, đổi lại phải tự quản lý thay đổi schema. Xem lại Prisma khi có thể kiểm tra nguồn tải. Không dùng chung dữ liệu với hệ thống khác.
