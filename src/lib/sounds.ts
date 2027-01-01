import { t } from './i18n';
import type { Question } from './hangulQuiz';
import { shuffle, type Random } from './random';

/**
 * Telling Chinese sounds apart by ear, hear one syllable, pick which it was. There is
 * no theory here, only listening. Syllables are written with the number of their tone, as their files are: hao3, lv4.
 *
 * One voice reads everything (the user's request): the device voice that also reads the words of the lessons, here
 * with the characters of SPOKEN. A device without a Chinese voice plays the recordings in public/sounds instead, one
 * voice too (the user chose it; see clips.ts). To use a new syllable, add it to a group and to SPOKEN, then make its
 * file (scripts/voice/README.md).
 */
/** What the device voice reads for each syllable: a character it can't read in another way when it stands alone. */
export const SPOKEN: Record<string, string> = Object.fromEntries(
  `ba1八 ba2拔 ba3靶 ba4爸 ban1班 bang1帮 bao3饱 bing1冰 bu3补 bu4布 cai2才 cai4菜 cha2茶 chai2柴 chang2常 chen2晨 cheng2城 chi1吃
    chi2迟 chu4触 ci1疵 ci2词 da4大 dan1单 dang1当 dian1颠 dong1东 dou1兜 dui4对 duo1多 fan4饭 fang4放 fen1纷 feng1风 gan4赣 ge1歌
    ge4个 gou3狗 guai4怪 guan1关 guan3管 guan4罐 guang1光 guo1锅 hao1蒿 hao2毫 hao3好 hao4浩 he2河 huo2活 ji1鸡 ji3己 ji4记 jia1家
    jian1尖 jian3剪 jian4见 jiao1交 jiao4叫 jie4借 jin1金 jing1经 jing3景 jiu1究 jiu3九 ju1居 kan4看 ke1科 ke2咳 ke3渴 ke4课 kou3口
    kuai4快 la4辣 lan2蓝 lao3老 le4乐 li3里 lian2连 lin2林 ling2零 ling3领 ling4令 liu1溜 liu2流 liu3柳 liu4六 lou4漏 ma1妈 ma2麻
    ma3马 ma4骂 mao1猫 mao2毛 mao3卯 mao4帽 mei2眉 mei3美 mei4妹 men2门 na4纳 nan2南 nao3脑 ni1妮 ni2泥 ni3你 ni4腻 nian2年
    nin2您 ning2凝 niu2牛 pa1趴 pa4怕 pao3跑 ping1乒 pu4瀑 qi1七 qi2骑 qi3起 qi4气 qia1掐 qian4欠 qiang2墙 qiao4俏 qie4窃 qin1亲
    qin3寝 qing1青 qing2晴 qing3请 qing4庆 qiu1秋 qiu3糗 qu4去 ran2然 re4热 rou4肉 sai4赛 san1三 sang1桑 sao3嫂 sha4霎 shan1山 shang1伤
    shao3少 she4社 shen1身 sheng1生 shi1诗 shi2十 shi3史 shi4事 shou1收 shu1书 shuo1说 si1丝 si3死 si4四 ta4榻 tang1汤 tang2糖 tang3躺
    tang4烫 tian1天 tong1通 tui4退 wen1温 wen2文 wen3稳 wen4问 wu1屋 wu2无 wu3五 wu4雾 xi1西 xi3洗 xi4细 xia1虾 xia4下 xian1先
    xian4现 xiang1香 xiao3小 xiao4笑 xie1些 xie2鞋 xie3写 xie4谢 xin1新 xing1星 xing3醒 xiu1修 xiu3朽 xu1需 yi1衣 yi2姨 yi3椅 yi4意
    yin1音 ying1鹰 yu3雨 za2杂 zai1栽 zai3宰 zai4在 zao3早 zha2闸 zhao1招 zhao3找 zhen1针 zhi1知 zhi4志 zhou3肘 zhu1猪 zi1资 zi4字`
    .split(/\s+/)
    .map((entry) => [entry.slice(0, -1), entry.slice(-1)]),
);

const MARKS = ['\u0304', '\u0301', '\u030c', '\u0300'];

/** hao3 → hǎo. The mark goes on a or e, on the o of ou, else on the last vowel. */
export function toPinyin(syllable: string): string {
  const letters = syllable.slice(0, -1).replace('v', 'ü');
  const mark = MARKS[Number(syllable.slice(-1)) - 1];
  const at = [letters.search(/[ae]/), letters.indexOf('ou'), letters.search(/[iouü](?=[^iouü]*$)/)].find((i) => i >= 0)!;
  return (letters.slice(0, at + 1) + mark + letters.slice(at + 1)).normalize('NFC');
}

export const toneOf = (syllable: string) => Number(syllable.slice(-1));
/** Whether syllables differ in tone, so that the lines of their tones help to tell them apart. */
export const tonesDiffer = (group: string[]) => new Set(group.map(toneOf)).size > 1;

/** The four tones of a syllable that has them all: mei1, guan2, jian2, si2, bu2 and ling1 are no words. */
const tones = (...syllables: string[]) => syllables.map((s) => [1, 2, 3, 4].map((t) => s + t));
/** "ba1 pa1, bo1 po1" → groups of syllables to tell apart. */
const groups = (list: string) => list.split(', ').map((group) => group.split(' '));

export interface SoundSet {
  id: string;
  title: string;
  /** Each group is one question: every syllable in it can be the one played. */
  groups: string[][];
}

/**
 * The practice page, easiest first. Among the tones, m, w and l come last: they are voiced, so the pitch is already
 * moving before the vowel, and mà seems to go up before it falls.
 */
export const SOUND_SETS: SoundSet[] = [
  { id: 'tones', title: t('The four tones'), groups: tones('yi', 'shi', 'tang', 'qing', 'ba', 'hao', 'wen', 'liu', 'mao', 'ma') },
  { id: 'b-p', title: 'b p · d t · g k', groups: groups('ba4 pa4, bu4 pu4, bao3 pao3, bing1 ping1, da4 ta4, dui4 tui4, dong1 tong1, dian1 tian1, ge1 ke1, gan4 kan4, gou3 kou3, guai4 kuai4') },
  { id: 'n-l', title: 'n l r', groups: groups('ni3 li3, nan2 lan2, nian2 lian2, niu2 liu2, na4 la4, nao3 lao3, re4 le4, rou4 lou4, ran2 nan2 lan2') },
  { id: 'j-q-x', title: 'j q x', groups: groups('ji1 qi1 xi1, jia1 qia1 xia1, jiao4 qiao4 xiao4, jian4 qian4 xian4, jin1 qin1 xin1, jing3 qing3 xing3, jiu1 qiu1 xiu1, jie4 qie4 xie4') },
  { id: 'z-zh', title: t('z c s · zh ch sh'), groups: groups('zi4 zhi4, ci2 chi2, si4 shi4, zao3 zhao3, cai2 chai2, san1 shan1, zi1 ci1 si1, zhi1 chi1 shi1, za2 zha2 cha2, sao3 shao3') },
  { id: 'j-zh', title: t('j q x · zh ch sh'), groups: groups('ji1 zhi1, qi1 chi1, xi1 shi1, jiao1 zhao1, qiang2 chang2, xiao3 shao3, xian1 shan1, xia4 sha4, jin1 zhen1, xie4 she4') },
  { id: 'n-ng', title: t('-n · -ng'), groups: groups('ban1 bang1, fan4 fang4, shan1 shang1, dan1 dang1, fen1 feng1, shen1 sheng1, chen2 cheng2, lin2 ling2, xin1 xing1, jin1 jing1, xian1 xiang1, guan1 guang1') },
  { id: 'u-v', title: 'u ü · e o', groups: groups('zhu1 ju1, chu4 qu4, shu1 xu1, wu3 yu3, ge1 guo1, he2 huo2, dou1 duo1, shou1 shuo1') },
];

interface LessonSounds {
  /** Asked once this word has been taught. */
  word: string;
  groups: string[][];
}

/** What the lessons of Unit 1 ask by ear, built around the syllables of their own words. */
export const LESSON_SOUNDS: Record<string, LessonSounds[]> = {
  tones: [
    { word: '好', groups: tones('hao') },
    { word: '你好', groups: [...tones('ni'), ...groups('ni3 li3')] },
    { word: '再见', groups: [...groups('jian1 jian3 jian4, zai1 zai3 zai4, jian4 qian4 xian4, zai4 cai4 sai4')] },
  ],
  initials: [
    { word: '谢谢', groups: [...tones('xie'), ...groups('jie4 qie4 xie4')] },
    { word: '不客气', groups: [...tones('ke', 'qi'), ...groups('bu4 pu4, ge4 ke4, ji4 qi4 xi4')] },
    { word: '您', groups: groups('nin2 lin2 ling2, ni2 nin2') },
  ],
  finals: [
    { word: '对不起', groups: [...tones('qi'), ...groups('dui4 tui4, ji3 qi3 xi3')] },
    { word: '没关系', groups: [...groups('mei2 mei3 mei4, guan1 guan3 guan4, guan1 guang1, mei2 men2')] },
    { word: '没事', groups: [...tones('shi'), ...groups('si4 shi4, shi4 xi4')] },
  ],
  'tone-changes': [
    { word: '不', groups: groups('bu3 bu4, bu4 pu4') },
    { word: '请', groups: [...tones('qing'), ...groups('jing3 qing3 xing3, qin3 qing3')] },
    { word: '一', groups: [...tones('yi'), ...groups('yi1 yin1 ying1')] },
  ],
  numbers: [
    { word: '零', groups: groups('ling2 ling3 ling4, lin2 ling2 ning2') },
    { word: '三', groups: groups('san1 shan1, san1 sang1') },
    { word: '四', groups: groups('si1 si3 si4, si4 shi4') },
    { word: '五', groups: [...tones('wu'), ...groups('wu3 yu3')] },
    { word: '六', groups: [...tones('liu'), ...groups('liu4 lou4')] },
    { word: '七', groups: groups('ji1 qi1 xi1, qi1 chi1') },
    { word: '八', groups: [...tones('ba'), ...groups('ba1 pa1')] },
    { word: '九', groups: groups('jiu3 qiu3 xiu3, jiu3 zhou3') },
    { word: '十', groups: groups('si4 shi2, shi2 chi2') },
  ],
};

export const ALL_SOUNDS = [...new Set([...SOUND_SETS, ...Object.values(LESSON_SOUNDS).flat()].flatMap((s) => s.groups.flat()))].sort();

/** One question about a group: which of them was played? */
export function soundQuestion(group: string[], random: Random = Math.random): Question {
  const [syllable] = shuffle(group, random);
  const roman = toPinyin(syllable);
  return {
    kind: 'sound',
    item: { id: `sound:${group.join('-')}`, text: roman, roman, sound: '', say: '' },
    answer: roman,
    options: group.map(toPinyin),
    sounds: group,
  };
}

export const ROUND = 10;

/** A round of the practice page: every group once, then again, never the same one twice in a row. */
export function buildSoundRound(set: SoundSet, random: Random = Math.random): Question[] {
  const list: string[][] = [];
  while (list.length < ROUND) {
    const next = shuffle(set.groups, random);
    if (next[0] === list[list.length - 1]) next.push(next.shift()!);
    list.push(...next);
  }
  return list.slice(0, ROUND).map((group) => soundQuestion(group, random));
}
