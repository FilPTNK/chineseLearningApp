import type { CharNote } from '../data/chinese/characters';
import { ANCIENT } from './ancientCharacters';

/**
 * Radicals taught with a picture: the thing itself, then the character. When the strokes still look like the
 * picture they are written on top of it; otherwise the picture, the old character and today's stand side by side, then (when it looks clearly different inside other characters) that form, and a few characters that have it.
 * No explanations: the learner makes the link between picture and strokes. The drawings are in radicalPictures.ts.
 */
export type Point = [x: number, y: number];
export type Side = 'left' | 'right' | 'top' | 'bottom';

/** One radical with everything its card shows. It travels with the lesson that teaches it. */
export interface Radical {
  /** Its picture. The glyph itself, or the pinyin when two radicals look the same (月, 阝). */
  id: string;
  /** Has no picture yet: only written, then shown in a few characters. Dictionary only. */
  plain?: true;
  glyph: string;
  pinyin: string;
  meaning: string;
  side?: { char: string; strokes: number[]; form: string; caption: string };
  examples: { char: string; pinyin: string; meaning: string; strokes: number[] }[];
  caption: string;
}

/**
 * `id glyph pinyin | meaning | example characters | what such characters are about | form character position`.
 * Leave out what they are about when that would not be true of the examples.
 */
const LIST = `
人 人 rén|người|你 他 休|người|亻 你 left
女 女 nǚ|phụ nữ|她 妈 姐|phụ nữ
子 子 zǐ|đứa trẻ|孩 学 好|trẻ con
木 木 mù|cây, gỗ|椅 桌 休|cây hoặc đồ bằng gỗ
言 言 yán|lời nói|说 话 语|việc nói|讠 说 left
宀 宀 mián|mái nhà|家 室 客|nhà cửa
心 心 xīn|trái tim|想 忙 情|suy nghĩ, tình cảm|忄 忙 left
又 又 yòu|bàn tay|友 取 受|
走 走 zǒu|chạy, đi|起 超 赶|việc đi, chạy
水 水 shuǐ|nước|洗 河 泳|nước|氵 洗 left
糸 糸 mì|sợi tơ|红 线 纸|sợi, chỉ, vải|纟 红 left
雨 雨 yǔ|mưa|雪 零|
口 口 kǒu|cái miệng|叫 吃 喝|việc làm bằng miệng
夕 夕 xī|buổi tối|名 外 梦|
日 日 rì|mặt trời|明 晚 晴|mặt trời, thời gian
囗 囗 wéi|vây quanh|国 园 围|nơi có ranh giới bao quanh
玉 玉 yù|viên ngọc|球 玩 环||王 球 left
矢 矢 shǐ|mũi tên|短 矮 医|
父 父 fù|người cha|爸 爷|cha, ông
ròu 月 ròu|thịt, cơ thể|脸 腿 肚|bộ phận cơ thể
豕 豕 shǐ|con lợn|家|
yì 阝 yì|vùng đất, thành phố|都 郊|thành phố, vùng đất, địa danh
田 田 tián|ruộng|男 里 界|
力 力 lì|sức lực|动 办 助|việc dùng sức
山 山 shān|núi|岁 密|
yuè 月 yuè|mặt trăng|明 期 望|
大 大 dà|to lớn|天 太 美|
土 土 tǔ|đất|场 城 块|đất đai
火 火 huǒ|lửa|热 灯 烧|lửa, sức nóng|灬 热 bottom
刀 刀 dāo|con dao|分 刻 划|việc cắt, chia|刂 别 right
金 金 jīn|kim loại, vàng|钱 钟 铁|kim loại|钅 钱 left
广 广 guǎng|ngôi nhà|床 店 座|
目 目 mù|con mắt|看 眼 睡|mắt
见 见 jiàn|nhìn thấy|视 观 觉|việc nhìn
欠 欠 qiàn|há miệng|歌 吹 欢|
手 手 shǒu|bàn tay|打 找 拿|việc làm bằng tay|扌 打 left
食 食 shí|đồ ăn|饭 饿 饱|ăn uống|饣 饭 left
艹 艹 cǎo|cây cỏ|花 茶 菜|cây cỏ
鸟 鸟 niǎo|con chim|鸡|chim, gà
虫 虫 chóng|côn trùng|蛋|
辶 辶 chuò|bước đi|道 进 远|đường đi
贝 贝 bèi|vỏ sò, tiền|贵 费 购|tiền bạc
牛 牛 niú|con bò|物 特 件|
犬 犬 quǎn|con chó|狗 猫|thú vật|犭 狗 left
穴 穴 xué|hang, lỗ|空 窗 穿|chỗ trống, cái lỗ
斤 斤 jīn|cái rìu|断 折 新|
fù 阝 fù|gò đất|院 阳 阴|
户 户 hù|cánh cửa|房|
门 门 mén|cổng, cửa|间 闹 阅|
戈 戈 gē|ngọn giáo|找 戏 划|
禾 禾 hé|cây lúa|秋 种 香|
舌 舌 shé|cái lưỡi|话 甜 活|
页 页 yè|cái đầu|颜 题 顾|
止 止 zhǐ|bàn chân|步 正 此|
巾 巾 jīn|khăn vải|帽 刷 帮|
冫 冫 bīng|băng, nước đá|冷 冰 凉|sự lạnh
彳 彳 chì|bước đi|往 行 得|
疒 疒 nè|bệnh tật|病 疼 瘦|bệnh tật
竹 竹 zhú|cây tre|笔 箱 筷|đồ làm bằng tre|⺮ 笔 top
`;

interface Entry {
  id: string;
  glyph: string;
  pinyin: string;
  meaning: string;
  examples: string[];
  about?: string;
  side?: { form: string; char: string; at: Side };
}

export const RADICAL_LIST: Entry[] = LIST.trim()
  .split('\n')
  .map((line) => {
    const [head, meaning, examples, about, side] = line.split('|');
    const [id, glyph, pinyin] = head.split(' ');
    const [form, char, at] = side?.split(' ') ?? [];
    return { id, glyph, pinyin, meaning, examples: examples.split(' '), about: about || undefined, side: side ? { form, char, at: at as Side } : undefined };
  });

/** Meanings and pictures too close to tell apart, beyond those that share a word. */
const CLOSE = ['宀广', '夕月', '目见', '口欠舌', '走止辶彳', '艹竹禾木'];
/** Whether two radicals can't be options of the same question: both could be right. */
export function radicalsAlike(a: Pick<Entry, 'glyph' | 'meaning'>, b: Pick<Entry, 'glyph' | 'meaning'>): boolean {
  const senses = (r: Pick<Entry, 'meaning'>) => r.meaning.split(', ');
  const share = (x: Pick<Entry, 'meaning'>, y: Pick<Entry, 'meaning'>) => senses(x).some((s) => ` ${y.meaning.replaceAll(',', '')} `.includes(` ${s} `));
  return a.glyph === b.glyph || share(a, b) || share(b, a) || CLOSE.some((set) => set.includes(a.glyph) && set.includes(b.glyph));
}

const formsOf = (entry: Entry) => [entry.glyph, ...(entry.side ? [entry.side.form] : []), ...(entry.id === '手' ? ['龵'] : [])];
/** 月 and 阝 are two radicals each, so the name decides: "Bộ ròu" or "Bộ yuè". */
const isPart = (entry: Entry, part: { glyph: string; name: string }) => formsOf(entry).includes(part.glyph) && part.name === `Bộ ${entry.pinyin}`;

const PLACE: Record<Side, string> = { left: 'bên trái', right: 'bên phải', top: 'phía trên', bottom: 'phía dưới' };

/** Fills in the readings, meanings and strokes from the character notes. */
export function buildRadical(entry: Entry, notes: Record<string, CharNote>): Radical {
  const { id, glyph, pinyin, meaning, about, side } = entry;
  const strokesIn = (char: string) => {
    const part = notes[char]?.parts?.find((p) => isPart(entry, p));
    if (!part) throw new Error(`${char} does not have the radical ${glyph} (${pinyin})`);
    return part.strokes;
  };
  const shape = side && side.at !== 'top' && side.at !== 'bottom' ? side.form : glyph;
  return {
    id,
    glyph,
    pinyin,
    meaning,
    side: side && { char: side.char, form: side.form, strokes: strokesIn(side.char), caption: `Khi đứng ${PLACE[side.at]} chữ khác, ${glyph} thu gọn lại thành ${side.form}. Vẫn là bộ ${pinyin}.` },
    examples: BUILT[id]?.examples ?? entry.examples.map((char) => ({ char, pinyin: notes[char]?.pinyin, meaning: notes[char]?.meaning.split(/[;,]/)[0], strokes: strokesIn(char) })),
    caption: about ? `Chữ có ${shape}${id === 'yì' ? ' bên phải' : ''} thường nói về ${about}.` : '',
  };
}

/** The radicals a character brings along: itself, or the parts that hint at its meaning. */
export function radicalsOf(char: string, note?: CharNote): Entry[] {
  const itself = RADICAL_LIST.filter((r) => r.glyph === char && r.id !== 'ròu');
  const parts = (note?.parts ?? []).filter((p) => p.role === 'meaning').flatMap((p) => RADICAL_LIST.filter((r) => isPart(r, p)));
  return [...itself, ...parts];
}

/**
 * Radicals explained by what they are made of, because no single picture fits their strokes: the character, each
 * part next to its own picture, then the pictures joined. The character is never written over a picture.
 * `needs`: radicals the captions mention, so lessons teach them first.
 */
interface Built {
  needs: string[];
  /** The full character it is short for, when the parts are only seen there. */
  from?: string;
  parts: { picture: string; label: string; strokes: number[]; caption: string }[];
  caption: string;
  /** How the full character became the radical. */
  short?: string;
  examples?: Radical['examples'];
  /** Another radical that looks the same, side by side. */
  twin?: { caption: string; pair: Radical['examples'] };
  /** The whole story, closed until it is opened: the user's own words. */
  more?: CharNote['more'];
}
export const BUILT: Record<string, Built> = {
  走: {
    needs: ['大', '止'],
    parts: [
      { picture: 'swing', label: 'người vung hai tay', strokes: [0, 1, 2], caption: 'Phần trên: vốn là 大 (dà), một người đang vung hai tay. Nét chữ nay đã đổi khác.' },
      { picture: '止', label: 'bàn chân', strokes: [3, 4, 5, 6], caption: 'Phần dưới: 止 (zhǐ), bàn chân đang bước. Nét cuối kéo dài để đỡ phần trên.' },
    ],
    caption: 'Tay vung hết cỡ, chân bước liên tục: một người đang chạy.',
  },
  yì: {
    needs: ['囗'],
    from: '邑',
    parts: [
      { picture: 'wall', label: 'bức tường thành', strokes: [0, 1, 2], caption: 'Chữ gốc là 邑 (yì). Phần trên: 囗 (wéi), bức tường thành bao bọc xung quanh một vùng đất.' },
      { picture: 'kneel', label: 'người đang quỳ gối', strokes: [3, 4, 5, 6], caption: 'Phần dưới: vốn là 卩 (jié), một người đang quỳ gối, đại diện cho dân cư sống bên trong. Nét chữ nay đã đổi khác.' },
    ],
    caption: 'Vùng đất có tường thành bao bọc và có người dân tụ họp sinh sống: làng mạc, thành phố.',
    short: 'Khi ghép vào bên phải một chữ khác, 邑 được viết gọn lại thành 阝.',
    examples: [
      { char: '都', pinyin: 'dū', meaning: 'kinh đô, thành phố', strokes: [8, 9] },
      { char: '郊', pinyin: 'jiāo', meaning: 'vùng ngoại ô', strokes: [6, 7] },
      { char: '那', pinyin: 'nà', meaning: 'nơi đó', strokes: [4, 5] },
      { char: '郑', pinyin: 'Zhèng', meaning: 'Trịnh Châu', strokes: [6, 7] },
    ],
    twin: {
      caption: 'Hai bộ viết giống hệt nhau, vị trí quyết định ý nghĩa.',
      pair: [
        { char: '都', pinyin: 'Bên phải: bộ yì', meaning: 'thành phố, vùng đất, địa danh', strokes: [8, 9] },
        { char: '院', pinyin: 'Bên trái: bộ fù', meaning: 'gò đất cao, sườn núi, bậc thang', strokes: [0, 1] },
      ],
    },
    more: [
      {
        text: 'Bộ Ấp (阝 - nằm bên phải, biến thể của chữ 邑 yì), mang nghĩa gốc là vùng đất có dân cư sinh sống, kinh đô, thành thị, nên thường xuất hiện trong các chữ Hán chỉ tên thành phố, địa danh hoặc khu vực hành chính.',
      },
      {
        title: 'Nguồn gốc hội ý từ chữ gốc 邑 (Ấp)',
        text: 'Khi đứng làm bộ thủ ghép vào bên phải một chữ Hán khác, chữ 邑 được viết gọn lại thành hình dáng giống chữ B (阝 - thường gọi là bộ Ấp phải hoặc bộ Nhĩ phải). Để hiểu tại sao nó có nghĩa là "thành phố", cần nhìn lại chữ gốc 邑:',
        points: [
          'Phần trên – Bộ Vi (囗): Hình vuông khép kín, mô phỏng bức tường thành bao bọc xung quanh một khu vực lãnh thổ có ranh giới rõ ràng.',
          'Phần dưới – Chữ Tiết (卩): Mô phỏng hình dáng một người đang quỳ gối, đại diện cho dân cư sinh sống bên trong hoặc quyền lực cai quản, trật tự xã hội.',
        ],
      },
      {
        text: 'Khi ghép lại, 邑 (và dạng rút gọn 阝 bên phải) mang ý nghĩa là một vùng đất có tường thành bao bọc và có người dân tụ họp sinh sống — đây chính là định nghĩa sơ khai của làng mạc, thị trấn, thành phố, kinh đô thời xưa.',
      },
      {
        title: 'Lưu ý cực kỳ quan trọng: Tránh nhầm với bộ Phụ (阝 bên trái)',
        text: 'Trong chữ Hán có hai bộ viết giống hệt nhau là 阝, nhưng vị trí đứng sẽ quyết định hoàn toàn ý nghĩa của nó:',
        points: [
          'Đứng bên PHẢI → Bộ Ấp (邑): Nghĩa là thành phố, vùng đất, địa danh. Ví dụ: 都 (dū – kinh đô, thành phố), 郊 (jiāo – vùng ngoại ô), 那 (nà – nơi đó), 郑 (Zhèng – Trịnh Châu).',
          'Đứng bên TRÁI → Bộ Phụ (阜): Nghĩa là gò đất cao, sườn núi, bậc thang. Ví dụ: 院 (yuàn – sân, học viện), 阳 (yáng – sườn núi phía nam có nắng), 陆 (lù – đất liền).',
        ],
      },
    ],
  },
};

/** What to read aloud for the radicals that share a glyph with another one. */
const SAID: Record<string, string> = { yì: '邑', fù: '阜', ròu: '肉' };
export const saidAs = (radical: Pick<Radical, 'id' | 'glyph'>) => SAID[radical.id] ?? radical.glyph;

/** `part0`, `part1`… are the parts of a radical in BUILT. */
export type RadicalScene = 'picture' | 'ancient' | 'write' | 'side' | 'examples' | 'join' | 'short' | 'twin' | `part${number}`;
export const radicalScenes = (radical: Pick<Radical, 'id' | 'side'> & Partial<Radical>): RadicalScene[] => {
  if (radical.plain) return ['write', ...(radical.examples?.length ? (['examples'] as const) : [])];
  const built = BUILT[radical.id];
  if (built) return ['write', ...built.parts.map((_, i) => `part${i}` as const), 'join', ...(built.short ? (['short'] as const) : []), 'examples', ...(built.twin ? (['twin'] as const) : [])];
  return ['picture', ...(ANCIENT[radical.id] ? (['ancient'] as const) : []), 'write', ...(radical.side ? (['side'] as const) : []), 'examples'];
};

/** The same line with `count` evenly spaced points, so two lines can be blended point by point. */
export function resample(line: Point[], count = 32): Point[] {
  const steps = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1]));
  const total = steps.reduce((a, b) => a + b, 0);
  let segment = 0;
  let before = 0;
  return Array.from({ length: count }, (_, i): Point => {
    const target = (total * i) / (count - 1);
    while (segment < steps.length - 1 && before + steps[segment] < target) before += steps[segment++];
    const t = Math.min(1, (target - before) / (steps[segment] || 1));
    const [a, b] = [line[segment], line[segment + 1]];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}

/** Both lines need the same number of points. */
export const blend = (from: Point[], to: Point[], t: number): Point[] => from.map(([x, y], i) => [x + (to[i][0] - x) * t, y + (to[i][1] - y) * t]);

/** Stroke data points up from the baseline; SVG points down. */
export const flipLine = (median: number[][]): Point[] => median.map(([x, y]) => [x, 900 - y]);
