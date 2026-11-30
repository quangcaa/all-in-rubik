import type { AcademyProgress } from '../../lib/types'

export interface AcademyQuestion {
  id: string
  prompt: string
  options: string[]
  correct: number
  explanation: string
}
export interface AcademyLesson {
  id: string
  version: number
  title: string
  subtitle: string
  skillIds: string[]
  prerequisites: string[]
  objectives: string[]
  sections: { title: string; text: string }[]
  steps: string[]
  mistakes: string[]
  questions: AcademyQuestion[]
  summary: string
  practice?: boolean
}

export const FOUNDATION: AcademyLesson[] = [
  {
    id: 'pieces', version: 1, title: 'Hiểu khối Rubik', subtitle: 'Tâm, cạnh, góc — và một tầng thực sự',
    skillIds: ['piece-identification', 'layer-awareness'], prerequisites: [],
    objectives: ['Phân biệt 6 tâm, 12 cạnh và 8 góc trên Rubik 3×3.', 'Phân biệt một mặt đồng màu và một tầng đã giải.'],
    sections: [
      { title: 'Đọc viên, không chỉ đọc sticker', text: 'Tâm có một màu; cạnh có hai màu; góc có ba màu. Mỗi viên mang nguyên bộ màu của nó khi di chuyển. Trên 3×3 thông thường, các tâm xác định màu đích của từng mặt và không đổi vị trí tương đối với nhau khi xoay các tầng ngoài.' },
      { title: 'Một mặt chưa chắc là một tầng', text: 'Một mặt trắng đồng màu chưa đủ. Để tầng trắng được giải, các sticker bên hông của cạnh và góc trắng cũng phải khớp với tâm bên cạnh. Nhìn cả mặt trắng lẫn dải sticker xung quanh để kiểm tra.' },
      { title: 'Hệ màu là điều cần quan sát', text: 'Nhiều cube phổ biến có trắng đối vàng, đỏ đối cam và xanh lá đối xanh dương, nhưng đừng áp đặt quy ước này lên mọi cube. Hãy đọc các tâm trên cube của bạn; không dùng vị trí sticker trên ảnh làm định nghĩa cho mọi hệ màu.' },
    ],
    steps: ['Tìm một tâm, một cạnh và một góc trên cube của bạn.', 'Chọn cạnh hai màu và tìm hai tâm cùng màu: đó là vị trí đích của cạnh.', 'Nếu một mặt đồng màu, kiểm tra thêm dải sticker ở bốn mặt bên.'],
    mistakes: ['Đếm 54 sticker như 54 viên độc lập.', 'Cho rằng mặt trắng hoàn thành nghĩa là tầng đầu đã đúng.', 'Cho rằng một góc chỉ thuộc về một màu.'],
    questions: [
      { id: 'edge', prompt: 'Một viên cạnh trên Rubik 3×3 có mấy màu?', options: ['Một', 'Hai', 'Ba'], correct: 1, explanation: 'Cạnh mang hai sticker; góc mang ba và tâm mang một.' },
      { id: 'layer', prompt: 'Khi nào tầng trắng được giải?', options: ['Chỉ cần mặt trắng đồng màu', 'Mặt trắng đúng và sticker bên hông khớp các tâm', 'Chỉ cần bốn tâm bên đồng màu'], correct: 1, explanation: 'Một tầng gồm cả mặt và dải bên; màu cạnh/góc phải khớp tâm tương ứng.' },
    ],
    summary: 'Theo dõi một viên bằng bộ màu của nó. Giải tầng đòi hỏi đúng cả vị trí lẫn hướng, không chỉ một mặt đồng màu.',
  },
  {
    id: 'notation', version: 1, title: 'Đọc nước xoay chính xác', subtitle: 'R, R′, R2 và góc nhìn của mặt đang xoay',
    skillIds: ['face-notation'], prerequisites: ['pieces'],
    objectives: ['Đọc sáu ký hiệu mặt theo cách cầm hiện tại.', 'Phân biệt quarter turn, prime và double turn.'],
    sections: [
      { title: 'Ký hiệu theo cách cầm', text: 'U là mặt trên, D dưới, F trước, B sau, R phải và L trái. Đây là vị trí trong cách cầm hiện tại, không phải tên màu. Giữ nguyên cách cầm trong chuỗi nước trừ khi có chỉ dẫn xoay cả cube.' },
      { title: 'Nhìn trực diện vào chính mặt đó', text: 'Một chữ như R nghĩa là xoay mặt phải 90° theo chiều kim đồng hồ khi nhìn trực diện vào mặt phải. Dấu prime (R\') là 90° ngược chiều. R2 là 180°; xoay theo chiều nào cũng đạt cùng trạng thái. Không đánh giá chiều của B hoặc D chỉ từ góc nhìn mặt trước.' },
      { title: 'Mặt, tầng rộng và xoay cả cube', text: 'R chỉ xoay tầng ngoài cùng bên phải. Rw (hoặc r trong quy ước phổ biến) xoay hai tầng bên phải trên 3×3. M là lát giữa, cùng chiều quy ước với L; x là xoay cả cube cùng chiều R. Chúng không phải một thao tác. Trang Ký hiệu có minh họa thêm cho slice, wide và rotation.' },
    ],
    steps: ['Giữ một mặt làm F, xác định R và U.', 'Thực hiện R rồi R\': cube trở về trạng thái trước hai nước.', 'Thực hiện U2 hai lần: cube trở về trạng thái trước đó. Thử bài tập ảo bên dưới nếu muốn.'],
    mistakes: ['Đọc mọi chiều xoay từ mặt trước.', 'Hiểu R2 là xoay hai tầng.', 'Xoay cả cube khi công thức chỉ ghi R.'],
    questions: [
      { id: 'prime', prompt: 'R\' được đọc từ góc nhìn nào?', options: ['Nhìn trực diện mặt phải, xoay ngược chiều kim đồng hồ', 'Luôn nhìn mặt trước, xoay thuận chiều', 'Xoay cả cube sang phải'], correct: 0, explanation: 'Chiều được định nghĩa khi nhìn trực diện mặt đang xoay, ở đây là mặt phải.' },
      { id: 'double', prompt: 'U2 nghĩa là gì?', options: ['Xoay hai tầng trên', 'Xoay mặt trên 180°', 'Xoay cả cube hai lần'], correct: 1, explanation: 'Số 2 là nửa vòng trên một mặt; wide move mới xoay tầng rộng.' },
      { id: 'orientation', prompt: 'Nếu đổi cách cầm cube, R còn luôn là một màu cố định không?', options: ['Có, luôn là đỏ', 'Không, R là mặt bên phải trong cách cầm hiện tại'], correct: 1, explanation: 'Ký hiệu chỉ vị trí mặt tương đối với người cầm, không gán màu cố định.' },
    ],
    summary: 'Giữ hệ quy chiếu ổn định, đọc prime từ mặt đang xoay và phân biệt double với wide.', practice: true,
  },
  {
    id: 'inverse', version: 1, title: 'Hiểu chuỗi nước và nghịch đảo', subtitle: 'Một trigger ngắn, không phải phép màu',
    skillIds: ['algorithm-inverse', 'trigger-awareness'], prerequisites: ['notation'],
    objectives: ['Tạo nghịch đảo bằng đảo thứ tự và đảo chiều từng nước.', 'Hiểu trigger là một nhóm nước có thể tái sử dụng, không phải bộ giải mọi case.'],
    sections: [
      { title: 'Đọc từ trái sang phải', text: 'Chuỗi R U R\' U\' (thường gọi Sexy Move) gồm bốn nước, thực hiện theo thứ tự ghi. Nó làm thay đổi nhiều viên; không nên áp dụng tùy ý rồi mong cube được giải. Trước bài học công thức, luôn cần biết trạng thái đầu vào và mục tiêu.' },
      { title: 'Hoàn tác một chuỗi', text: 'Nghịch đảo của R U R\' U\' là U R U\' R\'. Đảo thứ tự các nước trước, rồi đổi mỗi nước sang nghịch đảo. R và R\' đổi cho nhau, còn R2 tự nghịch đảo. Chỉ đổi dấu prime mà không đảo thứ tự là sai.' },
      { title: 'Hoàn tác không chứng minh giải đúng case', text: 'Chuỗi và nghịch đảo khôi phục trạng thái ban đầu, dù chuỗi đó không giải case nào. Muốn xác minh một công thức OLL, cần trạng thái case độc lập, mục tiêu định hướng tầng cuối và điều kiện bảo toàn F2L.' },
    ],
    steps: ['Giữ nguyên cách cầm; thực hiện R U R\' U\'.', 'Đọc lại chuỗi từ cuối lên đầu và đổi chiều từng nước.', 'Thực hiện U R U\' R\', kiểm tra toàn cube trở lại trạng thái ban đầu.'],
    mistakes: ['Đảo dấu nhưng quên đảo thứ tự.', 'Xem một trigger là lời giải cho mọi tình huống.', 'Gọi thuật toán verified chỉ vì nó nhân nghịch đảo bằng identity.'],
    questions: [
      { id: 'inverse', prompt: 'Nghịch đảo của R U là chuỗi nào?', options: ['R\' U\'', 'U\' R\'', 'U R'], correct: 1, explanation: 'Hoàn tác U trước rồi R; phải đảo cả thứ tự lẫn chiều.' },
      { id: 'proof', prompt: 'Alg rồi inverse trở về ban đầu chứng minh điều gì?', options: ['Alg giải đúng mọi case', 'Chuỗi hoàn tác đúng, chưa chứng minh alg giải case được gán', 'Alg là nhanh nhất'], correct: 1, explanation: 'Xác minh case cần trạng thái đầu vào độc lập và target/preservation, không chỉ inverse.' },
    ],
    summary: 'Trigger giúp chia nhóm để nhớ. Nghịch đảo giúp hoàn tác; target mới cho biết công thức giải đúng tình huống.',
  },
  {
    id: 'preservation', version: 1, title: 'Vị trí, hướng và phần cần bảo toàn', subtitle: 'Tự kiểm tra trước khi chuyển sang Beginner',
    skillIds: ['permutation-orientation', 'preservation'], prerequisites: ['inverse'],
    objectives: ['Tách biệt đúng vị trí và đúng hướng của một viên.', 'Xác định đầu vào, mục tiêu và phần phải giữ nguyên của một bước giải.'],
    sections: [
      { title: 'Đúng vị trí khác đúng hướng', text: 'Vị trí (permutation) nói viên nào ở ô nào; hướng (orientation) nói sticker của viên đó quay về đâu. Một góc có thể ở đúng giao của ba tâm mang cùng bộ màu nhưng sticker chưa hướng đúng mặt. Chỉ nhìn màu trên cùng sẽ bỏ sót thông tin.' },
      { title: 'Mỗi bước là một hợp đồng', text: 'Ví dụ một bước chèn cặp F2L cần Cross đã giải, chọn đúng corner–edge pair và target slot. Kết quả mong muốn là slot đó được giải, Cross cùng những slot đã yêu cầu giữ nguyên vẫn đúng. Không dùng một công thức chèn cho trạng thái đầu vào khác mà không phân tích lại.' },
      { title: 'Bảo toàn ở cuối chuỗi', text: 'Trong một chuỗi, các phần đã giải có thể tạm rời vị trí rồi được phục hồi. Kiểm tra điều kiện bảo toàn ở cuối chuỗi đầy đủ, không dừng giữa chừng để kết luận công thức hỏng. Nhưng nếu sai một nước, hãy hoàn tác hoặc thiết lập lại trạng thái; đừng tiếp tục ngẫu nhiên.' },
    ],
    steps: ['Chọn một góc, đọc ba màu và tìm giao của ba tâm tương ứng.', 'Trước mỗi công thức, nói rõ phần muốn giải và phần cần giữ.', 'Sau toàn chuỗi, kiểm tra cả target lẫn phần bảo toàn; chưa đạt thì xem lại đầu vào và cách cầm.'],
    mistakes: ['Gọi một góc đúng chỉ vì nó ở đúng ô.', 'Kiểm tra duy nhất mặt trên, bỏ qua tầng dưới.', 'Áp dụng công thức mà không biết đầu vào hoặc hướng cầm.'],
    questions: [
      { id: 'corner', prompt: 'Góc nằm ở đúng giao ba màu nhưng sticker xoay sai là gì?', options: ['Đúng vị trí, sai hướng', 'Sai vị trí, đúng hướng', 'Đã giải hoàn toàn'], correct: 0, explanation: 'Bộ màu xác định vị trí; hướng sticker vẫn phải đúng các mặt.' },
      { id: 'preserve', prompt: 'Kiểm tra bước chèn F2L cần xem gì?', options: ['Chỉ mặt trên', 'Slot mục tiêu và Cross/các slot cần bảo toàn', 'Chỉ số nước xoay'], correct: 1, explanation: 'Đạt target chưa đủ nếu làm hỏng phần đã yêu cầu giữ nguyên.' },
    ],
    summary: 'Đọc đúng đầu vào, xác định target và kiểm tra preservation. Bạn có thể chuyển sang hướng dẫn Beginner, nhưng kết quả quiz không chứng nhận khả năng giải cube thực tế.',
  },
]

export const lessonById = (id: string) => FOUNDATION.find((lesson) => lesson.id === id)
export const isPassed = (lesson: AcademyLesson, progress: AcademyProgress | undefined) => progress?.status === 'passed' && progress.contentVersion === lesson.version
export function gradeLesson(lesson: AcademyLesson, answers: Record<string, number>) {
  const score = lesson.questions.filter((q) => answers[q.id] === q.correct).length
  return { score, total: lesson.questions.length, passed: score === lesson.questions.length }
}
export function recommendLesson(progress: AcademyProgress[]) {
  const map = new Map(progress.map((p) => [p.lessonId, p]))
  const unfinished = FOUNDATION.filter((l) => !isPassed(l, map.get(l.id)))
  const recent = unfinished.filter((l) => map.get(l.id)?.contentVersion === l.version).sort((a, b) => (map.get(b.id)?.updatedAt ?? 0) - (map.get(a.id)?.updatedAt ?? 0))[0]
  return recent ?? unfinished.find((l) => l.prerequisites.every((id) => {
    const prerequisite = lessonById(id)
    return prerequisite && isPassed(prerequisite, map.get(id))
  })) ?? unfinished[0]
}

export const CONTENT_SOURCES = [
  { label: 'WCA — quy ước ký hiệu', href: 'https://www.worldcubeassociation.org/regulations/#article-12-notation' },
  { label: 'Speedsolving Wiki — kiến thức và phương pháp', href: 'https://www.speedsolving.com/wiki/index.php/' },
  { label: 'J Perm — tài liệu học bổ sung', href: 'https://jperm.net/' },
]
