import { t } from '../lib/i18n';
import type { Playback } from '../lib/playback';
import type { Language } from '../lib/language';
import { speak, useVoice } from '../lib/speech';
import { Icon } from './Icon';

/** One bar per scene; the ones already shown are filled. */
export function PlayerTrack({ at, total }: Pick<Playback, 'at' | 'total'>) {
  if (total < 2) return null;
  return (
    <ol className="player__track" aria-label={t('Scene {0} of {1}', at + 1, total)}>
      {Array.from({ length: total }, (_, i) => (
        <li key={i} className={i <= at ? 'is-seen' : ''} />
      ))}
    </ol>
  );
}

export function PlayerControls({ playback, say, language = 'zh' }: { playback: Playback; say: string; language?: Language }) {
  const voice = useVoice(language, say);
  const { at, last, playing, total, replay, stepTo, toggle } = playback;
  return (
    <div className="player__controls">
      {total > 1 && (
        <button type="button" className="icon-button" onClick={() => stepTo(at - 1)} disabled={at === 0} aria-label={t('Previous scene')}>
          <Icon name="back" />
        </button>
      )}
      {last ? (
        <button type="button" className="btn btn-small" onClick={replay}>
          <Icon name="replay" />
          {t('Watch again')}
        </button>
      ) : (
        <button type="button" className="btn btn-small" onClick={toggle}>
          <Icon name={playing ? 'pause' : 'play'} />
          {playing ? t('Pause') : t('Play')}
        </button>
      )}
      {total > 1 && (
        <button type="button" className="icon-button" onClick={() => stepTo(at + 1)} disabled={last} aria-label={t('Next scene')}>
          <Icon name="arrow" />
        </button>
      )}
      {voice && (
        <button type="button" className="icon-button say" onClick={() => speak(say, language)} aria-label={`Play: ${say}`}>
          <Icon name="sound" />
        </button>
      )}
    </div>
  );
}
