import { useEffect, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { FinishScreen } from '../components/FinishScreen';
import { Icon } from '../components/Icon';
import { Loading } from '../components/Loading';
import { ToneLine } from '../components/ToneLine';
import { QuizRunner, type QuizResult } from '../components/QuizRunner';
import type { Question } from '../lib/hangulQuiz';
import { playSyllable, stopRecording, withRecordings } from '../lib/recordings';
import { buildSoundRound, SOUND_SETS, tonesDiffer, toPinyin, type SoundSet } from '../lib/sounds';

/** Listening practice: tap sounds to compare them, then a round of questions. Nothing here is graded or saved. */
export default function SoundsPage() {
  const [params, setParams] = useSearchParams();
  const [playing, setPlaying] = useState<{ syllable: string; run: number } | null>(null);
  const [failed, setFailed] = useState(false);
  const set = SOUND_SETS.find((s) => s.id === params.get('set')) ?? SOUND_SETS[0];
  useEffect(() => stopRecording, []);

  const play = async (syllable: string) => {
    setPlaying((p) => ({ syllable, run: (p?.run ?? 0) + 1 }));
    setFailed(!(await playSyllable(syllable)));
  };

  return (
    <section className="page library sounds">
      <header className="page-head">
        <h1>{t('Sounds')}</h1>
        <p>{t('Tap to hear and compare. When you can tell them apart, try ten questions.')}</p>
      </header>
      <div className="sounds__sets" role="group" aria-label={t('Sounds to compare')}>
        {SOUND_SETS.map((s) => (
          <button key={s.id} type="button" className={`btn${s === set ? ' is-active' : ''}`} aria-pressed={s === set} onClick={() => setParams({ set: s.id }, { replace: true })}>
            {s.title}
          </button>
        ))}
      </div>
      <article className="card sounds__card">
        <h2>{set.title}</h2>
        <ul className="sounds__groups">
          {set.groups.map((group) => (
            <li key={group.join()}>
              {group.map((syllable) => (
                <button key={syllable} type="button" className={`sound-key${playing?.syllable === syllable ? ' is-active' : ''}`} lang="zh-Latn" aria-label={t('Play {0}', toPinyin(syllable))} onClick={() => void play(syllable)}>
                  {tonesDiffer(group) && <ToneLine syllable={syllable} run={playing?.syllable === syllable ? playing.run : 0} />}
                  {toPinyin(syllable)}
                </button>
              ))}
            </li>
          ))}
        </ul>
        {failed && <p role="alert">{t('The sound couldn’t be played. Check your connection and try again.')}</p>}
        <Link to={`/zh/sounds/${set.id}`} className="btn btn-primary btn-large">
          {t('Start ten questions')}
          <Icon name="arrow" />
        </Link>
      </article>
    </section>
  );
}

/** One round of a set, full screen. */
export function SoundRoundPage() {
  const { set: id } = useParams();
  const set = SOUND_SETS.find((s) => s.id === id);
  return set ? <SoundRound key={set.id} set={set} /> : <Navigate to="/zh/sounds" replace />;
}

function SoundRound({ set }: { set: SoundSet }) {
  const [round, setRound] = useState(0);
  const [questions, setQuestions] = useState<Question[] | null>(null);
  const [result, setResult] = useState<QuizResult | null>(null);
  const back = `/zh/sounds?set=${set.id}`;
  const next = SOUND_SETS[SOUND_SETS.indexOf(set) + 1];

  useEffect(() => {
    let active = true;
    setQuestions(null);
    setResult(null);
    void withRecordings(buildSoundRound(set)).then((list) => active && setQuestions(list));
    return () => {
      active = false;
    };
  }, [set, round]);

  if (result)
    return (
      <FinishScreen
        kind="sounds"
        title={t('Listening round complete')}
        score={result}
        actions={
          <>
            <button className="btn btn-primary btn-large" onClick={() => setRound(round + 1)}>
              {t('Another round')}
            </button>
            <Link to={next ? `/zh/sounds?set=${next.id}` : back} className="btn btn-large">
              {next ? t('Next: {0}', next.title) : t('Back to sounds')}
            </Link>
          </>
        }
      />
    );
  if (!questions) return <Loading label={t('Loading sounds…')} />;
  if (!questions.length)
    return (
      <section className="page quiz-page empty-state">
        <h1>{t('The sounds couldn’t be loaded')}</h1>
        <p className="muted">{t('Check your connection and try again.')}</p>
        <div className="button-row">
          <button className="btn btn-primary" onClick={() => setRound(round + 1)}>
            {t('Try again')}
          </button>
          <Link to={back} className="btn">
            {t('Back to sounds')}
          </Link>
        </div>
      </section>
    );
  return <QuizRunner key={round} questions={questions} label={set.title} language="zh" exitTo={back} onFinish={setResult} />;
}
