import { conjugate, ENDING_NAMES, infinitive, stemOf, type Ending } from './koreanGrammar';

/** What can follow a noun without a space: particles, the copula and a few suffixes taught in the course. */
const AFTER_NOUN = /^(은|는|이|가|을|를|에|에서|의|도|만|와|과|하고|로|으로|부터|까지|씨|님|이에요|예요|이었어요|였어요|입니다|입니까|이|요|보다|처럼|마다|밖에|에게|에게서|에게로|한테|한테서|께|께서|에다가|이나|나|이지요|지요|이죠|죠|이네요|네요|이군요|군요|인데|인데요|이야|야|이고요|고요|이세요|세요|인|들|말고)+$/;

const formsOf = new Map<string, Set<string>>();
function forms(verb: string): Set<string> {
  let list = formsOf.get(verb);
  if (!list) {
    list = new Set((Object.keys(ENDING_NAMES) as Ending[]).map((e) => conjugate(verb, e).replace(/[?.!]/g, '').split(' ')[0]));
    list.add(verb);
    formsOf.set(verb, list);
  }
  return list;
}

/** Whether a word of a sentence, without punctuation, is this dictionary word in some form: 학생이에요 is 학생, 가요 is 가다. */
export function isFormOf(token: string, word: string): boolean {
  if (token === word) return true;
  if (word.endsWith('다') && word.length > 1) {
    if (forms(word).has(token)) return true;
    // Longer stems are safe to match by how they begin: 공부하는, 재미있었어요.
    return stemOf(word).length > 1 && [stemOf(word), infinitive(word)].some((s) => token.normalize('NFD').startsWith(s.normalize('NFD')));
  }
  return token.startsWith(word) && AFTER_NOUN.test(token.slice(word.length));
}

export const isKorean = (text: string) => /[가-힣]/.test(text);

/** Whether a text shows this word. Chinese has no spaces, so there it only has to be inside. */
export function showsWord(text: string, word: string): boolean {
  if (!isKorean(word)) return text.includes(word);
  if (word.includes(' ')) {
    // A phrase ends in a verb that changes: 마음에 들어요 is 마음에 들다.
    const at = word.lastIndexOf(' ');
    return text.includes(word) || (word.endsWith('다') && text.includes(word.slice(0, at)) && showsWord(text, word.slice(at + 1)));
  }
  return text.split(/[\s_.,?!/·…()“”"]+/).some((token) => token && isFormOf(token, word));
}
