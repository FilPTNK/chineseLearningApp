import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { t } from '../../lib/i18n';
import { REVIEW_SIZE, ReviewRound } from '../../components/ReviewRound';
import { buildReviewQuiz } from '../../lib/hangulQuiz';
import { KOREAN_VOCAB } from '../../lib/koreanVocab';
import { vocabItem } from '../../lib/vocabItem';
import { forLanguage } from '../../lib/language';
import { shuffle } from '../../lib/random';
import { useKoreanVoice } from '../../lib/speech';
import { buildQueue } from '../../lib/srs';
import { CHECKPOINT_SIZE, endOfDay } from '../../lib/studyPlan';
import { useProgress } from '../../state/ProgressContext';
import { useWords } from '../../state/useWords';

/** Reviews letters, words and patterns. From the study plan it takes everything due today, or a mix of all that was learned. */
export default function KoreanReviewPage() {
  const { state, logStudy } = useProgress();
  const [params] = useSearchParams();
  const plan = params.get('plan');
  const checkpoint = plan === 'checkpoint';
  const voice = useKoreanVoice();
  const cards = forLanguage(state.srs, 'ko');
  const queue = (ahead: boolean) =>
    checkpoint
      ? shuffle(Object.keys(cards), Math.random).slice(0, CHECKPOINT_SIZE)
      : buildQueue(cards, plan ? endOfDay(Date.now()) : Date.now(), { size: REVIEW_SIZE, includeNotDue: ahead });

  const [ids, setIds] = useState<string[]>(() => queue(false));
  const [round, setRound] = useState(0);

  const { words, error } = useWords(ids, KOREAN_VOCAB);
  // Built once per round: answering changes the cards, which must not reshuffle the quiz.
  const questions = useMemo(() => {
    if (!words) return null;
    const vocab = Object.fromEntries(ids.filter((id) => words[id]).map((id) => [id, vocabItem(words[id])]));
    return buildReviewQuiz(ids, { listen: voice, vocab });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [round, words !== null]);

  return (
    <ReviewRound
      language="ko"
      questions={questions}
      error={Boolean(error)}
      hasCards={Object.keys(cards).length > 0}
      emptyHint={t('Finish a unit to add its letters and words to your review deck.')}
      exitTo={plan ? '/ko/plan' : '/ko'}
      checkpoint={checkpoint}
      onDone={(r) => logStudy({ kind: checkpoint ? 'checkpoint' : 'review', words: r.total, score: (r.correct / r.total) * 100 }, 'ko')}
      round={round}
      onStart={(ahead) => {
        setIds(queue(ahead));
        setRound((r) => r + 1);
      }}
    />
  );
}
