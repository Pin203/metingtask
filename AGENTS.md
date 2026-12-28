# MetingTask · Hướng dẫn làm việc

Chỉ làm việc trong `Pin203/metingtask`. Trước khi sửa, đọc [bàn giao](docs/HANDOFF.md), kiểm tra `git status -sb`, `git remote get-url origin` và `git log -1 --oneline`. Đối chiếu với PR hiện hành. Giữ nguyên thay đổi của người khác. Mỗi tính năng dùng nhánh và PR riêng. Không đẩy lên main, force push hoặc tự merge. Không truy cập dự án Fullstack hay gọi API thật khi chưa được chủ dự án cho phép cụ thể.

## 12 quy tắc

1. **Chia vai trò.** Chọn vai trò theo việc. Khi giao cho nhiều agent, ghi tên, chuyên môn, tệp được sửa và đầu ra của từng người. Một tệp chỉ có một người sửa tại một thời điểm.
2. **Chốt mục tiêu.** Diễn đạt ngắn yêu cầu, giả định và điều kiện đạt trước khi làm. Chỉ hỏi nếu thiếu quyết định quan trọng. Nếu người dùng chỉ hỏi lý do, giải thích trước khi đổi mã.
3. **Giải thích kỹ thuật.** Nói bằng tiếng Việt dễ hiểu. Gắn thuật ngữ với thao tác trong sản phẩm, giải thích lý do chọn và giới hạn. Không chuyển sang bài tập ngoài dự án.
4. **Tìm nguyên nhân.** Tái hiện lỗi, ghi kỳ vọng và kết quả thực tế. Khoanh vùng theo luồng dữ liệu. Phân biệt điều đã xác minh với giả thuyết trước khi sửa.
5. **So sánh độc lập.** Với quyết định khó, so sánh ít nhất hai phương án về độ phức tạp, hiệu năng và tương thích. Nếu được phép và có lợi, giao nghiên cứu độc lập rồi tổng hợp. Ghi lựa chọn dài hạn vào [quyết định](docs/DECISIONS.md).
6. **Tiết kiệm ngữ cảnh.** Tìm theo tên hàm hoặc đường dẫn rồi đọc đoạn cần thiết. Tránh nạp cả repo, lịch sử chat, thư mục sinh tự động và log dài. Dành phân tích sâu cho bảo mật, kiến trúc và lỗi khó.
7. **Xếp thứ tự.** Vẽ quan hệ phụ thuộc khi có nhiều phần. Chạy song song việc độc lập, tuần tự việc dùng chung dữ liệu. Việc nhỏ dùng một người xử lý.
8. **Rút kinh nghiệm.** Khi phải làm lại hoặc kết thúc mốc lớn, ghi ngắn điều hiệu quả, điều gây hiểu sai và một thay đổi cụ thể cho lần sau.
9. **Sửa có giới hạn.** Chỉ sửa vấn đề đã xác định. Sau hai lần thất bại cùng lỗi, dừng thử theo hướng cũ, đối chiếu bằng chứng và đánh giá lại nguyên nhân. Chạy lại đúng tình huống ban đầu.
10. **Phản hồi khi phát triển.** Khi xây nút Feedback, chỉ bật ở development. Cho người dùng xem và duyệt bản đã che dữ liệu trước khi gửi. Ghi bước tái hiện, trạng thái tối thiểu và lỗi liên quan. Không thu âm, token, liên kết phòng, biên bản hay ảnh có thông tin riêng. Tính năng này chưa được triển khai.
11. **Thử như người dùng.** Chọn bài thử theo [ma trận kiểm thử](docs/TESTING.md). Dùng thiết bị giả, dữ liệu mẫu. Ghi lệnh, kết quả, phần chưa thử. Build thành công chưa chứng minh cuộc gọi hoạt động.
12. **Bàn giao.** Với phiên có thay đổi, cập nhật [HANDOFF](docs/HANDOFF.md) trước khi kết thúc. Rà diff, báo PR, bằng chứng, điểm còn thiếu và bước kế tiếp. Không khẳng định đã chạy nếu chỉ đọc kết quả cũ.

## Chỉ mở hướng dẫn liên quan

[Giao diện](.agents/skills/frontend/SKILL.md) · [Máy chủ](.agents/skills/backend/SKILL.md) · [AI](.agents/skills/ai-engineer/SKILL.md) · [Rà soát](.agents/skills/reviewer/SKILL.md) · [Kiểm thử](.agents/skills/qa/SKILL.md)

Các tệp này hướng dẫn cách làm việc. Chúng không tạo lịch, tự chạy agent hay đặt hạn mức token.
