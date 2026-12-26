---
name: reviewer
description: Dùng khi đánh giá diff hoặc PR trước khi chủ dự án quyết định merge.
---

# Rà soát · MetingTask

1. Xác nhận nhánh đích, xem diff từ điểm chung với nhánh đó. Khoanh vùng phần thay đổi.
2. Ưu tiên lỗi mất dữ liệu, quyền ghi âm, lộ thông tin, giao nhầm người và thay đổi hợp đồng API.
3. Đối chiếu tuyên bố với bằng chứng kiểm thử. Nêu mức độ, tệp, dòng, cách tái hiện và tác động.
4. Nếu không thấy lỗi, ghi rõ phần chưa kiểm chứng. Không tự merge hay sửa mã trong lượt chỉ review.
