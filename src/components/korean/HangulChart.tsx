import { t } from '../../lib/i18n';
import { VoiceNote } from './SoundButton';
import { getHangulUnit, type HangulItem } from '../../lib/hangul';
import { speakKorean, useKoreanVoice } from '../../lib/speech';
import { useProgress } from '../../state/ProgressContext';

/** The 40 letters in four groups, each gathered from the units that teach them. */
const SECTIONS = [
  { id: 'vowels', title: t('Basic vowels'), units: ['basic-vowels', 'y-vowels'] },
  { id: 'consonants', title: t('Basic consonants'), units: ['first-consonants', 'more-consonants', 'aspirated-consonants'] },
  { id: 'compound', title: t('Compound vowels'), units: ['vowels-with-i', 'combined-vowels'] },
  { id: 'tense', title: t('Tense consonants'), units: ['tense-consonants'] },
];

export function HangulChart() {
  const { state } = useProgress();
  const voice = useKoreanVoice();

  const Letter = ({ item }: { item: HangulItem }) => {
    const learned = Boolean(state.srs[item.id]);
    const content = (
      <>
        <span className="jamo__char" lang="ko">
          {item.text}
        </span>
        <span className="jamo__roman">{item.roman}</span>
        {voice && (
          <span className="jamo__word" lang="ko">
            {item.example!.word}
          </span>
        )}
        {learned && <span className="visually-hidden">{t('(learned)')}</span>}
      </>
    );
    const className = `jamo${learned ? ' is-learned' : ''}`;
    return voice ? (
      <button type="button" className={className} onClick={() => speakKorean(item.example!.word)} aria-label={t('{0}, {1}. Play {2}', item.text, item.roman, item.example!.word)}>
        {content}
      </button>
    ) : (
      <span className={className}>{content}</span>
    );
  };

  return (
    <>
      <p className="muted">
        {t('All 40 letters with how they are read.{0} Letters you have learned are green.', voice ? t(' Tap a letter to hear it in the word below it.') : '')}
      </p>
      <VoiceNote />
      {SECTIONS.map((section) => {
        const items = section.units.flatMap((slug) => getHangulUnit(slug)!.items);
        return (
          <section key={section.id} className="chart-section" aria-labelledby={`chart-${section.id}`}>
            <h2 id={`chart-${section.id}`}>
              {section.title} <span className="muted small">· {items.length}</span>
            </h2>
            <ul className="jamo-grid">
              {items.map((item) => (
                <li key={item.id}>
                  <Letter item={item} />
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </>
  );
}
