# Rubik Academy — thiết kế và hợp đồng Phase 1

## 1. PRD và phạm vi
Mục tiêu dài hạn: học từ Foundation tới giải lần đầu, speedsolving và nhiều phương pháp. Bản nâng cấp này là **lát cắt Phase 1**, không phải hoàn thành bảy phase. Thành công: người dùng đọc bài Foundation, làm kiểm tra thực, nhận phản hồi, quay lại sau refresh và tiếp tục đúng bài. Không suy luận tốc độ từ kiến thức; không gọi việc mở bài là thành thạo.

Audit: React 19/TypeScript/Vite; React Router; Dexie 4 với bốn bảng version 1; backup v2 có preferences; cubing.js; shared Button và theme tokens, Be Vietnam Pro. Đã có hướng dẫn Beginner, ký hiệu, thư viện F2L/OLL/PLL 119 record và Trainer. Record count không chứng minh độc lập case hay thuật toán đúng. Không thay Timer/Stats. Cube exercise và sửa Trainer/case được triển khai độc lập.

## 2. Feature breakdown
Có trong lát cắt: dashboard tiếng Việt, tiếp tục học từ IndexedDB, curriculum có phiên bản, prerequisite DAG và danh sách mở tự do, bốn bài Foundation có mục tiêu/giải thích/lỗi/quiz, lưu draft và lần đánh giá, rubric toàn bộ câu đúng, bài tập cube tùy chọn, CFOP roadmap, so sánh CFOP/Roux/ZZ/Petrus, liên kết Beginner/ký hiệu/thư viện, backup v3.
Chưa có: placement test, full beginner solver đã xác minh, đào tạo đầy đủ Roux/ZZ/Petrus, FSRS, coach, nhận diện tự động, smart-cube academy, chứng nhận mastery, dữ liệu thời lượng học. Không tạo nút vô hiệu cho những tính năng này.

## 3. Information Architecture
`/learn`: tổng quan; `/learn/roadmap`: kiến thức và prerequisite; `/learn/lesson/:lessonId`: lesson player; `/learn/methods`: so sánh và roadmap. Giữ `/learn/beginner`, `/learn/notation`, `/learn/f2l`, `/learn/oll`, `/learn/pll`, `/learn/:set/:caseId`, `/trainer`.

## 4. User flows
Mở Academy → tải tiến độ (hiển thị loading/error) → tiếp tục draft gần nhất hoặc bài đủ prerequisite đầu tiên → đọc mục tiêu/nguyên lý/lỗi → chọn câu trả lời (lưu ngay) → nộp → lưu assessment và progress trong cùng transaction → sai: phản hồi và học lại; đúng hết: đạt kiểm tra kiến thức → bài kế tiếp. Lỗi ghi: thông báo chưa lưu, cho thử lại; không tuyên bố hoàn thành. Có thể mở mọi bài bất chấp prerequisite. Refresh phục hồi draft/kết quả đã lưu. Backup tải toàn bộ bảng; restore validate trước transaction replace.

## 5. Knowledge graph
Puzzle 333 → đường Foundation dùng chung → stage cơ sở → bài cấu tạo → kỹ năng nhận diện piece; bài ký hiệu phụ thuộc cấu tạo → bài inverse/trigger phụ thuộc ký hiệu → bài bảo toàn phụ thuộc inverse. Skill ID và lesson ID ổn định, không lấy tên hiển thị làm khóa. Beginner/CFOP/Roux/ZZ/Petrus dùng chung Foundation. Edge orientation và blockbuilding sẽ là skill liên phương pháp, phải ghi hệ quy chiếu riêng khi mở rộng. Dependency là khuyến nghị, không khóa đọc. Unit test kiểm tra ID, tham chiếu và cycle.

## 6. Learning roadmap và coverage
Foundation → Beginner 7 bước có điều kiện → CFOP Cross → intuitive F2L → 2-look OLL → 2-look PLL → full PLL/full OLL → tối ưu. Foundation và CFOP khởi đầu (Cross → nhận diện cặp/slot → F2L trực quan) có kiểm tra kiến thức/lưu tiến độ. Bộ đếm Foundation vẫn có mẫu số 4; CFOP khởi đầu có bộ đếm riêng mẫu số 3. Đạt quiz không xác minh kỹ năng trên cube thực. Beginner đã sửa thủ tục và có fixture cube độc lập cho các ví dụ, nhưng chưa là bộ giải toàn tình huống đã xác minh hoặc khóa có đánh giá thực hành. CFOP có thư viện và nội dung tổng quan, không được gọi complete course.

## 7–8. Methods / stage / chapter / lesson catalog
- Foundation (dùng chung, nội dung thực): Cấu tạo / piece-face-layer; Ký hiệu / face-prime-double; Chuỗi nước / inverse và trigger; Bảo toàn / layer và vị trí-hướng.
- Beginner: White Cross → first-layer corners → middle edges → yellow cross → yellow-edge permutation → corner permutation → corner orientation. Giữ nguyên bảy anchor ID; `yellow-edges-permute` hiển thị bước 5, `yellow-corners-permute` bước 6, `yellow-corners-orient` bước 7. Chuỗi `U R U' L' U R' U' L` giữ UFR, xoắn ba góc khác nên phải dùng trước hướng góc. Bỏ Sune/Anti-Sune thiếu nhận diện và các shortcut cross/góc không đủ điều kiện; bước cuối dùng quy trình trigger `R' D' R D`, giữ grip F, chỉ chuyển góc bằng U, hoàn tất D và khôi phục alignment cuối. Tầng dưới chỉ được khôi phục ở cuối toàn quy trình.
- Mỗi ví dụ Beginner có ID ổn định, grip, tiền điều kiện, target, preservation, nhận diện/dừng và setup demo có `setupAnchor: start`. Cube thêm `x2` trước setup để đổi mặc định cubing trắng-U thành trắng-D/vàng-U; chọn ví dụ đưa về case ban đầu rồi người học nhấn Play. Setup không được dùng làm bằng chứng độc lập. `fixed-fixture` chỉ chỉ bằng chứng trạng thái mẫu, không nhãn verified toàn catalog. Không thêm progress/schema/backup cho Beginner.
- CFOP khởi đầu: `cfop-cross` v1 (bốn cạnh đúng ô/hướng và khớp tâm bên), `cfop-f2l-pairs` v1 (đúng góc–cạnh và target slot), `cfop-f2l-intuitive` v1 (phân loại đầu vào, ghép khi cần rồi chèn, bảo toàn Cross/slot đã giải). Mỗi bài có mục tiêu, giải thích, bước tự luyện/tự kiểm, lỗi thường gặp, bốn câu quiz có phản hồi và tóm tắt. Không có demo cube hay trigger R/U dùng chung; bài trực quan là quy trình có điều kiện, chưa bao phủ mọi case bằng chuỗi nước cụ thể.
- Registry giữ nguyên `FOUNDATION` với đúng bốn ID/version/nội dung; thêm `CFOP_STARTER`, registry tổng `ACADEMY_LESSONS` và metadata nhóm tối thiểu. DAG: preservation → cfop-cross → cfop-f2l-pairs → cfop-f2l-intuitive; chỉ khuyến nghị, không khóa đọc. Resolver/recommendation dùng tất cả bài; draft CFOP hiện hành được tiếp tục, hoàn tất Foundation đề xuất Cross. Lesson player có ordinal theo nhóm, sidebar hai nhóm, CTA liên nhóm và CTA cuối nhóm không tự tuyên bố đã đạt.
- Route bài học vẫn là `/learn/lesson/:lessonId`; `/learn/f2l` và route case vẫn là thư viện. Home có khám phá CFOP, resume, hai bộ đếm và resolver tên assessment toàn registry; Roadmap có tiên quyết liên nhóm; Methods tách link bài hiện có khỏi roadmap tương lai. OLL/PLL 2-look/full, F2L algorithmic và tối ưu vẫn chưa có lesson đánh giá; không tạo lesson rỗng. Không đổi DB/type/backup version (vẫn backup v3). Validation current CFOP tra theo lesson ID/version và chấm lại; historical/future/retired giữ nguyên theo hợp đồng mục 10.
- Roux (chỉ overview): first block → second block → CMLL → LSE (EO, UL/UR, last four edges). Chương blockbuilding và CMLL/LSE chưa triển khai.
- ZZ (chỉ overview): classic EOLine hoặc EOCross → F2L/blockbuilding → last layer. Chưa triển khai lesson EO theo hệ quy chiếu.
- Petrus (chỉ overview): 2×2×2 → 2×2×3 → EO → F2L → orient corners → permute last layer. Chưa triển khai bài học.
- Các phương pháp khác và multi-puzzle: chỉ roadmap tương lai, không hiển thị là khóa sẵn có.

## 9. Algorithm set catalog
Hiện có F2L 41, OLL 57, PLL 21 record. Không suy ra verified từ số record hoặc alg × inverse. Tương lai: CMLL 42, COLL 40, ZBLL 493 theo taxonomy phổ biến gồm PLL; những bộ này chưa có dữ liệu trong Academy. Trước import bên ngoài phải xem giấy phép và attribution; không sao chép dataset mới trong lát cắt. Tham khảo khái niệm: WCA notation (https://www.worldcubeassociation.org/regulations/#article-12-notation), Speedsolving Wiki (https://www.speedsolving.com/wiki/index.php/), J Perm (https://jperm.net/). Không tuyên bố đã đối chiếu toàn bộ dataset với các nguồn này.

## 10. Database schema
Dexie version 2 additive, giữ nguyên bốn bảng cũ. `academyProgress`: lessonId PK, contentVersion, status learning/passed, answers map question ID → option index, updatedAt. `academyAssessments`: id PK, lessonId, contentVersion, answers, score, total, passed, createdAt. Một lần nộp là một assessment bất biến. `passed` chỉ là kiểm tra lý thuyết, không mastery. Nội dung curriculum trong module TypeScript có version độc lập; phiên bản thay đổi làm kiểm tra cũ cần học lại mà vẫn giữ lịch sử. Future schema: puzzle/method/variant/path/stage/chapter/skill, lesson-skill many-to-many, case-alg mapping, content source/version/validation result, practice attempts và review schedule; chưa tạo bảng trống cho các phase sau.

Backup v3 chứa bảng Academy; đọc v1/v2 như trước, không yêu cầu chúng có dữ liệu mới. Validate shape, ID, version, timestamp, status, answer bounds/schema, score và result consistency, duplicates trước replace. Old backup replace đặt bảng Academy về rỗng, merge giữ tiến độ không có trong file. Transaction bảo vệ tất cả bảng. Preferences chỉ áp dụng sau thành công. Bản ghi khác content version (cũ hoặc tương lai) và lesson ID đã gỡ/chưa biết được giữ nguyên sau kiểm tra cấu trúc an toàn: ID không rỗng, version/index/score/total là số nguyên an toàn hợp lệ, timestamp hữu hạn trong miền Date, status/answers đúng kiểu và kết quả nhất quán. Chỉ kiểm tra question ID/option bounds và chấm lại khi có đúng lesson ID cùng content version. Không có đáp án lưu trữ cho curriculum khác phiên bản nên không xác minh được tính đúng của điểm lịch sử, không tự tạo câu trả lời hay chuyển completion sang nội dung hiện hành. Bộ đếm hoàn thành và prerequisite chỉ nhận bài hiện có đúng phiên bản.

## 11–12. System/component architecture
Curriculum data và pure assessment/recommendation functions → persistence repository (Dexie transaction) → hook tải/ghi/error → Dashboard/Roadmap/Lesson/Methods. LessonCubeExercise độc lập sử dụng cubing KPattern, không dùng việc hoàn thành cube làm điểm cho quiz lý thuyết. Dùng lại LearnNav, shared Button, cubing renderer hiện có. Không thêm dependency. Không sửa timer/trainer/case thuộc phạm vi agent khác.

## 13. UI/UX
Editorial, typography phân cấp, nền surface/token sẵn có, accent tiết chế, không dashboard giả với metric giả. Desktop: hero tiếp tục học + panel tiến độ, grid library; lesson: sidebar chapter và nội dung chính. Mobile xếp một cột, navigation cuộn ngang, radio có label và fieldset, focus-visible rõ, status/error live region, reduced motion. Nhãn tiếng Việt và giữ thuật ngữ kỹ thuật tiếng Anh. Roadmap dạng danh sách dependency dễ dùng, chưa có zoom/pan graph. Không claim localization toàn ứng dụng.

## 14. API
Không cần backend/API: local-first IndexedDB, không đăng nhập hoặc gửi dữ liệu đi. Browser profile khác không đồng bộ; backup là phương thức chuyển dữ liệu.

## 15. Validation
Kiểm tra DAG, prerequisite tồn tại, question ID/options/answer hợp lệ. Grade chỉ được xác minh từ curriculum khi khớp chính xác lesson ID/version; bản ghi lịch sử không có curriculum tương ứng chỉ được kiểm tra cấu trúc và giữ nguyên, không công nhận cho completion hiện hành. Reject bản backup Academy thiếu hoặc sai schema trước xóa dữ liệu. Không gắn Verified cho case chỉ bằng kiểm tra nghịch đảo; nâng cấp validation theo independent target/preservation là việc riêng. Tách theory quiz, virtual state proof và physical self-report.

## 16. Testing
Unit: DAG, câu trả lời thiếu/sai/đúng, recommendation/version; persistence: draft, transaction pass/fail, resume và lỗi ghi; backup: v1/v2/v3, roundtrip, reject invalid trước clear. TypeScript build và targeted Vitest. Beginner có fixture piece/orientation cố định cho target và preservation từng ví dụ, positive/negative grip (line ngang/dọc, UFR/UBR, alignment sai), 3 hướng góc trắng ở UFR, 8 mẫu hướng cạnh U hợp lệ, 24 hoán vị cạnh U có parity góc tương ứng, 12 hoán vị góc U chẵn và 27 phân bố xoắn góc đúng nhà. Các miền hữu hạn này không chứng minh toàn bộ quy trình từ scramble bất kỳ; daisy/trapped-piece vẫn cần quan sát trực quan. Test setup demo là kiểm tra trình diễn riêng, không dùng inverse làm bằng chứng. Beginner UI test đổi setup/algorithm, anchor start, Play/Reset, coverage, liên kết và bảy anchor. Cube Foundation do agent cube phụ trách. E2E browser, mobile/contrast/keyboard và migration trên IndexedDB thật cần nghiệm thu thủ công nếu chưa có browser runner; không công bố đã test nếu chưa chạy.

## 17. Phased implementation roadmap
1. Core Foundation: lát cắt này; beginner còn cần audit đầy đủ; không tuyên bố trọn phase complete.
2. Complete CFOP: independent case verification + lesson cross/intuitive/2-look/full.
3. Training: state-goal grading, recognition/execution/step/full solve; tích hợp Timer thay vì viết lại.
4. Intelligent learning: skill graph mở rộng, FSRS/coach dựa dữ liệu đo được.
5. Additional methods: Roux/ZZ/Petrus trước, comparison overview đã có sớm.
6. Advanced: validated sets, smart cube adapter, reconstruction.
7. Multi-puzzle: schema/state constraints riêng từng puzzle.

## 18. Acceptance criteria cho lát cắt
- Mọi route cũ vẫn tồn tại; Timer/Stats không đổi.
- Bốn bài Foundation có nội dung thực và rubric; sai không hoàn thành.
- Draft, assessment và content version lưu IndexedDB, refresh tiếp tục được.
- Lỗi đọc/ghi có thông báo và retry; trạng thái completion chỉ sau transaction thành công.
- Prerequisite hiển thị nhưng không khóa đọc; kiến thức khác tốc độ.
- Method comparison có nội dung và coverage trung thực; library liên kết tới dữ liệu thật.
- Backup v3 chứa bảng mới và đọc v1/v2; malformed Academy record không làm mất dữ liệu.
- Không fake mastery/verified/thời lượng; Beginner có cảnh báo giới hạn.
- TypeScript và targeted tests được chạy và báo kết quả thực tế, gaps được ghi rõ trong bàn giao.
