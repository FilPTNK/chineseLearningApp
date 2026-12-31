/**
 * Splits a romanized Korean word into one group per Hangul block, so learners can match the two:
 * 안녕하세요 + "annyeonghaseyo" → "an nyeong ha se yo". The groups follow the sound, like the
 * romanization itself: 한국어 is "han gu geo", because the ㄱ moves over to the empty ㅇ.
 */
const VOWELS = ['a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye', 'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we', 'wi', 'yu', 'eu', 'ui', 'i'];

/** How each first consonant (ㄱ ㄲ ㄴ …) can be spelled, sound changes included. Longest first. */
const ONSETS = [
  ['kk', 'g', 'k'], ['kk'], ['n', 'l'], ['tt', 'd', 't', 'j'], ['tt'], ['r', 'l', 'n'], ['m'], ['pp', 'b', 'p'], ['pp'],
  ['ss', 's'], ['ss'], [], ['jj', 'j', 'ch'], ['jj'], ['ch'], ['k'], ['t'], ['p'], ['ch', 'h', 'k', 't', 'p', ''],
];
/** What can move over to a silent ㅇ from the block before it. */
const LINKED = ['kk', 'ss', 'ch', 'g', 'k', 'n', 'd', 't', 'r', 'l', 'm', 'b', 'p', 's', 'j', 'h', ''];
const SILENT = 11;
const NG = 21;

const isBlock = (char: string) => char >= '가' && char <= '힣';

function splitWord(ko: string, roman: string): string {
  const blocks = [...ko].map((char) => {
    const code = char.charCodeAt(0) - 0xac00;
    return { onset: Math.floor(code / 588), vowel: VOWELS[Math.floor((code % 588) / 28)], coda: code % 28 };
  });
  const starts: number[] = [];
  let at = 0;
  for (const [i, block] of blocks.entries()) {
    const vowelAt = roman.indexOf(block.vowel, at);
    if (vowelAt < 0) return roman;
    let start = at;
    if (i > 0) {
      let between = roman.slice(at, vowelAt);
      // The "ng" of a final ㅇ never moves.
      if (blocks[i - 1].coda === NG && between.startsWith('ng')) between = between.slice(2);
      const onset = (block.onset === SILENT ? LINKED : ONSETS[block.onset]).find((o) => between.endsWith(o));
      if (onset === undefined) return roman;
      start = vowelAt - onset.length;
    }
    starts.push(start);
    at = vowelAt + block.vowel.length;
  }
  return starts.map((start, i) => roman.slice(start, starts[i + 1])).join(' ');
}

/** Anything that isn't plain Hangul blocks (a lone letter, a sound like "g / k") is returned as it is. */
export function splitRoman(ko: string, roman: string): string {
  const words = ko.split(' ');
  const parts = roman.split(' ');
  if (words.length !== parts.length || !words.every((word) => word && [...word].every(isBlock))) return roman;
  return words.map((word, i) => splitWord(word, parts[i])).join(' ');
}

const ONSET = ['g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp', 's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h'];
const ONSETS_OF = [...'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'];
const CODAS_OF = ['', 'ㄱ', 'ㄲ', 'ㄱㅅ', 'ㄴ', 'ㄴㅈ', 'ㄴㅎ', 'ㄷ', 'ㄹ', 'ㄹㄱ', 'ㄹㅁ', 'ㄹㅂ', 'ㄹㅅ', 'ㄹㅌ', 'ㄹㅍ', 'ㄹㅎ', 'ㅁ', 'ㅂ', 'ㅂㅅ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ'];
/** How a final consonant is said when nothing takes it over. */
const SAID: Record<string, string> = { ㄲ: 'ㄱ', ㅋ: 'ㄱ', ㄱㅅ: 'ㄱ', ㄹㄱ: 'ㄱ', ㅅ: 'ㄷ', ㅆ: 'ㄷ', ㅈ: 'ㄷ', ㅊ: 'ㄷ', ㅌ: 'ㄷ', ㅎ: 'ㄷ', ㅍ: 'ㅂ', ㅂㅅ: 'ㅂ', ㄹㅍ: 'ㅂ', ㄴㅈ: 'ㄴ', ㄴㅎ: 'ㄴ', ㄹㅁ: 'ㅁ', ㄹㅂ: 'ㄹ', ㄹㅅ: 'ㄹ', ㄹㅌ: 'ㄹ', ㄹㅎ: 'ㄹ' };
const CODA: Record<string, string> = { '': '', ㄱ: 'k', ㄴ: 'n', ㄷ: 't', ㄹ: 'l', ㅁ: 'm', ㅂ: 'p', ㅇ: 'ng' };
const BREATHY: Record<string, string> = { ㄱ: 'ㅋ', ㄷ: 'ㅌ', ㅅ: 'ㅌ', ㅈ: 'ㅊ', ㅂ: 'ㅍ' };
const NASAL: Record<string, string> = { ㄱ: 'ㅇ', ㄷ: 'ㄴ', ㅂ: 'ㅁ' };

function romanizeWord(word: string): string {
  const blocks = [...word].map((char) => {
    const code = char.charCodeAt(0) - 0xac00;
    return { onset: ONSETS_OF[Math.floor(code / 588)], vowel: VOWELS[Math.floor((code % 588) / 28)], coda: CODAS_OF[code % 28] };
  });
  blocks.forEach((block, i) => {
    const next = blocks[i + 1];
    if (next) {
      const last = block.coda.slice(-1);
      const rest = block.coda.slice(0, -1);
      if (last === 'ㅎ' && next.onset in BREATHY && next.onset !== 'ㅅ') {
        // 좋다 → jo ta, 많다 → man ta
        next.onset = BREATHY[next.onset];
        block.coda = rest;
      } else if (last && last !== 'ㅇ' && next.onset === 'ㅇ') {
        // Links over, and a final ㅎ is lost: 읽어 → il geo, 많아 → ma na.
        const moving = last === 'ㅎ' ? rest : last;
        block.coda = last === 'ㅎ' ? '' : rest;
        if (moving) next.onset = next.vowel === 'i' && (moving === 'ㄷ' || moving === 'ㅌ') ? (moving === 'ㄷ' ? 'ㅈ' : 'ㅊ') : moving;
      } else if (next.onset === 'ㅎ' && last in BREATHY) {
        next.onset = last === 'ㄷ' && next.vowel === 'i' ? 'ㅊ' : BREATHY[last];
        block.coda = rest;
      } else if (last === 'ㅎ' && next.onset === 'ㄴ') block.coda = rest || 'ㄴ';
    }
    block.coda = SAID[block.coda] ?? block.coda;
    if (!next) return;
    if (next.onset === 'ㄹ' && block.coda && !'ㄴㄹ'.includes(block.coda)) next.onset = 'ㄴ';
    if ('ㄴㅁ'.includes(next.onset)) block.coda = NASAL[block.coda] ?? block.coda;
    if ((block.coda === 'ㄴ' && next.onset === 'ㄹ') || (block.coda === 'ㄹ' && next.onset === 'ㄴ')) {
      block.coda = 'ㄹ';
      next.onset = 'ㄹ';
    }
  });
  return blocks
    .map((b, i) => (b.onset === 'ㄹ' && blocks[i - 1]?.coda === 'ㄹ' ? 'l' : ONSET[ONSETS_OF.indexOf(b.onset)]) + b.vowel + CODA[b.coda])
    .join(' ');
}

/** Revised Romanization, one group per Hangul block, with the usual sound changes. Tense sounds are not shown, as the system asks. */
export const romanize = (ko: string) => ko.split(' ').map(romanizeWord).join(' ');
