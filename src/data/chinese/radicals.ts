import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import type { DirectoryEntry } from '../../lib/radical-directory';
import { buildRadical, RADICAL_LIST, type Radical } from '../../lib/radicalScenes';
import examples from '../radical-examples.json';
import glosses from '../radical-glosses.json';
import groups from '../radical-groups.json';
import { COURSE_CHARACTERS, COURSE_WORDS } from './source';

/**
 * The 214 Kangxi radicals for the Dictionary, shown the way Lessons teach them. Runs in Node only:
 * scripts/build-course.mjs writes the result to src/data/radicals.json.
 */

/** Readings, in Kangxi order. */
const PINYIN = `
yī gǔn zhǔ piě yǐ jué èr tóu rén ér rù bā jiōng mì bīng jī kǎn dāo lì bāo bǐ fāng xì shí bǔ jié chǎng sī yòu kǒu
wéi tǔ shì zhǐ suī xī dà nǚ zǐ mián cùn xiǎo wāng shī chè shān chuān gōng jǐ jīn gān yāo guǎng yǐn gǒng yì gōng jì shān chì
xīn gē hù shǒu zhī pū wén dǒu jīn fāng wú rì yuē yuè mù qiàn zhǐ dǎi shū wú bǐ máo shì qì shuǐ huǒ zhǎo fù yáo pán piàn yá niú quǎn
xuán yù guā wǎ gān shēng yòng tián shū nè bō bái pí mǐn mù máo shǐ shí shì róu hé xué lì
zhú mǐ mì fǒu wǎng yáng yǔ lǎo ér lěi ěr yù ròu chén zì zhì jiù shé chuǎn zhōu gèn sè cǎo hū chóng xuè xíng yī yà
jiàn jiǎo yán gǔ dòu shǐ zhì bèi chì zǒu zú shēn chē xīn chén chuò yì yǒu biàn lǐ
jīn cháng mén fù lì zhuī yǔ qīng fēi miàn gé wéi jiǔ yīn yè fēng fēi shí shǒu xiāng mǎ gǔ gāo biāo dòu chàng lì guǐ
yú niǎo lǔ lù mài má huáng shǔ hēi zhǐ mǐn dǐng gǔ shǔ bí qí chǐ lóng guī yuè
`.trim().split(/\s+/);

/** Other shapes of a radical, by its Kangxi form. */
const FORMS: Record<string, string> = {
  人: '亻', 刀: '刂', 卩: '㔾', 小: '⺌', 尢: '尣', 巛: '川', 彐: '彑', 心: '忄 ⺗', 戶: '户 戸', 手: '扌', 攴: '攵', 无: '旡', 歹: '歺', 毋: '毌',
  水: '氵 氺', 火: '灬', 爪: '爫', 爿: '丬', 牛: '牜', 犬: '犭', 玉: '王', 疋: '⺪', 示: '礻', 竹: '⺮', 糸: '糹 纟', 网: '罒 罓', 羊: '⺶ ⺷',
  老: '耂', 肉: '月 ⺼', 艸: '艹', 衣: '衤', 襾: '覀 西', 見: '见', 言: '訁 讠', 貝: '贝', 足: '⻊', 車: '车', 辵: '辶', 邑: '阝', 金: '釒 钅',
  長: '长', 門: '门', 阜: '阝', 靑: '青', 韋: '韦', 頁: '页', 風: '风', 飛: '飞', 食: '飠 饣', 馬: '马', 鬥: '斗', 魚: '鱼', 鳥: '鸟', 鹵: '卤',
  麥: '麦', 黃: '黄', 黽: '黾', 齊: '齐', 齒: '齿', 龍: '龙', 龜: '龟',
};
/** Written this way in simplified Chinese even when the radical stands alone. */
const SIMPLIFIED = new Set('户见贝车长门青韦页风飞马鱼鸟卤麦黄黾齐齿龙龟');

const require = createRequire(import.meta.url);
const strokeData = (char: string): { strokes: string[]; radStrokes?: number[] } => JSON.parse(readFileSync(require.resolve(`hanzi-writer-data/${char}.json`), 'utf8'));

/** Characters looked up under this radical, easiest first, with its strokes marked. */
function charactersOf(kangxi: string, own: string[]): Radical['examples'] {
  const listed = new Set((groups as Record<string, string>)[kangxi] ?? '');
  const found: Radical['examples'] = [];
  for (const [char, note] of Object.entries(COURSE_CHARACTERS)) {
    if (!listed.has(char) || own.includes(char)) continue;
    const { strokes, radStrokes = [] } = strokeData(char);
    if (!radStrokes.length || radStrokes.length === strokes.length) continue;
    found.push({ char, pinyin: note.pinyin, meaning: note.meaning.split(/[;,]/)[0], strokes: radStrokes });
    if (found.length === 3) break;
  }
  return found;
}

export function radicalsFile(): DirectoryEntry[] {
  return Array.from({ length: 214 }, (_, i) => {
    const number = i + 1;
    const kangxi = String.fromCodePoint(0x2f00 + i).normalize('NFKC');
    const pinyin = PINYIN[i];
    const shapes = [kangxi, ...(FORMS[kangxi]?.split(' ') ?? [])];
    const gloss = (glosses as Record<string, string>)[shapes.find((s) => s in glosses)!].split('.')[0];
    // 月 and 阝 are two radicals each; the reading tells them apart.
    const taught = RADICAL_LIST.find((r) => shapes.includes(r.glyph) && r.pinyin === pinyin);
    const glyph = taught?.glyph ?? shapes.find((s) => SIMPLIFIED.has(s)) ?? kangxi;
    const radical: Radical = taught
      ? buildRadical(taught, COURSE_CHARACTERS)
      : { id: `k${number}`, plain: true, glyph, pinyin, meaning: /\((.+?)\)/.exec(gloss)?.[1] ?? gloss, examples: charactersOf(kangxi, shapes), caption: '' };
    return { number, name: gloss.split(' (')[0], forms: shapes.filter((s) => s !== glyph), radical, words: (examples as unknown as Record<string, DirectoryEntry['words']>)[kangxi] };
  });
}

/** Vietnamese meanings of the words the course teaches, for the search. */
export const meaningsFile = () => Object.fromEntries(Object.entries(COURSE_WORDS).map(([word, note]) => [word, note.vi]));
