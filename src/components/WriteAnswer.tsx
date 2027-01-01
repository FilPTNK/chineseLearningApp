import { useRef } from 'react';
import { t } from '../lib/i18n';
import type { Question } from '../lib/hangulQuiz';
import { isPass } from '../lib/srs';
import { WritingCells } from './WritingCells';

interface Props {
  question: Question;
  answered: boolean;
  onAnswer: (right: boolean) => void;
  /** Swaps the writing questions of this round for ones to tap. */
  onCannotWrite: () => void;
}

/** The boxes of a question answered by hand. Once answered they show the whole word. */
export default function WriteAnswer({ question, answered, onAnswer, onCannotWrite }: Props) {
  const cells = useRef(question.cells ?? []).current;
  const toWrite = cells.filter((c) => c.mode !== 'given').length;
  return (
    <>
      <WritingCells cells={cells} hintAfterMisses={3} finished={answered} onDone={(mistakes) => onAnswer(isPass(mistakes, toWrite))} />
      {!answered && (
        <div className="button-row write-help">
          <button type="button" className="btn" onClick={() => onAnswer(false)}>
            {t('I don’t remember')}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onCannotWrite}>
            {t('Can’t write now')}
          </button>
        </div>
      )}
    </>
  );
}
