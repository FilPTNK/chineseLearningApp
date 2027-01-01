import type { ReactNode } from 'react';
import { locale, t } from '../../lib/i18n';
import { LANGUAGE_INFO, type Language } from '../../lib/language';
import { speakKorean, useKoreanVoice, useVoice } from '../../lib/speech';
import { Icon } from '../Icon';

/** Plays Korean through the device voice. Renders nothing when the device has no Korean voice. */
export function SoundButton({ text, label = t('Play sound'), className = 'btn btn-soft' }: { text: string; label?: ReactNode; className?: string }) {
  const voice = useKoreanVoice();
  if (!voice) return null;
  return (
    <button type="button" className={className} onClick={() => speakKorean(text)}>
      <Icon name="sound" />
      {label}
    </button>
  );
}

/** Explains why there are no play buttons, once per page. */
export function VoiceNote({ language = 'ko' }: { language?: Language }) {
  const voice = useVoice(language);
  // Inside a sentence Vietnamese writes it small: tiếng Trung.
  const name = locale() ? LANGUAGE_INFO[language].name.replace('T', 't') : LANGUAGE_INFO[language].name;
  if (voice) return null;
  return (
    <p className="voice-note" role="note">
      {t('This device has no {0} voice, so {1} are {2}read aloud and questions that need the voice are left out. Adding a {3} voice in your system’s speech settings turns them on.', name, language === 'zh' ? t('only the words of HSK 1') : t('words'), language === 'zh' ? '' : t('not '), name)}
    </p>
  );
}
