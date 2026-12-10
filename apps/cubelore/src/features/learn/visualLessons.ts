import { BEGINNER_DEMO_GRIP, BEGINNER_STEPS } from '@rubik/shared/data/beginner'
import type { CubeStickeringMask } from '@rubik/shared/components/cube/TwistyCube'

export interface VisualFocus { CENTERS?: number[]; EDGES?: number[]; CORNERS?: number[] }
export interface VisualStep {
  title: string
  before: string
  focus: string
  action: string
  reason: string
  expected: string
  pieces: VisualFocus
}
export interface VisualLesson {
  id: string
  title: string
  setup: string
  grip: string
  steps: VisualStep[]
}
const all = (n: number) => Array.from({ length: n }, (_, i) => i)
const cross = { EDGES: [0, 1, 2, 3] }
const step = (title: string, before: string, focus: string, action: string, reason: string, expected: string, pieces: VisualFocus): VisualStep => ({ title, before, focus, action, reason, expected, pieces })

// Masks address piece identities in cubing's original color scheme, not current positions.
// White starts on U: after x2 the white identities are still edges 0..3 / corners 0..3.
export function focusMask(focus: VisualFocus): CubeStickeringMask {
  return { orbits: Object.fromEntries(([['CENTERS', 6, 1], ['EDGES', 12, 2], ['CORNERS', 8, 3]] as const).map(([name, count, faces]) => [name, {
    pieces: all(count).map((i) => ({ facelets: Array(faces).fill(focus[name]?.includes(i) ? 'regular' : 'dim') })),
  }])) }
}

export function milestoneSetup(lesson: VisualLesson, index: number): string {
  return [lesson.setup, ...lesson.steps.slice(0, index).map((s) => s.action)].filter(Boolean).join(' ')
}

const beginnerSegments: Record<string, string[]> = {
  'cross-front-half-turn': ['F2'],
  'corner-right-trigger': ['R', 'U', "R' U'"],
  'middle-right': ['U', "R U' R'", "U' F' U F"],
  'middle-left': ["U'", "L' U L", "U F U' F'"],
  'yellow-line': ['F', "R U R' U'", "F'"],
  'edge-cycle-back': ['M2 U', "M U2 M'", 'U M2'],
  'corner-cycle-ufr': ["U R U'", "L' U R'", "U' L"],
  'corner-twist-pair': ["(R' D' R D)2", "(R' D' R D)2", 'U', "(R' D' R D)2", "U'"],
}
const beginnerFocus: Record<string, VisualFocus> = {
  'cross-front-half-turn': cross,
  'corner-right-trigger': { CORNERS: [1], ...cross },
  'middle-right': { EDGES: [10], CORNERS: [0, 1, 2, 3] },
  'middle-left': { EDGES: [11], CORNERS: [0, 1, 2, 3] },
  'yellow-line': { EDGES: [4, 5, 6, 7] },
  'edge-cycle-back': { EDGES: [4, 5, 6, 7] },
  'corner-cycle-ufr': { CORNERS: [4, 5, 6, 7] },
  'corner-twist-pair': { CORNERS: [4, 7], EDGES: [0, 1, 2, 3] },
}
const beginnerNotes: Record<string, [string, string, string][]> = {
  'cross-front-half-turn': [['Cánh trắng UF', 'F2 đưa UF xuống DF mà không chạm DR/DB/DL.', 'DF đúng hướng; ba cạnh Cross còn lại vẫn đúng.']],
  'corner-right-trigger': [['Mở slot phải', 'R đưa slot DFR vào vùng làm việc; chưa bảo toàn Cross ở giữa chuỗi.', 'Đã quay R; chưa phải trạng thái chèn xong.'], ['Dịch lớp trên', 'U đưa góc cần chèn tới đường trả R\'.', 'Đã quay R U; Cross có thể còn tạm xáo trộn.'], ['Trả slot và hoàn tất trigger', 'R\' khôi phục mặt phải, U\' hoàn tất trigger.', 'Góc DFR, Cross và ba góc D khác đúng; tầng hai không được cam kết.']],
  'middle-right': [['Đưa cạnh tránh slot', 'U chuẩn bị chèn phải, không chọn trái theo cảm tính.', 'Cạnh đã rời UF; chưa vào FR.'], ['Mở và trả mặt phải', 'Đưa cạnh theo đường chèn phải; phải làm tiếp phần F.', 'Chưa hoàn thành bảo toàn tầng một.'], ['Đóng khe trước', 'Phần F trả góc tầng một và hoàn tất cạnh FR.', 'FR và tầng một đúng; ba cạnh tầng giữa khác giữ nguyên.']],
  'middle-left': [['Đưa cạnh tránh slot', 'U\' chuẩn bị đường chèn trái.', 'Cạnh đã rời UF; chưa vào FL.'], ['Mở và trả mặt trái', 'Đưa cạnh theo đường chèn trái; chưa kết thúc.', 'Tầng một chưa được cam kết tại ranh giới này.'], ['Đóng khe trước', 'Phần F hoàn tất chèn FL và trả tầng một.', 'FL và tầng một đúng; ba cạnh tầng giữa khác giữ nguyên.']],
  'yellow-line': [['Mở mặt trước', 'F chuẩn bị line ngang; không dùng grip line dọc.', 'Hai tầng dưới có thể tạm thay đổi.'], ['Đổi hướng các cạnh U', 'Trigger thực hiện phần giữa; còn F\' để hoàn tác mặt trước.', 'Chưa kết luận Cross vàng hay bảo toàn.'], ['Trả mặt trước', 'F\' kết thúc toàn đoạn định hướng.', 'Bốn cạnh vàng hướng U; hai tầng dưới giữ nguyên, góc U có thể đổi.']],
  'edge-cycle-back': [['Mở chu trình lớp giữa', 'M2 U bắt đầu chu trình; M quay như L.', 'Chưa bảo toàn hai tầng dưới ở giữa chuỗi.'], ['Đổi ba cạnh', 'Phần lớp giữa chuyển các cạnh; chưa hoàn tất.', 'Đang ở trạng thái trung gian, không kiểm tra đích cuối sớm.'], ['Khôi phục lớp giữa', 'U M2 hoàn tất chu trình ba cạnh, giữ UB.', 'Demo có bốn cạnh U đúng; hai tầng dưới và mọi góc giữ nguyên.']],
  'corner-cycle-ufr': [['Mở đường chu trình', 'Giữ grip có góc đúng nhà tại UFR; không xoay riêng U để đổi grip.', 'Trung gian: không cam kết cạnh hay hướng góc.'], ['Chuyển các góc', 'Hai mặt bên luân chuyển ba góc ngoài UFR.', 'Vẫn cần đoạn trả cuối; chưa áp dụng hợp đồng bảo toàn.'], ['Trả các mặt', 'Hoàn tất chu trình trước khi đọc ba màu.', 'Demo giải các góc. Nói chung giữ UFR và cạnh, không giữ hướng ba góc khác.']],
  'corner-twist-pair': [['Hai trigger đầu tại UFR', 'Làm đủ D cuối mỗi trigger; không sửa tầng dưới đang bị phá.', 'UFR chưa vàng hướng U; hai tầng dưới tạm thời sai.'], ['Hai trigger tiếp tại UFR', 'Fixture này cần tổng bốn trigger cho góc đầu.', 'Góc đầu vàng hướng U, nhưng tầng dưới chưa khôi phục.'], ['Đổi góc bằng U', 'Chỉ xoay U, giữ nguyên F và grip toàn cube.', 'Góc UBR cũ tới UFR; không xoay cả cube.'], ['Hai trigger ở góc thứ hai', 'Góc thứ hai của fixture này cần hai trigger, không phải mọi case.', 'Các góc vàng hướng U; còn phải trả alignment U.'], ['Khôi phục alignment', 'U\' hoàn tất toàn quy trình hai góc.', 'Sáu mặt giải xong. Chỉ tại đây toàn bộ bảo toàn được khôi phục.']],
}

export const BEGINNER_VISUALS: Record<string, VisualLesson> = Object.fromEntries(BEGINNER_STEPS.flatMap((stage) => stage.algs.map((example) => {
  const segments = beginnerSegments[example.id]
  return [example.id, {
    id: example.id, title: example.name, setup: `${BEGINNER_DEMO_GRIP} ${example.demo.setupAlg}`, grip: example.grip,
    steps: segments.map((action, index) => {
      const [title, reason, expected] = beginnerNotes[example.id][index]
      return step(title, index === 0 ? example.precondition : beginnerNotes[example.id][index - 1][2], example.target, action, reason, expected, beginnerFocus[example.id])
    }),
  }]
})))

const f2l: VisualLesson = {
  id: 'cfop-f2l-pairs', title: 'Một cặp sẵn sàng vào slot FR', setup: "x2 R U' R'", grip: 'Trắng D, vàng U; tâm xanh dương F, đỏ R. Slot trước–phải: DFR + FR.',
  steps: [
    step('Nhận diện đúng hai viên', 'Cross và ba slot FL/BL/BR đúng. Góc trắng–xanh dương–đỏ ở UFR, cạnh xanh dương–đỏ ở UB.', 'Góc thuộc DFR và cạnh thuộc FR; hai viên cùng một slot, không chỉ đứng gần nhau.', 'R', 'R mở slot và đưa góc tới cạnh bạn cặp trong fixture này. Hai viên ban đầu chưa ở cạnh nhau; không chèn mù vì cùng bộ màu.', 'Slot FR đang mở; Cross tạm thời có thể sai. Không kiểm tra bảo toàn giữa đoạn.', { CORNERS: [1], EDGES: [10] }),
    step('Đưa cặp vào đường trả', 'Đã mở R; giữ nguyên F và grip.', 'Theo dõi đúng góc trắng–F–R và cạnh F–R.', 'U', 'U chuyển cặp tới vị trí có thể đóng bằng R\'. Không dùng R U R\' cho mọi cặp.', 'Cặp tới đường trả R\'; chưa hoàn thành bảo toàn.', { CORNERS: [1], EDGES: [10] }),
    step('Đóng slot và đối chiếu', 'Đã làm R U; chưa được dừng.', 'Slot FR và bốn cạnh Cross; kiểm tra cả ba slot còn lại.', "R'", 'Trả mặt phải hoàn tất chèn đúng fixture này.', 'DFR + FR đúng; Cross và FL/BL/BR giữ nguyên sau toàn R U R\'.', { CORNERS: [1], EDGES: [10, 0, 1, 2, 3] }),
  ],
}
export const LESSON_VISUALS: Record<string, VisualLesson> = {
  pieces: { id: 'pieces', title: 'Tâm, cạnh, góc', setup: '', grip: 'Grip mặc định: trắng U, xanh lá F. Kéo để xem mặt khuất; kéo camera không đổi ký hiệu.', steps: [
    step('Sáu tâm', 'Cube đã giải.', 'Chỉ sáu viên tâm sáng màu; mỗi tâm có một sticker.', '', 'Tâm xác định màu của từng mặt; kéo camera để xem các mặt khác.', 'Trạng thái không đổi. Camera không phải nước xoay.', { CENTERS: all(6) }),
    step('Mười hai cạnh', 'Cube vẫn giải.', 'Mười hai cạnh, mỗi cạnh hai sticker.', '', 'Mỗi cạnh nằm ở giao hai mặt; phân biệt với góc.', 'Chỉ cạnh được làm nổi bật, không thay đổi trạng thái.', { EDGES: all(12) }),
    step('Tám góc', 'Cube vẫn giải.', 'Tám góc, mỗi góc ba sticker.', '', 'Một tầng đúng còn cần màu bên khớp tâm, không chỉ một mặt đồng màu.', 'Chỉ góc được làm nổi bật; bật đủ màu để đối chiếu tâm.', { CORNERS: all(8) }),
  ] },
  notation: { id: 'notation', title: 'Đọc R, R′, R2', setup: '', grip: 'Trắng U, xanh lá F; R là mặt phải trong grip này.', steps: [
    step('R: một phần tư vòng', 'Cube giải.', 'Bốn cạnh và bốn góc thuộc mặt R.', 'R', 'Nhìn trực diện mặt phải: R thuận chiều kim đồng hồ 90°.', 'Mặt phải đã quay 90°; các mặt khác không còn đồng màu.', { EDGES: [1, 5, 8, 10], CORNERS: [0, 1, 4, 7] }),
    step('R′: quay ngược', 'Đã quay R.', 'Cùng mặt phải; dấu prime đảo chiều.', "R'", 'Nhìn trực diện R: ngược chiều kim đồng hồ; hoàn tác R trước đó.', 'Cube giải trở lại.', { EDGES: [1, 5, 8, 10], CORNERS: [0, 1, 4, 7] }),
    step('R2: nửa vòng', 'Cube giải trở lại.', 'Một mặt, không phải hai tầng.', 'R2', 'Quay mặt phải 180°; chiều nào cũng cho cùng kết quả.', 'Mặt phải quay nửa vòng. Đây không phải wide move.', { EDGES: [1, 5, 8, 10], CORNERS: [0, 1, 4, 7] }),
  ] },
  inverse: { id: 'inverse', title: 'Đảo thứ tự và chiều', setup: '', grip: 'Trắng U, xanh lá F; giữ F cố định.', steps: [
    step('Chuỗi R U', 'Cube giải.', 'Theo dõi mặt phải rồi lớp trên.', 'R U', 'Thực hiện trái sang phải; U xảy ra sau R.', 'Cube ở trạng thái R U, chưa được giải.', { EDGES: all(12), CORNERS: all(8) }),
    step('Hoàn tác U trước', 'Trạng thái R U.', 'Đảo thao tác cuối trước.', "U'", 'Nghịch đảo của R U là U\' R\', không phải R\' U\'.', 'Chỉ còn tác dụng của R.', { EDGES: all(12), CORNERS: all(8) }),
    step('Hoàn tác R', 'Chỉ còn tác dụng của R.', 'Trả mặt phải.', "R'", 'Đảo thứ tự và dấu để quay lại trạng thái ban đầu.', 'Cube giải. Điều này chỉ chứng minh hoàn tác, không chứng minh giải mọi case.', { EDGES: all(12), CORNERS: all(8) }),
  ] },
  preservation: { ...BEGINNER_VISUALS['cross-front-half-turn'], id: 'preservation', title: 'Target và phần bảo toàn', steps: [step('Đưa cạnh cuối về DF', 'Trắng D. Cạnh trắng–F ở UF; DR/DB/DL đã đúng, DF chưa đúng.', 'Cạnh UF là target; ba cạnh D còn lại cần giữ.', 'F2', 'F2 chỉ đi qua DF trong bốn vị trí Cross D; không hứa giữ góc hay tầng giữa.', 'DF đúng hướng; DR/DB/DL giữ nguyên. So cả màu bên với tâm.', cross)] },
  'cfop-cross': { ...BEGINNER_VISUALS['cross-front-half-turn'], id: 'cfop-cross', title: 'Cross: UF → DF, đúng màu bên' },
  'cfop-f2l-pairs': f2l,
  'cfop-f2l-intuitive': { ...f2l, id: 'cfop-f2l-intuitive', title: 'Chèn cặp có điều kiện: R U R′' },
}
