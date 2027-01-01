# Handoff — trạng thái dự án và việc cần làm

Cập nhật: 2027-01-02. File này giữ lại context của các phiên làm việc trước, để chuyển sang công cụ khác (Codex, Claude Code…) vẫn làm tiếp được. Quy tắc kỹ thuật và cấu trúc code nằm ở [AGENTS.md](../AGENTS.md).

## Trang hồ sơ và Settings mới (2027-01-02)

- **Người dùng yêu cầu** cấu trúc lại toàn bộ, không chỉ đổi màu: Account thành trang cá nhân giống Facebook và Duolingo, Settings không còn thẻ tài khoản bên trái, bỏ nút chuyển Settings / Account.
- **Account:** ảnh bìa, ảnh đại diện, tên (bấm bút để sửa), tháng tham gia, ngôn ngữ đang học; bên dưới là thống kê, huy hiệu, hoạt động gần đây, tiến độ khoá học và lịch streak. Chỉ chủ tài khoản xem được; trang công khai và theo dõi bạn bè để sau.
- **Ảnh:** có 8 con vật và 6 ảnh bìa tự vẽ, hoặc tải ảnh riêng lên. Ảnh riêng nằm trong bảng `profile_pictures`, chỉ chủ đọc được. `20270102000000_profile_pictures.sql` đã chạy trên Supabase thật ngày 2027-01-02; project Supabase khác phải tự chạy file đó.
- **Settings:** ba mục General, Learning, Account and data. Người dùng muốn đơn giản: đã bỏ Daily goal, Study plan và phần "Advanced"; Learning chỉ còn bốn cài đặt viết.
- **Language (Tiếng Việt / English)** là ngôn ngữ dùng để học, không phải ngôn ngữ đang học. Đổi toàn bộ giao diện (nút, menu, thông báo, câu hỏi quiz; bản dịch ở `src/data/vi.json`) và nghĩa của từ trong khoá tiếng Trung. **Chưa dịch:** tên unit và tên bài, ngữ pháp, câu ví dụ, tình huống trong quiz, trang Privacy, Terms và phần ghi nguồn sang tiếng Việt; chuyện chữ Hán và bộ thủ sang tiếng Anh; từ tiếng Hàn.

## Chữ 关 và 没关系 (2027-01-01)

- **Theo lời người dùng:** 关 dạy nghĩa gốc "chốt cửa, then cài cửa", phần giải thích nằm trong mục đóng "More about 关"; 没关系 giải thích qua 关系. Đây là nguyên văn của người dùng, đừng rút gọn.
- **没** giải thích theo lời người dùng: bàn tay lặn xuống xoáy nước mò tìm vật bị rơi.
- **Mục "More about …"** chỉ hiện ở slide của chính chữ đó, không hiện ở chữ khác hay slide cả từ.

## Tiền là xu đồng cổ (2027-01-01)

- **Người dùng chọn** xu đồng cổ lỗ vuông thay cho ngọc trai (trong app ghi là "coins"); số dư cũ giữ nguyên.
- **Nhận thưởng:** xu bung ra từ nút Collect rồi bay lên ô tiền, tiếng như lụm đồ trong game, không phải tiếng leng keng. Áp dụng cho nhiệm vụ, rương, huy hiệu; mua đồ thì không.

## Trang Rewards và Flashcards thiết kế lại (2027-01-01)

- **Người dùng yêu cầu** giữ nội dung, làm đẹp trang Rewards và ba biểu tượng lửa, ngọc trai, tia sét; trước đó là trang Flashcards (bấm vào bộ thẻ là học luôn).
- **Đã bỏ theo yêu cầu:** dòng hướng dẫn gõ pinyin, nút "Can’t type now", và tiêu đề, mô tả, nút "Go to your next lesson" trên bản đồ Lessons.

## Flashcard có sẵn và thanh bên trái (2027-01-01)

- **Người dùng yêu cầu** chỉ các set có sẵn mới được thưởng, bộ tự tạo thì không; bỏ Home khỏi thanh bên trái vì logo đã dẫn về trang chủ. Trên điện thoại vẫn giữ Home ở thanh dưới.
- **Đã có** 5 set tiếng Trung, mỗi set 20 từ: gia đình, ăn uống, thời gian (HSK 1), đi lại (HSK 2), cơ thể và sức khoẻ (HSK 3). Mỗi set thưởng một lần mỗi ngày, để không học lại liên tục lấy điểm; đây là lựa chọn của mình, người dùng chưa duyệt.
- **Tiếng Hàn** chưa có set nào, nên flashcard tiếng Hàn hiện không có thưởng.

## Gõ pinyin ra chữ Hán (2027-01-01)

- **Người dùng yêu cầu** bài tập gõ pinyin trên bàn phím thường rồi web đổi sang chữ Hán, gồm viết cả câu và trả lời câu hỏi bằng lời của mình; đã bỏ dạng điền một từ. Bàn phím phải chạy y như bàn phím tiếng Trung thật.
- **Đã có, chỉ HSK 1:** cuối mỗi phần bài (1–2 câu) và cuối lượt ôn. Câu và đáp án ở `src/data/chinese/hsk1-typing.txt`, viết tay, chưa có người bản ngữ soát. Lượt ôn HSK 1 cũng hỏi khoảng nửa số từ trong câu.
- **Chưa có AI chấm** câu trả lời tự do: người dùng quyết định để sau, tạm thời chấm bằng thuật toán. Hiện so với các mẫu đã viết; câu lạ thì hiện câu mẫu để tự so, không tính sai. AI phải gọi từ máy chủ (khoá không được nằm trong app), cần đăng nhập, giới hạn mỗi ngày, trần chi phí và ghi vào trang Privacy.
- **Chưa thử** trên điện thoại thật.

## Gamification (2027-01-01)

- **Người dùng yêu cầu** tính năng gamification giống Duolingo nhưng mang thương hiệu Globally: lửa streak, giải đấu, huy hiệu, tiền tệ. Yêu cầu này **thay cho** quyết định cũ "không thêm cơ chế game" ở mục 1.
- **Đã có** ở `/rewards`: XP, streak kèm lịch và khiên giữ streak, ngọc trai (tiền tệ), 3 nhiệm vụ mỗi ngày và rương, thử thách tháng, 9 huy hiệu nhiều cấp, cửa hàng, giải đấu tuần 10 hạng. Tiến độ cũ được tính vào huy hiệu.
- **Cố ý không có:** tim/năng lượng (vì không khoá bài), đối thủ giả, mua ngọc bằng tiền.
- **Giải đấu đã mở** trên Supabase thật (đã chạy `20270101000000_leagues.sql` ngày 2027-01-01). Project Supabase khác phải tự chạy file đó, nếu không trang League báo chưa mở.
- **Lưu ý:** tên hiển thị trong giải đấu chưa có bộ lọc từ xấu hay nút báo cáo. Mức XP, giá và thưởng là ước lượng, chưa đo với người học.

## Web thật và đăng nhập (2027-01-01)

- **Web:** https://globally-app.vercel.app, project Vercel `globally-app` của người dùng, tự deploy khi push lên `origin` (`FilPTNK/chineseLearningApp`, GitHub của người dùng). `hgt` (HGTNewCoder) có Vercel riêng. Người dùng muốn mỗi lần push thì push lên cả hai.
- **Đăng nhập** chạy với Supabase của người dùng: hai biến `VITE_SUPABASE_*` ở môi trường Production, Site URL và Redirect URL đã có địa chỉ này; localhost vẫn được giữ.
- **Còn lại trước khi mời người lạ:** SMTP riêng để gửi email xác nhận, `VITE_CONTACT_EMAIL`.

## Đường thanh điệu (2027-01-01)

- **Người dùng thích** đường cao độ trong trang nghe thử giọng và muốn đưa vào web cho đẹp hơn: `ToneLine.tsx`, có ở trang Sounds và câu nghe âm trong Unit 1, bấm nghe thì đường tự chạy. Chỉ là hình, không giảng lý thuyết.

## Giọng dự phòng tiếng Trung và bộ yì (2027-01-01)

- **Người dùng chốt:** giọng của trình duyệt là giọng chính, giọng E (Kokoro số 32) là giọng dự phòng cho máy không có giọng tiếng Trung, ví dụ khi mở link ngay trong app Facebook trên Android. Bản ghi âm của Đài Loan đã bỏ hẳn, cả phần ghi nguồn.
- **Giọng dự phòng đọc** các âm của trang Sounds, mọi từ HSK 1, từng chữ, phần gợi âm và bộ thủ. Câu và hội thoại chưa có. Cách tạo thêm: `scripts/voice/README.md`.
- **Đã đo, chưa ai nghe hết:** thanh điệu, phụ âm đầu và độ dài được máy đo; chưa có người bản ngữ nghe.
- **Bộ yì (阝 bên phải)** dạy lại theo nội dung của người dùng: 邑 = 囗 tường thành + 卩 người quỳ, rút gọn thành 阝, rồi so với bộ fù (阝 bên trái). Nguyên văn nằm trong mục đóng "More about 阝", đừng viết lại.

## Study plan theo từng tuần (2026-12-31)

- **Người dùng yêu cầu** chỉ hiện một tuần; học xong hết tuần đó mới tạo tuần mới; học vượt thì tuần sau nhiều hơn; học chậm thì giữ nguyên, không đổi gì; bấm được nội dung của các ngày kế tiếp; không có nút "keep going".
- **Cách tính tốc độ:** số ngày có bài mới trong tuần chia cho số ngày học đã trôi qua đến lúc xong, tối đa gấp 2 mỗi tuần, tổng tối đa gấp 4 và 3 giờ mỗi ngày. Không bao giờ giảm.
- **Lưu ở** `week` trong cài đặt plan (`src/lib/studyWeek.ts`), nên đồng bộ được mà không cần sửa Supabase. Từ ôn vẫn theo lịch nhớ và chỉ hiện ở hôm nay.
- **Đổi cài đặt** (cấp, số phút, checkpoint) thì tuần được làm lại từ hôm nay; chỉ đổi ngày đích thì tuần giữ nguyên.

## Đủ TOPIK 1–6 và sửa nét Hangul (2026-12-31)

- **Người dùng yêu cầu** viết nốt các cấp TOPIK còn lại, sửa nét chữ ㅅ và các khe hở giữa nét, bỏ thẻ từng chữ cái (silent, a, n) từ TOPIK 1, hoạt ảnh chậm lại ở cả hai ngôn ngữ.
- **Nội dung mới:** TOPIK 3 (unit 17–23, 42 bài, 305 từ), TOPIK 4 (24–30, 42 bài, 301 từ), TOPIK 5 (31–36, 36 bài, 258 từ), TOPIK 6 (37–42, 36 bài, 258 từ). Toàn khoá có 252 bài, 1.927 từ. Bảng ngữ pháp theo unit ở `docs/research/korean-curriculum.md`.
- **Chưa có người bản ngữ soát.** TOPIK 5 và 6 cần soát kỹ nhất vì có nhiều văn phong cổ và trang trọng.
- **Số từ trong Lessons ít hơn nhiều so với kỳ thi** TOPIK 3–6; phần còn lại nằm trong Dictionary.
- **Thẻ từng chữ cái** chỉ còn trong các unit Hangul. ㅇ câm đã được dạy ở unit nguyên âm và phụ âm.
- **Tải trang:** bài tiếng Hàn chỉ tải khi mở phần tiếng Hàn. Sửa bài xong phải chạy `npm run course`.

## Lessons tiếng Hàn chia theo TOPIK 1 và 2 (2026-12-31)

- **Người dùng yêu cầu** chia Lessons tiếng Hàn theo cấp TOPIK, dựa trên giáo trình bài bản, làm TOPIK 1 và 2.
- **TOPIK 1:** unit 1–9, 54 bài, 472 từ (6 unit cũ cộng 3 unit mới 7–9). **TOPIK 2:** unit 10–16, 42 bài, 333 từ. Hangul vẫn là tab đầu. Tiến độ cũ giữ nguyên, kế hoạch đã lưu với tên `Part 1` tự chuyển thành `TOPIK 1`.
- **Căn cứ:** 45 điểm ngữ pháp cấp 1 và 45 điểm cấp 2 theo Chương trình chuẩn tiếng Hàn quốc tế, lấy từ hai trang tổng hợp (không mở được bản gốc của Viện Quốc ngữ). TOPIK không có danh sách chính thức. Chi tiết ở `docs/research/korean-curriculum.md`.
- **Số từ còn ít hơn chuẩn** (khoảng 735 từ cấp 1 và 1.100 từ cấp 2); phần còn lại nằm trong Dictionary.
- **Nét chữ Hangul:** hết đường cắt giữa các nét; góc vuông khít.
- **Study plan** hiện phần trăm hoàn thành của hôm nay (tính theo thời gian), không hiện phần trăm đúng.
- **Chưa có người bản ngữ soát** 60 bài mới.

## Luyện nghe âm tiếng Trung, đợt 2 (2026-12-31)

- **Người dùng muốn** đưa thanh điệu, phụ âm, nguyên âm trở lại dưới dạng thực hành: nghe rồi chọn. Không hỏi lý thuyết, không có trang giảng.
- **Unit 1:** mỗi phần có 1–2 câu "Which one did you hear?" lấy từ các từ của bài (riêng phần cuối bài số có thể không có, vì đã đủ câu). Âm được phát là ngẫu nhiên trong nhóm. Trả lời xong thì nghe lại từng lựa chọn để so. Nút "Can't listen now" bỏ các câu nghe còn lại, không tính sai.
- **Trang luyện âm** `/zh/sounds`: 8 nhóm âm, lượt 10 câu. Không lưu điểm. Vào từ Lessons và trang chủ.
- **Một giọng xuyên suốt** (người dùng yêu cầu, đừng thêm giọng khác): giọng tiếng Trung của trình duyệt, cũng là giọng đọc từ trong bài. Mỗi âm được đọc qua một chữ Hán (`SPOKEN` trong `sounds.ts`). Người dùng chê bản ghi âm vì thanh 3 bị kéo dài (trung bình 1,27 giây, thanh 4 chỉ 0,66 giây).
- **(Đã thay bằng giọng E, xem mục trên)** Bản ghi âm chỉ là dự phòng cho máy không có giọng tiếng Trung, chỉ còn giọng nữ: `public/sounds`, tải bằng `npm run sounds`. Nguồn: tập dữ liệu 5961 của Bộ Phát triển số Đài Loan, giấy phép dữ liệu mở v1.0, dùng thương mại được nhưng **bắt buộc ghi nguồn** (About và `SOURCE.txt`, đừng xoá).
- **Không dùng** lu, lü, nu, nü, e, er: nguồn dùng chung một file cho hai âm nên không biết là âm nào.
- **Chưa có người bản ngữ nghe thử** cả hai nguồn âm.

## Câu hỏi áp dụng từ vựng, đợt 1 (2026-12-31, đã push lên `hgt`)

- **Người dùng thấy** quiz dạy từ tốt nhưng chưa dạy cách dùng, và đã duyệt kế hoạch ba đợt.
- **Đợt 1 đã làm (chỉ HSK 1):** câu dùng từ trong câu hoặc tình huống tăng từ 18% lên 42%, số câu mỗi phần giữ nguyên (khoảng 15). Bốn dạng: điền từ mới vào câu, chọn câu đáp lại, tình huống thì nói gì, xếp câu có mảnh thừa.
- **Dữ liệu:** `src/data/chinese/hsk1-uses.txt`, viết tay, chưa có người bản ngữ soát.
- **Đợt 3, chưa làm:** thu giọng, nghe lại, vẽ đường thanh điệu trong trình duyệt, không tính điểm.

## Sửa bài 3 và thêm bài tập bộ thủ (2026-12-31, đã push lên `hgt`)

- **Chữ 对 và 对不起:** theo yêu cầu người dùng, 对 chỉ dạy nghĩa "đối, đối mặt"; 对不起 = 对 đối mặt + 不起 không nổi; slide cuối nói rõ 起 là dậy, lên, 不起 là không lên được, tức là không nổi (người dùng từng nhầm 起 với 走). Nguồn gốc và nghĩa "đúng" nằm trong mục đóng "More about 对" dưới hoạt ảnh (`more` trong `characters.ts`, thêm được cho chữ khác). Nội dung mục này là nguyên văn của người dùng, đừng rút gọn hay viết lại. Lưu ý: Thuyết Văn chỉ giảng 對 là "đáp lời", không nói tới đèn; đã báo người dùng. Bộ yòu (又) dạy ở bài "We are all friends", trước 朋友.
- **Chữ 没:** nói rõ chữ cổ vẽ xoáy nước (nay thành 几) trên bàn tay (又). **Hình bộ shuǐ (水)** vẽ lại theo ý người dùng: nhìn từ trên xuống, sông chính chạy thẳng ở giữa, hai bên là nhánh sông rộng đều chảy ra tới mép, không vuốt nhọn cho giống nét chữ.
- **Số 4, 5 và 10** có mục mở rộng, nguyên văn của người dùng; các số khác không cần.
- **Bỏ mọi phần dạy âm** (thanh điệu, phụ âm, nguyên âm, biến điệu) và câu hỏi về cách phát âm, theo yêu cầu người dùng; đừng thêm lại. Unit 1 giờ là "Greetings and numbers"; bốn bài đầu là "Saying hello", "Saying thank you", "Saying sorry", "Please, and no thank you". Giữ slug cũ để không mất tiến độ. Câu hỏi chọn pinyin của một từ vẫn còn.
- **Bài tập bộ thủ:** mỗi bộ mới được hỏi nghĩa ngay trong phần đó, còn chỗ thì hỏi thêm câu nhìn hình chọn bộ; phần sau nhắc lại một bộ. Áp dụng cho mọi bài HSK 1.

## Âm thanh Hangul, bước 1 (2026-12-31, đã push lên `hgt`)

- **Người dùng báo** nghe rõ "o" mà đáp án là eu, nghe "na" mà đáp án là r/l. Lý do: giọng máy của trình duyệt đọc âm tiết lẻ không rõ.
- **Đã sửa:** không còn câu nghe rồi chọn cho chữ cái và âm tiết đơn; nút nghe đọc từ ví dụ ("Hear it in 나라"), cả ở bảng chữ trong Dictionary. Hoạt ảnh chỉ đọc cả từ, không đọc từng âm tiết.
- **Bước 2, chờ người dùng:** ghi âm thật 39 âm tiết của 40 chữ cái (nên nhờ một người Hàn, xin phép dùng thương mại), rồi mở lại câu nghe. Wikimedia Commons chỉ có 11/39 âm; bộ của Ohio State cấm dùng thương mại.

## Trang Account mới (2026-12-30, đã push lên `hgt`)

- **Người dùng yêu cầu** trang Account giống Facebook hoặc Claude, và không mất thanh điều hướng khi vào đó.
- **Điều hướng:** Settings, Account, About, Privacy, Terms giờ giữ thanh Home, Plan, Lessons… của ngôn ngữ dùng gần nhất. Chỉ trang chọn ngôn ngữ lần đầu là không có.
- **Trang Account:** thẻ hồ sơ bên trái, bên phải là ba nhóm Personal info, Sync, Your data; mỗi dòng một nút, form mở ngay dưới dòng. Chức năng giữ nguyên.
- Settings vẫn theo kiểu cũ.

## Bộ zǒu (走) dạy theo cấu tạo (2026-12-30, đã push lên `hgt`)

- **Người dùng yêu cầu** không viết 走 đè lên hình người chạy nữa mà phân tích: phần trên là người vung hai tay, phần dưới 止 là bàn chân, ghép lại là người đang chạy.
- Dữ liệu ở `BUILT` trong `src/lib/radicalScenes.ts`; bộ khác muốn dạy kiểu này thì thêm một mục và hình cho từng phần. Hiện chỉ có 走.
- **Theo góp ý của người dùng**, bộ dà (大) và zhǐ (止) được dạy ngay trước 走 ở bài 3, vì chú thích của 走 nhắc tới chúng (`needs`). Trước đó chúng nằm ở bài 10 và 31.

## Tiếng Hàn ngang tiếng Trung, bản đồ K-pop (2026-12-30, đã push lên `hgt`)

- **Người dùng yêu cầu** chủ đề K-pop cho Lessons tiếng Hàn và đưa mọi tính năng bên Trung sang bên Hàn, trừ phần bộ thủ. Người dùng muốn biểu tượng ai cũng biết như K-pop, không phải hanok.
- **Bản đồ:** `Concert.tsx`. Unit là sân khấu, bài là lightstick, mỗi phần xong thì sáng một đèn. Tự vẽ hoàn toàn, không dùng tên hay mẫu lightstick của nhóm nhạc thật.
- **Bài học:** 13 unit Hangul và 36 bài Phần 1 chia phần ngắn, tối đa 3 chữ hoặc từ mới mỗi phần. Từng âm tiết được viết ra rồi sáng từng chữ cái kèm âm. Có trang viết và câu viết tay ở Hangul và Unit 1.
- **Nét Hangul** ghép từ 40 chữ cái trong `jamo.ts` (`src/lib/hangulStrokes.ts`), nên mọi khung viết dùng được cho tiếng Hàn mà không cần tải dữ liệu.
- **Ngoài ra đã có:** Study plan `/ko/plan`, Dictionary `/ko/dictionary`, luyện viết `/ko/practice`, biểu đồ tiến độ ở trang chủ.
- **Đã bỏ tab Review** theo yêu cầu người dùng, làm như bên Trung: số thẻ đến hạn hiện trên Lessons, vào ôn từ trang chủ hoặc nút trong Lessons.
- **Không có ở bên Hàn:** câu ví dụ thu âm sẵn và nghĩa tiếng Việt, vì chưa có dữ liệu.
- **Chưa kiểm tra:** giọng đọc tiếng Hàn (máy này không có), viết trên điện thoại thật, người bản ngữ soát.

## Study plan (2026-12-30, đã push lên `hgt`)

- **Người dùng yêu cầu** làm study plan giống Aniko (aniko.ai/sat/study-plan), kèm trang cài đặt, thêm spaced repetition. Tiếng Hàn sau đó cũng có.
- **Trang:** `/zh/plan` (lịch theo tuần, việc hôm nay, số ngày còn lại) và `/zh/plan/settings` (cấp, ngày đích, phút mỗi thứ, checkpoint, làm lại kế hoạch; dự đoán ngày xong cập nhật khi chỉnh). Trang chủ có thẻ "Today's plan". Trên điện thoại vào từ trang chủ vì thanh dưới chỉ chứa 5 mục.
- **Cách tính:** `src/lib/studyPlan.ts` chạy trước lịch ôn Leitner, mỗi ngày xếp từ đến hạn trước rồi mới tới bài mới. Không lưu lịch, chỉ lưu cài đặt và nhật ký việc đã xong, nên không cần sửa Supabase.
- **Người dùng đã yêu cầu bỏ** phần Focus (tỉ lệ bài mới/ôn, chọn loại ôn) và mục "How words come back", đừng thêm lại. Tỉ lệ cố định: ôn tối đa 40% thời gian mỗi ngày khi còn bài mới.
- **Gộp dòng (2026-12-31):** người dùng chê trang quá dài vì mỗi phần học là một thẻ. Giờ mỗi ngày có một dòng cho mọi việc đã xong (không kèm phần trăm) và một dòng cho các bài mới, trang chủ cũng vậy. Đừng liệt kê từng phần lại.
- **Chưa đo:** số phút mỗi việc là ước lượng (ôn 12 giây một thẻ, viết 24 giây một từ, mỗi phần bài 5 phút cộng 1 phút mỗi từ mới).

## Dictionary: gộp Vocabulary và Radicals (2026-12-30, đã push lên `hgt`)

- **Người dùng yêu cầu** gộp hai trang, bỏ số nét, một ô tìm kiếm chung, bộ thủ dạy bằng hình như trong Lessons. Trang mới là `/zh/dictionary`; link cũ tự chuyển. Tiếng Hàn sau đó cũng có Dictionary.
- **Tìm kiếm** theo chữ Hán, pinyin, tiếng Anh, tiếng Việt. Nghĩa tiếng Việt chỉ có cho 3.557 từ HSK 1–5 đã soạn trong khoá học.
- **Bộ thủ:** 59 bộ có hình và hoạt ảnh của Lessons; 155 bộ còn lại chưa có hình, chỉ viết từng nét rồi cho chữ ví dụ nếu có.

## Màn hình hoàn thành và loading (2026-12-30, đã push lên `hgt`)

- **Người dùng yêu cầu** màn hình chúc mừng bớt trống và loading theo kiểu myerp-stagging.ideas.edu.vn nhưng chủ đề Globally.
- **Hoàn thành:** `FinishScreen.tsx`, dùng cho mọi bài học, lượt ôn, flashcard và luyện viết của cả hai ngôn ngữ.
- **Người dùng đã yêu cầu bỏ** câu "x of y right on the first try" và ô "First try", đừng thêm lại. Vòng điểm phần trăm vẫn giữ.
- **Loading:** màn hình mở web nằm ngay trong `index.html` (quả cầu xoay, logo, lời chào các thứ tiếng); bản nhỏ là `Loading.tsx`.

## Chia bài HSK 1 thành nhiều lượt ngắn (2026-12-29, đã push lên `hgt`)

- **Người dùng yêu cầu** vì một bài dồn quá nhiều từ. Bản 1 dồn từ vào các phần đầu và bị người dùng trả lại. **Bản 2 (hiện tại):** từ mới chia đều cho mọi phần, tối đa 3 từ mỗi phần (9 từ → 3/3/3). 40 bài HSK 1 thành 146 phần, 10–18 câu hỏi mỗi phần. HSK 2–5 và tiếng Hàn giữ nguyên; bật thêm cấp bằng `SPLIT_LEVELS` trong `src/lib/lessonParts.ts`.
- **Thắp đèn:** mỗi phần xong thì một đèn trên tháp sáng; đủ đèn thì tháp mới vàng và sang bài sau. Đèn chỉ là ô cửa đen chuyển sang vàng; người dùng đã yêu cầu bỏ hình ngọn lửa trong cửa, đừng thêm lại. Tháp là `src/components/LessonTower.tsx`. Người dùng đã yêu cầu bỏ trang bài học ở giữa (2026-12-30): chạm tháp là vào thẳng phần kế tiếp như Duolingo, xong thì về lại đúng tháp trên bản đồ; bài đã xong thì mở phần ôn mọi từ.
- **Tường thành tự xây theo tay cuộn** (2026-12-29): `src/components/useWallScroll.ts` và `src/lib/wallScroll.ts`. Móng, thân, mặt gạch xây dần; tháp và cổng nhô lên. Tất cả tính từ vị trí cuộn, không ghim màn hình, không thêm thư viện, không có nền. Bật giảm chuyển động thì mọi thứ đứng sẵn. Người dùng đã yêu cầu bỏ hình lữ khách đi trên tường, đừng thêm lại.
- **Luyện viết trong Unit 1** (2026-12-30, lấy ý tưởng từ app ScriptPad): trang viết sau từ mới (tô → cho nét đầu → tự viết) và ba dạng câu `write`, `finish` (viết phần còn thiếu), `dictate` (nghe rồi viết, cần giọng đọc). Người dùng chỉ yêu cầu Unit 1; bật thêm unit bằng `WRITING_UNITS` trong `src/lib/writing.ts`. Bố cục người dùng đã duyệt: một ô lớn ở giữa, ba bước nhỏ bên dưới, viết xong thì thẻ thu lại thành một hàng. Chưa có hình minh hoạ từ. Chưa đo thời gian với người học thật.
- **Dấu tiến độ** đổi thành `part:1/4`; dấu `part:1` của bản 1 bị bỏ qua, thẻ từ đã học vẫn còn.
- **Đặc tả:** `company/learning/thiet-ke-chia-luot-hsk1.md`, mục "Bản 2" (chỉ có trên máy này). Hai dạng câu mới: `pick` (thấy nghĩa, chọn chữ) và `match` (nối cặp).
- **Ôn ngắt quãng:** từ cũ đến hạn trộn vào từng lượt; đúng khi chưa đến hạn thì không lên hộp.
- **Tiến độ cũ còn nguyên**, không có migration. Bài đã xong trước đây tính là xong mọi lượt.
- **Cần làm tiếp:** đo thời gian thật với người học; người bản ngữ xem danh sách `NEAR` trong `src/lib/clashes.ts` và cách đổi thanh trong câu `read`.

## 0.0a Đổi tên thành Globally và đội agent (2026-12-25)

- **Tên và logo:** Glyphwise đổi thành **Globally**. Logo là quyển sách mở trong bong bóng hội thoại (học và nói). Người dùng đã loại các hướng chữ G (giống Grammarly), chữ Hán và máy bay (giống app du lịch). Hình gốc ở `src/lib/logo.json`; `npm run icons` tạo lại icon.
- **Đội agent** (mở rộng 2026-12-26): skill `globally` ở `.claude/skills/` là điều phối, chạy ngay trong phiên chính vì subagent không hỏi được người dùng; `CLAUDE.local.md` nhắc phiên mới nạp skill này. Các ban ở `.claude/agents/`: `learning-expert`, `product-engineer`, `reels-producer`, `marketing-planner`, `founder-assistant`. Bảng việc chung ở `company/board.md`. Skill marketing lấy từ coreyhaines31/marketingskills (MIT). Không agent nào được tự đăng bài hay tiêu tiền.
- **Hồ sơ công ty** ở `company/`, video ở `video/`. Cả hai và `.claude/` đều bị git bỏ qua vì repo công khai, nên chỉ có trên máy này.
- **Tài khoản thật** đầu tiên đã đăng ký, có hồ sơ trên Supabase. Chưa thử tài khoản thứ hai và xoá tài khoản trên project thật.

## 0.0 Thương mại hoá, bước 1: tài khoản trên Supabase thật (2026-12-25)

- **Project Supabase** bị tạm dừng do gói Free không có hoạt động; đã khôi phục và chạy `supabase/setup.sql`. Site URL và Redirect URL đang là `localhost:5173`; phải thêm domain thật khi deploy.
- **Đã thêm:** hỏi gộp tiến độ khách vào tài khoản, hồ sơ tự tạo (tên, ngày tạo, ngôn ngữ), tải dữ liệu, xoá tài khoản, giới hạn dung lượng, trang `/privacy` và `/terms` (bản nháp, chưa có người rành luật xem).
- **Test bảo mật** `database.test.ts` chạy đúng file SQL đó trên Postgres (PGlite) với hai tài khoản.
- **Còn lại trước khi mở cho công chúng:** thử luồng thật với hai tài khoản, SMTP riêng, `VITE_CONTACT_EMAIL`, deploy, nâng gói để project không bị tạm dừng. Google đang tắt và nút đăng nhập Google không hiện trong app. Chưa có thanh toán.

## 0. Mới nhất (2026-12-24, phiên 8): viết tiếp HSK 3 → 7–9

Người dùng đã duyệt: viết liền từ HSK 3 đến HSK 7–9, xong cấp nào thì kiểm tra, commit và push cấp đó lên remote `hgt`.

- **Đã xong HSK 5:** 11 unit (29–39), 108 bài, 1.579 từ (bổ sung 32 từ còn thiếu so với đề cương), 431 chữ, đủ 70 điểm ngữ pháp (340–409).
- **Đã xong HSK 4:** 9 unit, 73 bài, 990 từ (bổ sung 18 từ còn thiếu so với đề cương), 441 chữ.
- **Đã xong HSK 3:** 6 unit, 48 bài, 491 từ, 284 chữ. Chi tiết ở `docs/research/chinese-curriculum.md`.
- **Dữ liệu tải theo unit:** app chỉ mang theo mục lục, mỗi unit là một file trong `public/course/` do `npm run course` tạo ra.
- **Tiếp theo:** HSK 6, 7–9. Đề cương chính thức có thêm từ mà app còn thiếu (khoảng 93 và 686 từ), nên bổ sung vào `MISSING` khi viết từng cấp.
- **Tên bộ và chữ thành phần ghi bằng pinyin** ("Bộ xīn", "Chữ nǐ"), theo yêu cầu người dùng; không dùng tên Hán Việt như "Bộ Tâm". Cách đọc nằm ở `src/lib/partNames.ts`. Trang Radicals vẫn giữ tên Hán Việt.
- **Dạy bộ thủ bằng hình trong Lessons:** 59 bộ, đủ các bộ vẽ được hình của HSK 1, mỗi bộ đứng ngay trước từ đầu tiên có nó. Người dùng đã duyệt kiểu này: không mô tả hình, không biến hình, không giải thích nét; slide dạng khác chỉ dành cho bộ đổi hẳn hình (人 → 亻). Theo góp ý của người dùng, 23 bộ mà nét hiện đại không giống hình (gồm mọi bộ con vật) không viết chữ đè lên hình nữa, mà đặt cạnh nhau: hình → chữ cổ → chữ hiện tại. Chữ cổ lấy từ mẫu giáp cốt văn thật trên Wikimedia (`src/lib/ancientCharacters.ts`), hình vẽ phải giống chữ cổ. Các bộ trừu tượng (一, 厶, 冖, 彡…) không có thẻ. Bộ mới của HSK 2 trở lên (足, 衣, 车, 立…) chưa làm.
- **Chưa có người bản ngữ soát** nội dung.

## 0.0d Phiên 7 (2026-12-24): roadmap dọc và khoá HSK 2

Đã commit và push lên remote `hgt`. Người dùng đã duyệt nội dung và kiểu phân tích chữ của HSK 1, dặn giữ nguyên cách làm đó.

- **Lessons dạng roadmap dọc** cho cả hai ngôn ngữ (`src/components/Roadmap.tsx`, `src/lib/roadmap.ts`), thay lưới thẻ. Unit là mốc, bài là nút tròn trên một đường uốn; có tab cấp độ và nút nhảy tới bài tiếp theo. Không khoá bài, không điểm hay cấp bậc.
- **Khoá HSK 2:** 6 unit, 30 bài, 197 từ (`unit8.ts`, `unit10.ts`, `unit12.ts`), thêm phân tích cho 123 chữ mới.
- **Đối chiếu đề cương chính thức:** HSK 1 thêm 6 từ còn thiếu (đủ 300); sửa nghĩa tiếng Anh của 45 từ HSK 2.
- **Chưa có người bản ngữ hay người rành chữ Hán soát** câu ví dụ và lời giải thích.
- **Roadmap Vạn Lý Trường Thành:** Lessons tiếng Trung (HSK 1 và 2) vẽ con đường thành tường thành nhìn từ trên cao (`GreatWall.tsx`). Người dùng đã yêu cầu bỏ background núi rừng, đừng thêm lại. Tiếng Hàn giữ con đường cũ.
- **Tiếp theo:** HSK 3 (khoảng 45 bài) hoặc tiếng Hàn Phần 2, chờ người dùng chọn.

## 0.0c Phiên 6 (2026-12-23): Lessons tiếng Trung dạy từng từ bằng hoạt ảnh

Đã commit và push lên remote `hgt` (cùng với phần của phiên 5 bên dưới).

- **Người dùng yêu cầu:** bỏ trang danh sách "New words", dạy từng từ một và phân tích chữ như video; hội thoại đưa ra cuối, tô đỏ từ mới kèm nghĩa; quiz giữ nguyên. Chưa cập nhật theo đề cương HSK 3.0 gốc.
- **Flow mới (chỉ tiếng Trung):** mở bài → từng từ → ngữ pháp → quiz → hội thoại → xong. Tiếng Hàn giữ flow cũ.
- **Phần gợi âm** chỉ nói một câu: là phần gợi âm, đọc thế nào. Mẹo nhớ tự nghĩ ra phải ghi "Mẹo nhớ". Chữ không phân tích được thì chỉ viết và đọc.
- **Người dùng đã duyệt mẫu** (Unit 2 bài 1 và 休息), nên đã viết đủ: 248 chữ trong `src/data/chinese/characters.ts` (159 chữ tách thành phần, còn lại chỉ viết nét, có câu gợi hình nếu là chữ tượng hình) và nghĩa tiếng Việt của 294 từ trong `words.ts`.
- **Slide đầu của mỗi chữ** có ngay pinyin và nghĩa; từ một chữ không còn slide cuối lặp lại. Đã bỏ hết âm Hán Việt theo yêu cầu người dùng, đừng thêm lại.
- **Chưa có người rành chữ Hán soát** các lời giải thích.
- **Tiếp theo:** HSK 2 (cần viết bài, từ và phân tích chữ), hoặc đối chiếu đề cương HSK 3.0 gốc. Chờ người dùng chọn.

## 0.0b Phiên 5 (2026-12-22): HSK 3.0, khoá HSK 1, từ vựng TOPIK

Đã commit và push lên remote `hgt` cùng phiên 6.

- **Tiếng Hàn:**
  - Phiên âm tách theo âm tiết ở mọi nơi (`an nyeong ha se yo`).
  - Tab **Vocabulary**: bảng chữ Hangul, rồi 11.064 từ chia TOPIK 1–6. Nguồn là từ điển krdict (CC BY-SA 2.0 KR, đã ghi ở About); cách chia 6 cấp là ước lượng, không phải danh sách chính thức. Bỏ tab Chart.
  - **Flashcards** như bên tiếng Trung, có bộ thẻ tự tạo.
- **Tiếng Trung:**
  - Từ vựng theo HSK 3.0: 10.057 từ, 1.009 bài, thêm HSK 7–9. Thẻ của từ đã học được giữ nguyên, kể cả 189 từ bị loại.
  - **Lessons:** khoá HSK 1 gồm 7 unit, 40 bài, nội dung tự viết. Nghiên cứu và khung HSK 2–6 ở `docs/research/chinese-curriculum.md`.
  - Thẻ của khoá học dùng id `zh:…`, ôn ở `/zh/review`, tách khỏi hàng ôn viết chữ.
- **Tiếp theo:** người dùng soát chất lượng HSK 1 trước khi viết HSK 2. Tiếng Hàn Phần 2 (A2) làm sau.

## 0.0a Phiên 4 (2026-12-22): khoá tiếng Hàn sơ cấp, Phần 1

- **Đã push** 3 commit lên https://github.com/HGTNewCoder/chineseLearningApp (remote `hgt`; `origin` vẫn là repo gốc FilPTNK). Phần việc dưới đây đã commit và push.
- **Nghiên cứu giáo trình:** `docs/research/korean-curriculum.md` (Mirinae Lv.1–2, Sejong, KIIP, TTMIK, TOPIK I). Người dùng đã duyệt và chọn làm Phần 1 trước.
- **Phần 1 (A1):** 6 unit × 6 bài, bài thứ 6 mỗi unit là bài ôn. Tổng 305 từ.
  - Dữ liệu ở `src/data/korean/unit1–6.ts`. Giải thích ngữ pháp bằng tiếng Anh, gom bài theo chủ đề (hai lựa chọn mặc định, người dùng không phản đối).
  - Mỗi bài: mục tiêu → hội thoại (ẩn/hiện tiếng Anh) → từ mới → ngữ pháp (bảng quy tắc, ví dụ) → quiz → xong.
  - Dạng câu hỏi mới: nghĩa của từ, điền chỗ trống, chọn dạng chia đúng, xếp câu, chọn câu đúng nghĩa, nghe câu.
  - `src/lib/koreanGrammar.ts` tự chia động từ và tạo đáp án sai, có test cho các nhóm bất quy tắc.
  - Xong bài thì từ mới và thẻ mẫu câu `ko:lesson:<slug>` vào hàng ôn tập.
- **Chưa làm:** Phần 2 (A2), phác thảo ở mục 4 của file nghiên cứu.

## 0.0 Phiên 3 (2026-12-22)

- **Tiếng Trung:** các bài HSK (500 bài, 4.991 từ) chuyển từ Lessons sang **Vocabulary**: `/zh/vocabulary` và `/zh/vocabulary/:lessonId`.
  - Danh sách từ tìm kiếm được của phiên 2 đã bỏ.
  - **Lessons** (`/zh/lessons`) tạm là trang trống, có nút dẫn sang Vocabulary.
  - Link cũ `/zh/lessons/:id` và `/lessons` tự chuyển sang Vocabulary.
- **Tiếng Hàn, sửa lại ý "thêm nét":** chỉ nối hai chữ khi âm cũng liên quan:
  - ㅏ→ㅑ (thêm y), ㄱ→ㅋ (thêm hơi), ㄱ→ㄲ (căng), ㅗ+ㅏ→ㅘ.
  - Bỏ các cặp chỉ giống hình mà khác âm: ㅣ→ㅏ, ㅡ→ㅗ, ㄴ→ㄷ, ㅁ→ㅂ, ㅅ→ㅈ, ㅇ→ㅎ. Người dùng nói rõ đây là hiểu sai ý.
  - Các chữ này giờ được vẽ theo thứ tự nét, không có chữ gốc đi kèm. Có test chặn việc nối lại các cặp này.

## 0.1 Phiên 2 (2026-12-21): giáo trình Hangul mới, âm thanh, tiếng Trung theo style B

- **Âm thanh đúng/sai:** `src/lib/sfx.ts` (Web Audio, dưới 300ms, không cần file). Có thể tắt ở Settings → Sound effects (key `hanzi-trainer:sfx`, lưu theo thiết bị).
- **Giáo trình Hangul làm lại theo Mirinae** (xem `docs/research/mirinae-curriculum.md`). Có 13 bài; phần ngữ pháp người dùng bảo tạm bỏ qua.
  - Mã thẻ ôn tập giữ nguyên, nên tiến độ cũ vẫn còn.
  - Tiến độ mỗi bài giờ đếm từ thẻ ôn tập.
  - Slug cũ (`vowels`, `consonants`…) vẫn mở đúng bài.
- **Chữ hình thành bằng cách thêm nét:** `src/lib/jamo.ts` (nét SVG vẽ tay cho 40 chữ) và `LetterBuild.tsx` (hoạt hình stroke-dashoffset, nút "Watch again", đứng yên khi giảm chuyển động).
- **Câu hỏi ghép từ:** mỗi bài có 3 câu "Build the word", ghép từ các ô âm tiết.
- **Tiếng Trung:**
  - **Bỏ hẳn Skills:** trang, bài gõ pinyin và test liên quan. `/zh/skills` chuyển về `/zh`.
  - **Thêm trang Vocabulary** (`/zh/vocabulary`): danh sách mọi từ HSK, tìm kiếm, lọc All/Learned/Due/New, và nút ôn bằng cách viết (`/zh/practice`) hoặc nghe. Practice không còn trên thanh điều hướng.
  - **Thanh điều hướng:** Home, Lessons, Vocabulary, Flashcards, Radicals.
- **Style B cho cả hai ngôn ngữ:** thanh dọc bên trái trên desktop, card bo 22px, nút bo 16px, font Inter/Outfit. Tiếng Trung giữ bảng màu ấm. Đã gỡ font DM Sans và Fraunces.
- **Kiểm tra:** typecheck và build OK; Vitest pass hết. Có 2 lỗi e2e đã biết:
  - "explains that sync is off" fail vì máy có `.env.local` thật.
  - "listens to a contextual example during a lesson" lúc pass lúc fail ở bước âm thanh offline. Việc sửa đã được đề xuất thành task riêng.
- **Chưa commit.**

## 0.2 Phiên 1 (2026-12-21): thiết kế lại + thêm tiếng Hàn

Thay cho phong cách tiên hiệp ở mục 2.1. Phần mô tả kỹ thuật đầy đủ nằm ở AGENTS.md (Routes and languages, Design rules).

- **Đổi tên tạm thành "Glyphwise".** Tên nằm ở `src/lib/brand.ts`, `index.html`, `public/manifest.webmanifest`, `README.md`. Người dùng chưa chốt tên, nên đổi được dễ.
- **Bỏ toàn bộ phong cách cổ trang** (mây, hạc, con dấu, font thư pháp, `Celestial.tsx`). Người dùng chọn từ 3 mockup trong `design/mockups/`: nội dung tiếng Trung theo **C (Warm notebook)**, nội dung tiếng Hàn theo **B (Soft mint)**. Ở phiên 2, tiếng Trung chuyển sang bố cục B nhưng giữ màu của C.
- **Đa ngôn ngữ:** route `/zh/...` và `/ko/...`, đường dẫn cũ tự chuyển về `/zh/...`. `/` hiện trang chọn ngôn ngữ ở lần đầu.
- **Khóa đọc Hangul:** 8 chương (đã làm lại thành 13 bài ở phiên 2), quiz đọc và nghe (nghe chỉ hiện khi thiết bị có giọng tiếng Hàn), ôn tập theo SRS, bảng chữ cái. Chưa có phần viết.
- **Lưu tiến độ tiếng Hàn:** dùng id có tiền tố `ko:` trong cùng state, nên không cần migration Supabase. Mục tiêu ngày và streak tính chung cho hai ngôn ngữ.
- **Kiểm tra:**
  - typecheck và build OK; `npm test` 110 test pass; e2e 38 test pass, 1 skip.
  - Test "explains that sync is off" chỉ pass khi build không có `.env.local`. Máy này đã có `.env.local` thật, nên khi chạy e2e cục bộ test đó sẽ fail.
- **Chưa commit.**
- **Việc tồn tại:**
  - Ảnh `.webp` chưa track trong `src/assets/landscapes` không còn được dùng.
  - Trang About vẫn nhắc "AI research terms" dù phần AI roadmap đã bị xoá trước đó.

## 1. Bối cảnh

- Repo được clone từ https://github.com/FilPTNK/chineseLearningApp vào `C:\Users\HP\Desktop\Project\Duolingo`. Remote `origin` vẫn trỏ về repo gốc đó.
- **Mục tiêu của người dùng:**
  1. Thiết kế lại giao diện theo phong cách **tiên hiệp / tu tiên Trung Quốc**, chỉ về mặt hình ảnh: mây mờ, thiên đình, hạc, núi, giấy và mực.
  2. Thêm nút chuyển sáng/tối.
  3. Thêm tài khoản bằng Supabase: email, tên hiển thị, mật khẩu, và đăng nhập bằng Google.
- **Quyết định quan trọng:** người dùng đã **bỏ ý tưởng "cảnh giới tu luyện"**, nên không thêm cơ chế game (cấp bậc, cảnh giới…). Chỉ giữ phong cách thiết kế. (Đã đổi ngày 2027-01-01, xem mục Gamification.)

## 2. Những gì đã làm

Tất cả là thay đổi **chưa commit** trên nhánh `master`.

### 2.1 Thiết kế lại theo phong cách tiên hiệp

- **Màu:** toàn bộ token màu trong `src/styles/global.css` được làm lại theo bảng màu truyền thống Trung Hoa. Ví dụ: 枫丹 cho accent, 宝蓝 cho nét vẽ, 苍筤 cho success, 赭石 cho danger, 石青 cho biểu đồ, 秋香 cho viền mây.
- **Font:**
  - Source Serif 4 cho tiêu đề.
  - Ma Shan Zheng (thư pháp) cho con dấu thương hiệu.
  - LXGW WenKai cho chữ Hán.
- **Hình trang trí mới:** file `src/components/Celestial.tsx` gồm:
  - `SkyBackdrop`: nền trời có mây trôi.
  - `HeroScene`: núi, đảo bay, cung điện, hạc, mặt trời hoặc trăng.
  - `CloudDivider`: dải mây phân cách ở footer.
- Đã sửa lại các trang Home, Lessons, Lesson, Flashcards, Settings, Account cho hợp phong cách.
- **Chế độ tập trung:** khi đang viết chữ (`/lessons/:id`, `/practice`, `/flashcards`), nền trời ngừng trôi và mờ đi (`.app.is-focus`).
- **Review và sửa lỗi:**
  - Đã review bằng các skill `han-design` và `xxd-existing-design-audit`.
  - Đã sửa cả 12 vấn đề tìm được: độ tương phản, màu biểu đồ quá chói được đổi sang dải 石青/宝蓝, reduced-motion, kích thước vùng chạm, bố cục mobile…

### 2.2 Nút sáng/tối

- **Logic:** `src/lib/theme.ts` có ba lựa chọn: theo thiết bị, sáng, tối. Lựa chọn lưu ở `localStorage` key `hanzi-trainer:theme`, riêng cho từng thiết bị và không đồng bộ lên cloud.
- **Tránh nháy màu:** một đoạn script trong `index.html` đặt `data-theme` trước khi trang vẽ lần đầu.
- **Hai chỗ đổi theme:**
  - Nút mặt trời/mặt trăng trên thanh top bar.
  - Nhóm "Appearance" trong Settings → Display.
- **Canvas viết chữ:** Hanzi Writer được đổi màu ngay khi đổi theme (`CharacterCanvas.tsx`).
- **Test:** `src/__tests__/theme.test.ts`.

### 2.3 Tài khoản Supabase

- **Đăng ký:** gồm tên hiển thị (tối đa 40 ký tự), email và mật khẩu (tối thiểu 8 ký tự).
- **Đăng nhập:** bằng email và mật khẩu, hoặc nút "Continue with Google" có ở cả tab đăng nhập lẫn đăng ký.
- **Trang tài khoản** khi đã đăng nhập có:
  - Lời chào bằng tên hiển thị.
  - Mục "Display name" để đổi tên.
  - Mục "Password" để đổi mật khẩu.
- **Thông báo lỗi** dễ hiểu cho các trường hợp: Google chưa bật trên Supabase, người dùng huỷ đăng nhập Google, và lỗi Google trả về qua URL.
- **File đã sửa:** `src/sync/SyncProvider.tsx`, `src/pages/Account.tsx`, `src/App.tsx`, `src/styles/global.css`, `src/__tests__/Account.test.tsx`.

### 2.4 Tài liệu

- `docs/supabase-setup.md`: hướng dẫn tiếng Việt, end-to-end, gồm 11 mục: tạo project, SQL đầy đủ chép thẳng vào, Redirect URL, email, SMTP qua Resend, Google OAuth, biến môi trường, checklist kiểm thử, deploy Vercel, xử lý sự cố, bảo mật.
- `README.md`: thêm phần Google sign-in, display name và link tới hướng dẫn trên.
- `AGENTS.md` và file này: để chuyển công cụ mà không mất context.

### 2.5 Kiểm tra lần gần nhất

| Bước kiểm tra | Kết quả |
| --- | --- |
| `npm run typecheck` | OK |
| `npm test` | 75 test, 13 file, đều pass |
| `npm run build` | OK |
| `npm run e2e` | 17 pass, 1 skip (cố ý: test cần màn hình cảm ứng, bỏ qua ở bản desktop) |
| Theme trên trình duyệt | Đã kiểm tra: sáng, tối, Settings, mobile 375px |
| Giao diện đăng nhập/đăng ký | Đã kiểm tra bằng env giả (cấu hình `hanzi-trainer-auth-ui`, cổng 5174) |
| SQL trong `docs/supabase-setup.md` | Đối chiếu bằng script: khớp 100% với `supabase/migrations/` (5 bảng, 5 policy) |

## 3. Việc cần làm tiếp

Xếp theo thứ tự nên làm.

1. **Commit thay đổi.**
   - Hiện chưa có commit nào cho các phần trên: khoảng 18 file đã sửa, cùng các file mới `src/lib/theme.ts`, `src/components/Celestial.tsx`, `src/__tests__/theme.test.ts`, `docs/`, `AGENTS.md`, `CLAUDE.md`.
   - Thư mục `.claude/` chứa `launch.json`. Có thể commit hoặc bỏ qua, tuỳ người dùng.
   - Nên tách thành 2–3 commit: redesign, nút sáng/tối, tài khoản + tài liệu.
2. **Chọn nơi push.**
   - `origin` đang là repo gốc `FilPTNK/chineseLearningApp`, có thể người dùng không có quyền push.
   - Nếu cần, tạo repo hoặc fork của người dùng rồi `git remote set-url origin …`. Phải hỏi người dùng trước khi push.
3. **Tạo project Supabase thật** theo `docs/supabase-setup.md`, rồi điền `.env.local`:
   ```
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_ANON_KEY=<publishable hoặc anon key>
   ```
   Sau đó chạy lại `npm run dev`.
4. **Kiểm thử luồng thật**, vì chưa từng chạy với Supabase thật. Dùng checklist ở mục 8 của `docs/supabase-setup.md`:
   - Đăng ký và nhận email xác nhận.
   - Tên hiển thị được lưu vào `raw_user_meta_data`.
   - Đăng nhập Google và quay về `/account`.
   - Đồng bộ giữa hai trình duyệt.
   - Quên mật khẩu.
   - RLS chặn truy cập ẩn danh.
5. **Cấu hình SMTP riêng** (ví dụ Resend). Bộ gửi mặc định của Supabase chỉ gửi email tới thành viên team của project, nên người dùng thật sẽ không nhận được email xác nhận.
6. **Deploy lên Vercel:**
   - Thêm hai biến `VITE_SUPABASE_*`, rồi bấm **Redeploy**.
   - Thêm domain thật vào Redirect URLs của Supabase, và kiểm tra lại Authorized redirect URI trên Google Cloud.
7. ~~Lỗi cung điện khó thấy ở chế độ tối~~: không còn, vì hero cổ trang đã bị bỏ.
8. **Tuỳ chọn, chỉ làm khi người dùng yêu cầu:**
   - Đồng bộ lựa chọn theme lên tài khoản. Hiện cố ý chỉ lưu theo thiết bị.
   - Thêm nhà cung cấp đăng nhập khác.
   - Dịch giao diện sang tiếng Việt.

## 4. Lưu ý khi làm tiếp

- Đọc [AGENTS.md](../AGENTS.md) trước khi sửa code. Phần quy tắc thiết kế và cơ chế theme ở đó giải thích những chỗ dễ làm hỏng.
- **Không bao giờ** đưa `service_role` key hay secret key vào app hoặc vào git. `.env.local` đã được git ignore.
- **Skill thiết kế** đã cài cho Claude Code ở `C:\Users\HP\.claude\skills\`, gồm `ui-ux-pro-max`, `han-design`, các skill `xxd-*` (màu truyền thống Trung Hoa) và `design`. Codex không đọc được các skill này. Nếu cần dùng, mở file `SKILL.md` trong từng thư mục để làm theo thủ công.
- **Muốn xem giao diện đăng nhập mà chưa có Supabase:** chạy `npx vite --port 5174 --strictPort` với hai biến `VITE_SUPABASE_URL=https://placeholder.supabase.co` và `VITE_SUPABASE_ANON_KEY=placeholder-key-for-ui-preview`.
