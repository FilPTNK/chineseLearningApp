import { useSearchParams } from 'react-router-dom';
import { KOREAN_VOCAB } from '../../lib/koreanVocab';
import { WritingPractice } from '../Practice';

/** Due letters and words, written by hand. The same cards as /ko/review, which asks them as questions. */
export default function KoreanPracticePage() {
  const [params] = useSearchParams();
  return <WritingPractice vocab={KOREAN_VOCAB} plan={params.has('plan')} />;
}
