# Đánh giá hai phương án chạy công thức

Áp dụng cho thanh điều khiển dưới khung 3D/2D của trang case CFOP và Beginner. Một "bước" là một nước xoay. Nhóm lặp được tách ra, ví dụ `(R' D' R D)4` thành 16 nước.

- **Phương án 1, từng bước:** các nút Bước trước, Bước sau và Về đầu.
- **Phương án 2, chạy hết:** một nút Chạy hết, đổi thành Dừng khi đang chạy và Chạy tiếp sau khi tạm dừng.

Hai phương án dùng chung track nước (nước đang chạy được tô đậm, nước lỗi tô đỏ), thanh `progress`, dòng trạng thái `aria-live` và cách xử lý lỗi.

## Số đo

Nguồn: [FormulaStage.test.tsx](../src/features/learn/FormulaStage.test.tsx), chạy trong Vitest với happy-dom. Đây **không phải** số đo trên trình duyệt thật. Không đo được thời gian WebGL vì 3D bị mock trong test.

| Chỉ số | Từng bước | Chạy hết |
|---|---|---|
| Số lần nhấn cho 16 nước | 16 | 1 |
| React commit | 1 mỗi lần nhấn | 18 cho 16 nước (16 bước, bắt đầu, kết thúc) |
| Thời gian tới khi hình 2D cập nhật | trung vị 4–6 ms, tối đa 16–28 ms | như cột trái, mỗi nhịp |
| Thời lượng chạy 16 nước | do người dùng quyết định | 10,5 s theo lịch |
| Nhịp mỗi nước | không có | 700 ms, 1000 ms với nước 2, 600 ms khi giảm chuyển động |

Thời gian vẽ 2D nhỏ hơn nhiều so với nhịp chạy tự động 600–1000 ms, nên hình không bị trễ so với track. Hình cũ được giữ tới khi hình mới vẽ xong, nên không bị nháy trắng giữa các bước.

## So sánh trải nghiệm

| Tiêu chí | Từng bước | Chạy hết |
|---|---|---|
| Học công thức mới | Tốt nhất. Người học dừng ở từng nước để nhìn 3D và 2D | Dễ bị trôi qua nước khó |
| Xem tổng thể chuỗi nước | Chậm với công thức dài, ví dụ 16 nhấn | Tốt nhất. Một lần nhấn |
| Kiểm soát | Hoàn toàn, có lùi lại | Có Dừng/Chạy tiếp. Nhấn Bước sau/Bước trước khi đang chạy sẽ dừng và chuyển sang từng bước |
| Thiết bị cảm ứng | Nút 44×44 px, `touch-action: manipulation` để tránh trễ khi nhấn liên tiếp | Một nút, ít thao tác nhất |
| Giảm chuyển động | Đổi hình tức thì, không animate 3D | Nhịp 600 ms, không animate |
| Lỗi | Bước lỗi tô đỏ, dòng trạng thái báo lỗi, lùi hoặc về đầu để thử lại | Tự dừng ở bước lỗi, giống cột trái |

## Kết luận

Giữ cả hai trên cùng một thanh. Từng bước phù hợp khi học nước mới, chạy hết phù hợp khi ôn hoặc xem nhanh. Chi phí render của hai phương án như nhau: mỗi nước 1 commit, nên việc gộp không tốn thêm hiệu năng. Phần còn lại cần kiểm tra trên trình duyệt thật là độ mượt animation 3D trên Safari iOS và Android cấp thấp.
