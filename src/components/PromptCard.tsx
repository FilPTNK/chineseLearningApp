import { LANGUAGE_INFO, type Language } from '../lib/language';
import type { Word } from '../lib/types';

interface Props {
  word: Word;
  language?: Language;
  /** Show the characters too (after answering, or while learning). */
  showHanzi?: boolean;
}

export function PromptCard({ word, language = 'zh', showHanzi = false }: Props) {
  return (
    <div className="prompt-card">
      <p className="prompt-card__english">{word.english}</p>
      <p className="prompt-card__pinyin" lang={language === 'ko' ? 'ko-Latn' : 'zh-Latn-pinyin'}>
        {word.pinyin}
      </p>
      {showHanzi && (
        <p className="prompt-card__hanzi" lang={LANGUAGE_INFO[language].lang}>
          {word.hanzi}
        </p>
      )}
    </div>
  );
}
