import { t } from '../lib/i18n';
import { APP_NAME } from '../lib/brand';

export function AboutPage() {
  const base = import.meta.env.BASE_URL;
  return (
    <section className="page about">
      <h1>{t('About')}</h1>
      <p>
        {t(
          '{0} helps you learn new scripts. In Chinese, each word is taught stroke by stroke, then practiced from memory. In Korean, you learn to read Hangul letter by letter, then whole words. Both use a spaced-repetition schedule: what you miss comes back sooner, what you know comes back less often.',
          APP_NAME,
        )}
      </p>

      <h2>{t('Credits')}</h2>
      <p>Semantic and phonetic component records are adapted from <a href="https://github.com/skishore/makemeahanzi">Make Me a Hanzi</a> for the HSK vocabulary. <a href={`${base}HANZI-DICTIONARY-LICENSE.txt`}>Attribution</a> · <a href={`${base}HANZI-DICTIONARY-LGPL.txt`}>Data license</a>.</p>
      <ul>
        <li>
          Mandarin recordings for the HSK examples and AI research terms were synthesized with{' '}
          <a href="https://huggingface.co/myshell-ai/MeloTTS-Chinese">MeloTTS Chinese</a> (MIT License).
        </li>
        <li>
          Dictionary radicals come from the primary radical-stroke index in{' '}
          <a href="https://www.unicode.org/Public/17.0.0/ucd/Unihan.zip">Unicode 17 Unihan</a> and{' '}
          <a href="https://www.unicode.org/Public/17.0.0/ucd/CJKRadicals.txt">CJKRadicals</a>, under the{' '}
          <a href={`${base}UNICODE-LICENSE.txt`}>Unicode License</a>.
        </li>
        <li>
          Stroke checking and animation: <a href="https://hanziwriter.org">Hanzi Writer</a> (MIT License).
        </li>
        <li>
          Stroke order data: <a href="https://github.com/chanind/hanzi-writer-data">hanzi-writer-data</a>, derived from{' '}
          <a href="https://github.com/skishore/makemeahanzi">Make Me a Hanzi</a> and the Arphic PL KaitiM GB and UKai
          fonts, under the <a href={`${base}char-data/ARPHICPL.TXT`}>Arphic Public License</a>.
        </li>
        <li>
          Chinese syllables and the words of HSK 1, on devices without a Chinese voice: a computer voice made with{' '}
          <a href="https://huggingface.co/hexgrad/Kokoro-82M-v1.1-zh">Kokoro</a> (Apache License 2.0).{' '}
          <a href={`${base}sounds/SOURCE.txt`}>Details</a>.
        </li>
        <li>
          Korean sounds and the words of the Chinese lessons are spoken by your device’s own text-to-speech voice when it has one. Romanization follows
          the Revised Romanization of Korean, written syllable by syllable.
        </li>
        <li>
          Fonts: <a href="https://github.com/lxgw/LxgwWenKai">LXGW WenKai</a>, Noto Sans KR, Inter and
          Be Vietnam Pro, all under the SIL Open Font License.
        </li>
        <li>
          Vocabulary lists: <a href="https://github.com/drkameleon/complete-hsk-vocabulary">complete-hsk-vocabulary</a>{' '}
          (MIT License), using the HSK 3.0 lists: levels 1–6
          and 7–9.
        </li>
        <li>
          Korean words, levels, readings and English meanings:{' '}
          <a href="https://krdict.korean.go.kr/eng">Korean-English Learners’ Dictionary</a>, National Institute of Korean
          Language, licensed <a href="https://creativecommons.org/licenses/by-sa/2.0/kr/">CC BY-SA 2.0 KR</a>. Meanings have
          been shortened, and the split into TOPIK 1–6 is our own estimate, not an official list.
        </li>
        <li>
          Old characters next to the radicals: traced from the{' '}
          <a href="https://commons.wikimedia.org/wiki/Commons:Ancient_Chinese_characters">Ancient Chinese characters</a> project on
          Wikimedia Commons (public domain).
        </li>
        <li>
          English definitions: <a href="https://www.mdbg.net/chinese/dictionary?page=cc-cedict">CC-CEDICT</a>, licensed{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. Definitions have been shortened
          and some were rewritten for use as prompts.
        </li>
        <li>
          Korean grammar by level: based on the International Standard Curriculum for Korean (2017) by the National Institute of Korean
          Language, as listed by <a href="https://shadowingkorean.com/korean-grammar-list/">Shadowing Korean</a> (KOGL Type 1). The
          lessons and examples are our own.
        </li>
      </ul>

      <h2>{t('Privacy')}</h2>
      <p>
        {t(
          'Your progress is stored in your browser. If you sign in, it is also stored in your account so it can sync between devices. The account holds only your email address, display name and learning progress. If anonymous page analytics or error reporting are switched on for this site, they don’t use cookies or collect your progress. Read the full {0}.',
          <a href={`${base}privacy`}>{t('privacy policy')}</a>,
        )}
      </p>
    </section>
  );
}
