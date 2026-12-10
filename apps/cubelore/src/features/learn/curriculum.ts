import type { AcademyProgress } from '@rubik/shared/lib/types'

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

export const CFOP_STARTER: AcademyLesson[] = [
  {
    id: 'cfop-cross', version: 1, title: 'Cross đúng, không chỉ dấu cộng', subtitle: 'Bốn cạnh đúng vị trí, đúng hướng và khớp tâm bên',
    skillIds: ['cross-position', 'cross-orientation', 'center-matching'], prerequisites: ['preservation'],
    objectives: ['Xác định vị trí đích của bốn cạnh Cross từ các tâm.', 'Tự kiểm tra cả hướng cạnh và màu bên, không nhầm Cross với tầng đầu.'],
    sections: [
      { title: 'Chọn màu Cross và hệ quy chiếu', text: 'Chọn trắng làm màu Cross để luyện bài này, giữ tâm trắng ở D và đọc màu bốn tâm bên trên cube của bạn. Cross gồm đúng bốn viên cạnh có màu trắng; góc trắng không thuộc mục tiêu bước này. Không cần áp đặt màu nào phải ở F: nếu đổi grip, hãy đọc lại F/R/L/B trước khi xoay.' },
      { title: 'Đúng ô và đúng hướng là hai điều kiện', text: 'Cạnh trắng–đỏ thuộc giao giữa tâm trắng và tâm đỏ. Khi Cross hoàn tất, sticker trắng của cạnh ở D, sticker đỏ hướng về tâm đỏ. Bốn sticker trắng tạo dấu cộng nhưng màu bên lệch tâm vẫn chưa phải Cross đã giải. Một cạnh ở đúng ô nhưng trắng quay sang bên cũng chưa đúng hướng.' },
      { title: 'Lập kế hoạch từng cạnh, kiểm tra cả bốn', text: 'Trước khi xoay, tìm một cạnh chưa giải bằng hai màu, xác định ô đích rồi quan sát đường đưa nó tới đó. Nếu cần di chuyển mặt chứa cạnh đã giải, dự tính cách phục hồi chúng ở cuối đoạn thao tác. Không có một trigger cố định giải mọi Cross. Khi còn khó theo dõi, dừng sau mỗi đoạn ngắn, kiểm tra lại cả cạnh mục tiêu và các cạnh đã làm; ưu tiên đúng trước tối ưu số nước hoặc planning cả bốn.' },
    ],
    steps: ['Giữ trắng ở D. Đọc lần lượt bốn tâm bên và tìm bốn cạnh có trắng, kể cả cạnh nằm ở tầng giữa hoặc D.', 'Với từng cạnh, nói đủ hai màu, ô đích và hướng sticker mong muốn. Phân biệt cạnh đang sai ô với cạnh chỉ sai hướng.', 'Chọn một cạnh chưa đúng; thử một đoạn thao tác ngắn có kế hoạch phục hồi cạnh đã giải. Nếu chưa dự đoán được, ghi lại nước để hoàn tác và quan sát lại, không xoay ngẫu nhiên.', 'Khi thấy dấu cộng trắng ở D, kiểm tra bốn mặt bên: sticker cạnh phải khớp tâm tương ứng đồng thời. Nếu phải chỉnh D, kiểm tra lại toàn bộ bốn cạnh sau khi chỉnh.', 'Tự đọc kết quả: đủ bốn cạnh đúng ô và hướng là Cross; các góc chưa giải không làm Cross sai. Quiz bên dưới chỉ kiểm tra cách hiểu tiêu chí này.'],
    mistakes: ['Chỉ nhìn dấu cộng trắng, bỏ qua màu bên.', 'Nhầm cạnh có cùng một màu bên nhưng không có trắng với cạnh Cross.', 'Sửa cạnh cuối nhưng không kiểm tra lại ba cạnh trước.', 'Dùng một chuỗi R/U cố định cho mọi vị trí cạnh.'],
    questions: [
      { id: 'side-centers', prompt: 'D có dấu cộng trắng nhưng cạnh trắng–đỏ nằm trước tâm xanh. Cross đã đúng chưa?', options: ['Đúng vì D có dấu cộng', 'Chưa, cạnh còn sai vị trí so với tâm bên', 'Chỉ cần giải các góc'], correct: 1, explanation: 'Cross yêu cầu cả trắng hướng D và màu bên khớp tâm. Dấu cộng đồng màu là chưa đủ.' },
      { id: 'orientation', prompt: 'Cạnh trắng–đỏ ở giao D và mặt tâm đỏ nhưng trắng quay ra bên. Nó đang thế nào?', options: ['Đúng vị trí, sai hướng', 'Đã giải', 'Không phải cạnh Cross'], correct: 0, explanation: 'Bộ hai màu xác định ô; ở đúng ô không đồng nghĩa sticker đã đúng hướng.' },
      { id: 'scope', prompt: 'Bốn cạnh Cross đúng ô/hướng nhưng góc trắng còn lộn xộn. Kết luận nào đúng?', options: ['Cross chưa đạt vì cần cả tầng trắng', 'Cross đã đạt; góc thuộc bước tiếp theo', 'Cần xoay D tùy ý'], correct: 1, explanation: 'Cross chỉ gồm bốn cạnh. Tầng đầu hoàn chỉnh còn cần bốn góc, đó không phải mục tiêu Cross.' },
      { id: 'preservation', prompt: 'Sau khi đưa cạnh cuối vào, cần tự kiểm tra gì?', options: ['Chỉ cạnh cuối', 'Cả bốn cạnh: trắng ở D, màu bên khớp tâm', 'Chỉ số nước xoay'], correct: 1, explanation: 'Đoạn thao tác có thể ảnh hưởng cạnh cũ. Phải kiểm tra target và phần cần bảo toàn ở trạng thái cuối.' },
    ],
    summary: 'Cross đã giải = bốn cạnh đúng ô và hướng, khớp cả tâm D lẫn tâm bên. Đạt quiz không xác minh bạn đã làm được Cross trên cube thực.',
  },
  {
    id: 'cfop-f2l-pairs', version: 1, title: 'Nhận diện cặp F2L và slot', subtitle: 'Ghép đúng góc–cạnh bằng bộ màu, không bằng khoảng cách',
    skillIds: ['f2l-pair-identification', 'f2l-slot-identification'], prerequisites: ['cfop-cross'],
    objectives: ['Tìm cạnh thực sự đi cùng một góc trắng.', 'Xác định target slot từ hai tâm bên và phân biệt cặp đúng với hai viên chỉ ở cạnh nhau.'],
    sections: [
      { title: 'Một slot gồm những gì?', text: 'Giữ Cross trắng ở D. Mỗi slot F2L gồm một góc tầng D và cạnh tầng giữa ngay phía trên nó, cùng nằm giữa hai tâm bên. Slot trước–phải nằm giữa F và R; góc đích ở DFR, cạnh đích ở FR. Bốn slot bao quanh Cross tạo nên hai tầng đầu khi đã giải.' },
      { title: 'Đọc đủ bộ màu để tìm bạn cặp', text: 'Góc trắng–đỏ–xanh lá đi cùng cạnh đỏ–xanh lá, không phải cạnh trắng–đỏ và không phải mọi cạnh có đỏ. Hai màu không trắng của góc quyết định duy nhất cạnh bạn cặp và hai tâm bên của slot đích. Đọc tâm trên cube thật; không mặc định đỏ luôn ở F hoặc xanh lá luôn ở R.' },
      { title: 'Cùng cặp không có nghĩa đã ghép đúng', text: 'Hai viên đúng bộ màu là bạn cặp dù đang cách xa nhau. Khi ghép, chúng phải có quan hệ sticker tương ứng với hai viên trong slot đã giải; chỉ chạm nhau trên U không đủ. Có thể quan sát một slot đã giải để đối chiếu: mỗi dải bên của góc và cạnh cùng màu. Một cặp đúng nhưng đặt vào slot khác vẫn sai. Trước khi thao tác, tìm cả hai viên và kiểm tra slot đích có đang được bảo toàn hay không.' },
    ],
    steps: ['Xác nhận Cross đúng cả D và bốn tâm bên; giữ D trắng trong lúc nhận diện.', 'Chọn một góc trắng chưa giải, đọc đủ ba màu dù phải nhìn mặt khuất. Bỏ màu trắng để gọi tên cạnh bạn cặp bằng hai màu còn lại.', 'Tìm cạnh đó trên U hoặc tầng giữa. Nếu nó đang trong slot, ghi nhận cần đưa ra có kiểm soát ở bài tiếp theo; không chọn cạnh gần nhất thay thế.', 'Tìm hai tâm bên cùng màu; chỉ vào ô góc D và ô cạnh giữa tương ứng. Nếu hai tâm ấy đang là F/R, gọi đó là slot trước–phải.', 'Tự kiểm: cả hai viên đúng bộ màu chưa? Slot đúng giữa hai tâm chưa? Nếu hai viên đang chạm nhau, đối chiếu các sticker bên thay vì vội gọi là cặp đã ghép.'],
    mistakes: ['Chọn cạnh có trắng làm bạn cặp F2L.', 'Chọn cạnh gần góc nhất dù sai một màu.', 'Nhầm cặp đúng bộ màu với cặp đã ghép đúng hướng.', 'Chèn vào slot trống bất kỳ mà không đọc tâm.'],
    questions: [
      { id: 'partner', prompt: 'Bạn cặp của góc trắng–đỏ–xanh lá là cạnh nào?', options: ['Trắng–đỏ', 'Đỏ–xanh lá', 'Đỏ–xanh dương'], correct: 1, explanation: 'Hai màu không trắng của góc xác định cạnh tầng giữa đi cùng nó.' },
      { id: 'slot', prompt: 'Giữ trắng D, tâm đỏ F và xanh lá R. Cặp trắng–đỏ–xanh lá / đỏ–xanh lá thuộc slot nào?', options: ['Trước–trái', 'Sau–phải', 'Trước–phải: góc DFR và cạnh FR'], correct: 2, explanation: 'Slot nằm giữa đúng hai tâm bên của cặp: ở grip này là F và R.' },
      { id: 'adjacent', prompt: 'Đúng góc và cạnh đang chạm nhau trên U. Có chắc đã ghép đúng để chèn?', options: ['Có, cứ chèn', 'Chưa; cần kiểm tra quan hệ hướng sticker và slot đích', 'Không thể ghép trên U'], correct: 1, explanation: 'Liền kề chỉ mô tả khoảng cách. Hai viên vẫn có thể sai quan hệ hướng hoặc chuẩn bị vào sai slot.' },
      { id: 'hidden', prompt: 'Không thấy cạnh bạn cặp trên U, nên làm gì trước?', options: ['Chọn một cạnh bất kỳ trên U', 'Tìm đúng cạnh trong tầng giữa và xác định phần phải giữ', 'Phá Cross để tìm nhanh'], correct: 1, explanation: 'Cạnh có thể bị kẹt trong slot. Nhận diện đúng nó và các phần đã giải trước khi chọn cách đưa ra.' },
    ],
    summary: 'Hai màu bên của góc chọn đúng cạnh và đúng slot. Tìm đúng bạn cặp, kiểm tra quan hệ sticker rồi mới tính ghép/chèn; quiz chưa chứng nhận nhận diện trên cube thực.',
  },
  {
    id: 'cfop-f2l-intuitive', version: 1, title: 'F2L trực quan có điều kiện', subtitle: 'Quan sát → ghép cặp → chèn → kiểm tra bảo toàn',
    skillIds: ['intuitive-pairing', 'conditional-insertion', 'f2l-preservation'], prerequisites: ['cfop-f2l-pairs'],
    objectives: ['Phân loại tình trạng hai viên trước khi chọn thao tác ghép/chèn.', 'Tự kiểm slot mục tiêu, Cross và tất cả slot đã giải sau mỗi đoạn hoàn chỉnh.'],
    sections: [
      { title: 'Chuẩn bị một hợp đồng nhỏ', text: 'Giữ Cross trắng D đã đúng, chọn một cặp chưa giải và đọc hai tâm của slot đích. Đánh dấu các slot đã giải cần giữ. Bài này là quy trình quan sát có điều kiện, không phải bộ công thức cho mọi case: nếu chưa nhận diện được quan hệ hướng của hai viên, hãy dừng để đọc lại màu thay vì lặp trigger.' },
      { title: 'Chỉ ghép khi đã biết hai viên ở đâu', text: 'Nếu góc hoặc cạnh nằm sai trong một slot, trước tiên cần đưa viên đó lên vùng làm việc U bằng một đoạn mở–đưa ra–đóng slot có chủ đích, kiểm tra Cross và slot khác được phục hồi. Chọn slot chưa giải làm vùng thao tác; không rút viên từ slot đã giải chỉ cho tiện. Khi cả hai ở U nhưng chưa ghép, tách chúng nếu quan hệ đang sai, đặt một viên ra khỏi đường thao tác bằng U, rồi dùng khoảng trống của slot chưa giải để đưa viên kia tới quan hệ cặp đúng. Theo dõi cả hai sticker bên; không giả định cùng màu trên U luôn dùng cùng một chuỗi.' },
      { title: 'Ghép rồi mới chèn, không chèn mù', text: 'Nếu hai viên đã có quan hệ như trong slot đã giải, không cần tách ra ghép lại. Quan sát đường đưa cả khối vào đúng slot: có thể dùng U để đặt cặp ở vị trí tiếp cận, mở mặt bên của slot, đưa cặp vào rồi đóng lại. Chiều mở và U phụ thuộc slot và hướng cặp; chỉ thực hiện khi dự đoán được cả góc lẫn cạnh sẽ vào đúng ô/hướng và phần đã giải sẽ phục hồi. Nếu chưa hình dung được, quay lại nhận diện hoặc tham khảo case đúng điều kiện ở thư viện F2L, không áp dụng một trigger cho mọi cặp.' },
      { title: 'Bảo toàn là điều kiện cuối, không là lời hứa giữa chuỗi', text: 'Trong lúc mở slot, cạnh Cross có thể tạm rời ô; kết thúc toàn đoạn phải phục hồi nó. Sau khi chèn, nhìn cả hai sticker bên của slot mục tiêu, bốn cạnh Cross và mọi slot đã giải trước đó. Nếu target đúng mà slot cũ hỏng thì đoạn đó chưa đạt. Khi sai, dùng ghi chép nước để hoàn tác về trạng thái đã biết hoặc thiết lập lại; không tiếp tục chèn cặp mới trên Cross hỏng. Bài này chưa bao phủ mọi case bằng chỉ dẫn nước xoay cụ thể.' },
    ],
    steps: ['Trên cube có Cross đúng, chọn một slot chưa giải. Gọi tên góc, cạnh bạn cặp, hai tâm đích và các slot đã giải cần giữ.', 'Phân loại: viên kẹt trong slot, hai viên rời trên U, hay cặp đã ghép đúng. Nếu kẹt, lên kế hoạch đưa ra và phục hồi trước; nếu đã ghép, bỏ qua bước ghép.', 'Trước mỗi đoạn thử, ghi nước và dự đoán ô/hướng cuối của cả hai viên. Dùng slot chưa giải làm vùng mở; sau đoạn đưa ra/ghép kiểm tra lại Cross và các slot cũ.', 'Khi cặp đúng quan hệ sticker, tìm đường chèn vào đúng slot; chỉ thực hiện đoạn mở–đưa vào–đóng khi giải thích được vì sao cả hai viên sẽ đúng và phần cũ được phục hồi. Chưa chắc thì dừng, không lặp trigger.', 'Sau toàn đoạn, tự kiểm target và preservation. Đọc đủ màu hai bên của slot mới, kiểm Cross, kiểm từng slot cũ. Chỉ chọn cặp tiếp khi tất cả vẫn đúng; không đo tốc độ trong bài này.'],
    mistakes: ['Lặp trigger bất kể góc/cạnh đang ở đâu và hướng nào.', 'Tách một cặp đã ghép đúng một cách không cần thiết.', 'Dùng slot đã giải làm chỗ trống mà không có kế hoạch khôi phục.', 'Chỉ nhìn slot mới rồi bỏ qua Cross hoặc slot cũ bị phá.'],
    questions: [
      { id: 'already-paired', prompt: 'Cặp đã ghép đúng quan hệ sticker trên U. Bước hợp lý tiếp theo?', options: ['Tách cặp theo thói quen', 'Xác định cách tiếp cận và chèn vào đúng slot với bảo toàn', 'Lặp một trigger đến khi xong'], correct: 1, explanation: 'Không cần ghép lại cặp đúng. Vẫn phải kiểm tra hướng cặp, slot và điều kiện chèn.' },
      { id: 'trapped', prompt: 'Cạnh bạn cặp bị kẹt trong slot chưa giải. Trước khi ghép nên làm gì?', options: ['Chèn góc riêng rồi bỏ qua cạnh', 'Lập đoạn đưa ra có kiểm soát, phục hồi Cross và slot đã giải', 'Dùng cạnh khác trên U'], correct: 1, explanation: 'Phải đưa đúng viên tới vùng làm việc, với mục tiêu và phần cần bảo toàn rõ ràng; không chọn bạn cặp thay thế.' },
      { id: 'finished-slot', prompt: 'Slot mới đúng nhưng một slot đã giải bị hỏng sau toàn đoạn. Đã đạt mục tiêu chưa?', options: ['Đã đạt vì thêm được một cặp', 'Chưa, vi phạm điều kiện bảo toàn', 'Chỉ cần quiz đúng là đạt thực hành'], correct: 1, explanation: 'F2L đòi hỏi target mới và các phần đã giải vẫn đúng sau đoạn hoàn chỉnh. Quiz không chấm thao tác cube thực.' },
      { id: 'unknown-case', prompt: 'Không dự đoán được hướng cặp sau khi chèn, nên làm gì?', options: ['Áp dụng cùng trigger cho mọi case', 'Dừng để nhận diện lại hoặc đối chiếu case có đúng điều kiện', 'Xoay cả cube rồi bỏ qua tâm'], correct: 1, explanation: 'Intuitive F2L dựa trên quan sát và dự đoán. Không có chuỗi chèn mù hợp lệ cho mọi vị trí/hướng.' },
    ],
    summary: 'Nhận diện điều kiện, ghép khi cần rồi chèn có dự đoán. Mỗi đoạn phải đạt target và phục hồi Cross/slot đã giải. Đây là kiến thức quy trình, không phải chứng nhận F2L thực hành hay khóa CFOP đầy đủ.',
  },
]

export const ACADEMY_LESSONS = [...FOUNDATION, ...CFOP_STARTER]
export const ACADEMY_GROUPS = [
  { id: 'foundation', label: 'Foundation', lessons: FOUNDATION },
  { id: 'cfop-starter', label: 'CFOP khởi đầu', lessons: CFOP_STARTER },
]
export const lessonGroup = (id: string) => ACADEMY_GROUPS.find((group) => group.lessons.some((lesson) => lesson.id === id))
export const lessonById = (id: string) => ACADEMY_LESSONS.find((lesson) => lesson.id === id)
export const isPassed = (lesson: AcademyLesson, progress: AcademyProgress | undefined) => progress?.status === 'passed' && progress.contentVersion === lesson.version
export function gradeLesson(lesson: AcademyLesson, answers: Record<string, number>) {
  const score = lesson.questions.filter((q) => answers[q.id] === q.correct).length
  return { score, total: lesson.questions.length, passed: score === lesson.questions.length }
}
export function recommendLesson(progress: AcademyProgress[]) {
  const map = new Map(progress.map((p) => [p.lessonId, p]))
  const unfinished = ACADEMY_LESSONS.filter((l) => !isPassed(l, map.get(l.id)))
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
