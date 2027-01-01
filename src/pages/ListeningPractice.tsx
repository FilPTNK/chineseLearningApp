import { useSearchParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { ContextRecording } from '../components/ContextRecording';
import contexts from '../data/word-contexts.json';

export default function ListeningPractice() {
  const [params, setParams] = useSearchParams();
  const selected = contexts.find(item => item.id === params.get('clip'));
  return (
    <section className="page listening-library">
      <h1>{t('Listening practice')}</h1>
      <div className="listening-library__choice">
        <label htmlFor="practice-recording">{t('Recording')}</label>
        <select id="practice-recording" value={selected?.id ?? ''} onChange={event => setParams({ mode: 'listening', clip: event.target.value })}>
          <option value="">{t('Choose a recording')}</option>
          {['Sentence', 'Dialogue', 'Passage'].map(kind => (
            <optgroup key={kind} label={kind}>
              {contexts.filter(item => item.kind === kind).map(item => (
                <option key={item.id} value={item.id}>{item.title}</option>
              ))}
            </optgroup>
          ))}
        </select>
      </div>
      {selected && <article className="listening-library__clip">
        <h2>{selected.title}</h2>
        <ContextRecording key={selected.id} example={selected} />
      </article>}
    </section>
  );
}
