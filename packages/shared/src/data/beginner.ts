export interface BeginnerAlg {
  id: string
  name: string
  alg: string
  when: string
  grip: string
  precondition: string
  target: string
  preservation: string
  stop: string
  demo: { setupAlg: string; setupAnchor: 'start'; note: string }
  evidence: 'fixed-fixture' | 'demonstration-only'
}

export interface BeginnerStep {
  id: string
  step: number
  title: string
  goal: string
  description: string
  points: string[]
  algs: BeginnerAlg[]
  tips?: string[]
}

// cubing's default color scheme has white U; rotate the solved cube before case setup.
export const BEGINNER_DEMO_GRIP = 'x2'

export const BEGINNER_COVERAGE = 'Hướng dẫn 7 bước với ví dụ có điều kiện. Các fixture độc lập chỉ kiểm tra trạng thái mẫu và phần cần bảo toàn; không chứng nhận toàn bộ tình huống, không phải bộ giải tự động hay kiểm tra thành thạo.'

export const BEGINNER_STEPS: BeginnerStep[] = [
  {
    id: 'white-cross', step: 1, title: 'White Cross',
    goal: 'Bốn cạnh trắng ở D, màu bên khớp cả bốn tâm.',
    description: 'Giữ tâm trắng ở D, vàng ở U. Làm daisy quanh tâm vàng bằng trực quan: đưa từng cạnh trắng lên U với trắng hướng U, tránh các cánh đã có. Nếu vị trí U cần dùng đã có cánh, xoay U để dọn chỗ trước.',
    points: [
      'Cạnh có hai màu. Không nhầm góc ba màu với cạnh. Khi nâng một cạnh, theo dõi cả hai sticker; không có một chuỗi ngắn dùng được cho mọi vị trí.',
      'Khi daisy đủ bốn cánh, xoay U để màu bên của một cánh khớp tâm bên. Giữ mặt đó ở F rồi F2 đưa cạnh về D. Lặp cho các cánh còn lại.',
      'Dừng khi trắng hướng D và màu bên của DF, DR, DB, DL đều khớp tâm. Chỉ có dấu cộng trắng là chưa đủ.',
    ],
    algs: [{
      id: 'cross-front-half-turn', name: 'Hạ cánh daisy ở UF', alg: 'F2',
      when: 'Cạnh trắng ở UF, trắng hướng U, màu còn lại khớp tâm F.',
      grip: 'Trắng D, vàng U; tâm cùng màu bên của cạnh ở F.',
      precondition: 'UF là cạnh trắng–F và trắng hướng U; chưa có cạnh đúng ở DF.',
      target: 'Cạnh trắng–F về DF đúng hướng.',
      preservation: 'Các cạnh đúng ở DR, DB, DL không đổi; không hứa giữ góc hoặc tầng hai.',
      stop: 'Một F2; kiểm tra DF trước khi chọn cánh tiếp theo.',
      demo: { setupAlg: 'F2', setupAnchor: 'start', note: 'Ví dụ một cánh UF; không phải toàn bộ quá trình tạo daisy.' }, evidence: 'fixed-fixture',
    }],
  },
  {
    id: 'white-corners', step: 2, title: 'First Layer Corners',
    goal: 'Bốn góc trắng về đúng vị trí và hướng; tầng một khớp tâm.',
    description: 'Giữ trắng D. Đọc hai màu bên của góc trắng để tìm nhà của nó. Xoay cả cube quanh trục đứng để nhà ở DFR, rồi dùng U đưa góc tới UFR. Không đổi mặt trắng lên trên.',
    points: [
      "Tại UFR, lặp trọn R U R' U' cho đến khi góc về DFR với trắng ở D (tối đa 5 trigger cho một góc đang ở UFR). Không dừng giữa trigger, kể cả khi thoáng thấy trắng ở D.",
      "Nếu góc trắng nằm sai hoặc xoắn trong D: giữ slot đó ở DFR, làm một trigger để đưa nó lên U; sau đó xác định lại nhà và đặt ở UFR. Không dùng quy tắc này vào slot đã đúng.",
      'Dừng bước khi toàn bộ tầng một khớp màu tâm, không chỉ mặt trắng.',
    ],
    algs: [{
      id: 'corner-right-trigger', name: 'Trigger góc tại UFR / DFR', alg: "R U R' U'",
      when: 'Góc cần chèn ở UFR phía trên nhà DFR; lặp nguyên trigger và kiểm tra lại.',
      grip: 'Trắng D; nhà của góc tại DFR, góc cần chèn tại UFR.',
      precondition: 'Cross đúng, ba góc D khác đúng. Demo là lần lặp cuối của một lần chèn.',
      target: 'Demo chèn góc trắng vào DFR; các hướng khác cần thêm trigger.',
      preservation: 'Cross và ba góc D ngoài DFR giữ nguyên sau mỗi trigger; tầng hai có thể thay đổi.',
      stop: 'Sau mỗi trigger: góc DFR đúng cả ba màu thì dừng, không lặp tiếp.',
      demo: { setupAlg: "U R U' R'", setupAnchor: 'start', note: 'Một góc UFR đã sẵn sàng cho trigger cuối; không đại diện mọi hướng góc.' }, evidence: 'fixed-fixture',
    }],
  },
  {
    id: 'second-layer', step: 3, title: 'Second Layer Edges',
    goal: 'Hai tầng dưới đúng cả vị trí và hướng.',
    description: 'Tìm cạnh ở U không có vàng. Xoay U cho sticker bên khớp tâm F ở UF. Sticker ở U cho biết cạnh thuộc slot phải FR hay trái FL.',
    points: [
      'Giữ trắng D. Phải: màu trên UF khớp tâm R; trái: màu trên UF khớp tâm L. Không chọn theo chiều sticker trắng (cạnh này không có trắng).',
      'Nếu không còn cạnh phù hợp ở U nhưng tầng hai chưa xong: đặt slot sai ở FR, chạy công thức phải để đẩy cạnh sai lên U. Cạnh vàng ở UF có thể được dùng làm cạnh thay thế, rồi nhận diện lại từ đầu.',
      'Dừng khi cả bốn cạnh tầng hai khớp hai tâm và tầng một vẫn đúng.',
    ],
    algs: [
      {
        id: 'middle-right', name: 'Chèn cạnh UF sang FR', alg: "U R U' R' U' F' U F",
        when: 'Sticker trước ở UF khớp F, sticker trên khớp R.',
        grip: 'Trắng D; cạnh cần chèn tại UF; nhà FR.', precondition: 'Tầng một đúng; ba cạnh tầng hai ngoài FR đúng.',
        target: 'Cạnh UF vào FR đúng hai màu.', preservation: 'Tầng một và ba slot tầng hai ngoài FR giữ nguyên.', stop: 'Một chuỗi rồi kiểm tra FR; nhận diện lại cạnh kế tiếp.',
        demo: { setupAlg: "F' U' F U R U R' U'", setupAnchor: 'start', note: 'Một cạnh FR nằm tại UF, ba slot còn lại đúng.' }, evidence: 'fixed-fixture',
      },
      {
        id: 'middle-left', name: 'Chèn cạnh UF sang FL', alg: "U' L' U L U F U' F'",
        when: 'Sticker trước ở UF khớp F, sticker trên khớp L.',
        grip: 'Trắng D; cạnh cần chèn tại UF; nhà FL.', precondition: 'Tầng một đúng; ba cạnh tầng hai ngoài FL đúng.',
        target: 'Cạnh UF vào FL đúng hai màu.', preservation: 'Tầng một và ba slot tầng hai ngoài FL giữ nguyên.', stop: 'Một chuỗi rồi kiểm tra FL; nhận diện lại cạnh kế tiếp.',
        demo: { setupAlg: "F U F' U' L' U' L U", setupAnchor: 'start', note: 'Một cạnh FL nằm tại UF, ba slot còn lại đúng.' }, evidence: 'fixed-fixture',
      },
    ],
  },
  {
    id: 'yellow-cross', step: 4, title: 'Yellow Cross', goal: 'Bốn sticker cạnh vàng hướng U; chưa cần khớp màu bên.',
    description: "Chỉ đếm cạnh vàng trên U, bỏ qua góc: dot (0), L (2 kề), line (2 đối), cross (4). Dùng F R U R' U' F' và nhận diện lại sau mỗi lần.",
    points: [
      'Line: hai cạnh vàng tại UL và UR (ngang trái–phải khi nhìn từ trên). L: hai cạnh vàng tại UB và UL (sau–trái). Dot: giữ F bất kỳ, chạy một lần rồi nhận diện lại.',
      'Không hứa dot → L → line theo một grip cố định. Sau mỗi lần phải xoay U để đưa hình về grip yêu cầu; L có thể cần hai lần. Dừng ngay khi đủ bốn cạnh vàng.',
      'Nếu có 1 hoặc 3 cạnh vàng hướng U khi hai tầng dưới đúng, kiểm tra lại cube/quan sát: đó không phải trạng thái hợp lệ của cube 3×3 lắp đúng.',
    ],
    algs: [{
      id: 'yellow-line', name: 'Line ngang → Cross', alg: "F R U R' U' F'",
      when: 'Hai cạnh vàng hướng U ở UL và UR; UF và UB chưa hướng U.',
      grip: 'Trắng D, vàng U; line trái–phải, không phải trước–sau.', precondition: 'Hai tầng dưới đúng; line ở UL/UR.',
      target: 'Cả bốn cạnh vàng hướng U.', preservation: 'Hai tầng dưới giữ nguyên; góc U và vị trí cạnh U có thể đổi.', stop: 'Một chuỗi với line ngang; với dot/L nhận diện lại trước khi tiếp tục.',
      demo: { setupAlg: "F U R U' R' F'", setupAnchor: 'start', note: 'Line ngang; không phải demo chung cho cả dot và L.' }, evidence: 'fixed-fixture',
    }],
  },
  {
    id: 'yellow-edges-permute', step: 5, title: 'Position Yellow Edges',
    goal: 'Bốn cạnh U khớp tâm bên; góc U chưa cần đúng.',
    description: 'Bước này làm trước vị trí và hướng góc. Với Cross vàng đã có, thử cả bốn alignment U: nếu bốn cạnh khớp thì dừng; nếu tìm được đúng một cạnh khớp thì dùng grip dưới đây. Nếu không alignment nào có một hoặc bốn cạnh đúng, chạy chu trình một lần với F bất kỳ rồi thử lại cả bốn alignment U.',
    points: [
      'Dùng chu trình cạnh giữ UB: chuyển cạnh UF → UR → UL → UF. Nếu có đúng một cạnh khớp, xoay cả cube quanh trục đứng để cạnh đó ở UB, chạy một hoặc hai lần tới khi các cạnh đúng.',
      'Nếu không có đúng một cạnh khớp (hai kề hoặc hai đối sau chỉnh U), chạy chu trình một lần rồi thử U và nhận diện lại. Có thể vẫn được hai cạnh khớp; tiếp tục kiểm tra, không tuyên bố luôn tạo được một cạnh đúng chỉ sau một lần.',
      'Chỉ chuyển bước khi cả bốn cạnh khớp tâm. Góc có thể sai vị trí/hướng. M là lớp giữa quay cùng chiều L; học ký hiệu trước nếu chưa quen.',
    ],
    algs: [{
      id: 'edge-cycle-back', name: 'Chu trình ba cạnh, giữ UB', alg: "M2 U M U2 M' U M2",
      when: 'Giữ cạnh đúng ở UB nếu có; xác định chu trình bằng đích đến, không bằng nhãn clockwise.',
      grip: 'Trắng D, vàng U; UB là cạnh không di chuyển.', precondition: 'Hai tầng dưới đúng và Cross vàng đủ. Demo có UB đúng, ba cạnh còn lại sai.',
      target: 'UF → UR, UR → UL, UL → UF; demo giải bốn cạnh.', preservation: 'Hai tầng dưới, tất cả góc và hướng cạnh giữ nguyên.', stop: 'Sau một lần kiểm tra màu bên; nếu một cạnh đúng ở UB mà chưa xong, chạy thêm một lần.',
      demo: { setupAlg: "M2 U' M U2 M' U' M2", setupAnchor: 'start', note: 'Ba cạnh U sai, UB đúng. Góc demo đã đúng nhưng không bắt buộc cho bước 5.' }, evidence: 'fixed-fixture',
    }],
  },
  {
    id: 'yellow-corners-permute', step: 6, title: 'Position Yellow Corners',
    goal: 'Bốn góc U đúng nhà theo ba màu, chưa cần vàng hướng U.',
    description: "Đọc bộ ba màu của từng góc, bỏ qua hướng. Một góc đúng nhà nếu ba màu trùng ba tâm bao quanh. Thuật toán U R U' L' U R' U' L xoắn góc: vì vậy phải làm bước này TRƯỚC hướng góc.",
    points: [
      'Nếu có đúng một góc đúng nhà, xoay cả cube quanh trục đứng để góc đó ở UFR (trên–trước–phải), không phải UBR. Không xoay riêng U vì sẽ phá vị trí cạnh đã giải.',
      'Chuỗi giữ UFR và đưa UFL → UBR → UBL → UFL. Nếu chưa đủ bốn góc đúng nhà, giữ nguyên grip và chạy thêm một lần.',
      'Nếu không góc nào đúng nhà, chạy một lần với F bất kỳ rồi tìm góc đúng nhà và đổi grip như trên. Dừng khi cả bốn bộ ba màu đều đúng nhà, kể cả khi vàng chưa hướng U.',
    ],
    algs: [{
      id: 'corner-cycle-ufr', name: 'Chu trình ba góc, giữ UFR', alg: "U R U' L' U R' U' L",
      when: 'Góc đúng nhà ở UFR; hướng của nó không quan trọng.',
      grip: 'Trắng D, vàng U; góc đúng nhà tại UFR, không phải UBR.', precondition: 'Hai tầng dưới và bốn cạnh U đúng; UFR đúng nhà.',
      target: 'Chu trình UFL → UBR → UBL → UFL; demo đưa cả bốn góc đúng nhà.', preservation: 'Toàn bộ cạnh, tầng dưới và góc UFR giữ nguyên. KHÔNG bảo toàn hướng ba góc còn lại.', stop: 'Kiểm tra bộ ba màu sau mỗi chuỗi; dừng khi đủ bốn góc đúng nhà.',
      demo: { setupAlg: "L' U R U' L U R' U'", setupAnchor: 'start', note: 'Góc UFR đúng; ba góc khác sai nhà/hướng. Sau demo các góc mới được giải.' }, evidence: 'fixed-fixture',
    }],
  },
  {
    id: 'yellow-corners-orient', step: 7, title: 'Orient Yellow Corners — Finish',
    goal: 'Xoắn các góc đúng nhà cho vàng hướng U và khôi phục toàn bộ cube.',
    description: "Giữ một grip cố định suốt bước: trắng D, vàng U. Đưa góc cần xoắn vào UFR bằng U. Lặp R' D' R D trọn chuỗi 2 hoặc 4 lần cho tới khi sticker vàng của góc đó hướng U. KHÔNG xoay cả cube hoặc đổi mặt F giữa các góc.",
    points: [
      "Luôn hoàn tất D cuối cùng của trigger, ngay cả khi thấy sticker vàng đã hướng U sớm hơn. Tầng dưới tạm thời bị phá: không sửa chúng, không quay lại bước 1–3 giữa chừng.",
      'Chỉ xoay U để đưa góc chưa hướng tiếp theo vào UFR; góc đã hướng thì bỏ qua. Tiếp tục cùng grip cho đến khi cả bốn góc vàng hướng U.',
      'Cuối cùng xoay U để các màu bên khớp tâm. Chỉ dừng khi cả sáu mặt giải xong. Bảo toàn tầng dưới là kết quả của TOÀN BỘ quy trình, không phải của từng trigger hoặc từng góc.',
    ],
    algs: [{
      id: 'corner-twist-pair', name: 'Ví dụ đầy đủ: hai góc xoắn ngược nhau', alg: "(R' D' R D)4 U (R' D' R D)2 U'",
      when: 'Demo chỉ có UFR và UBR xoắn ngược nhau; các piece đều đúng nhà. Không áp nguyên chuỗi này cho mọi case.',
      grip: 'Giữ F cố định. Xử lý UFR, U đưa góc UBR cũ sang UFR, cuối cùng U\' khôi phục alignment.',
      precondition: 'Mọi piece đúng nhà; UFR có vàng hướng F và UBR có vàng hướng B; hai góc U khác vàng hướng U.',
      target: 'Hướng đúng hai góc trong demo và giải xong cube.', preservation: 'Sau toàn chuỗi: toàn bộ cạnh, vị trí góc và hai tầng dưới được khôi phục. Giữa chuỗi: không bảo toàn tầng dưới.',
      stop: 'Từng góc: kiểm tra sau trigger trọn vẹn; toàn bước: tất cả vàng hướng U, chỉnh U rồi kiểm tra sáu mặt.',
      demo: { setupAlg: "(R' D' R D)2 U (R' D' R D)4 U'", setupAnchor: 'start', note: 'Một cặp góc xoắn ngược nhau. Số lần lặp thay đổi theo hướng góc thật.' }, evidence: 'fixed-fixture',
    }],
    tips: ['Các ví dụ không thay thế quan sát cube thật; nếu không khớp tiền điều kiện, nhận diện lại trước khi chạy.'],
  },
]
