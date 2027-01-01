import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { t } from '../lib/i18n';
import { radicalDirectory, type DirectoryEntry } from '../lib/radical-directory';
import { Icon } from './Icon';
import { RadicalPicture } from './RadicalPicture';
import { RadicalPlayer } from './RadicalPlayer';

/** Cards of radicals. The open one is kept in the address, so the back button closes it. */
export function RadicalCards({ entries }: { entries: DirectoryEntry[] }) {
  const [params, setParams] = useSearchParams();
  const open = (number: number) => {
    const next = new URLSearchParams(params);
    next.set('radical', String(number));
    setParams(next, { state: { opened: true } });
  };
  return (
    <ul className="radical-cards">
      {entries.map(({ number, forms, radical }) => (
        <li key={number}>
          <button type="button" className={`radical-card${radical.plain ? ' is-plain' : ''}`} onClick={() => open(number)}>
            {!radical.plain && (
              <svg viewBox="0 0 1024 1024" aria-hidden="true">
                <RadicalPicture id={radical.id} />
              </svg>
            )}
            <span className="radical-card__glyph" lang="zh-Hans">
              {radical.glyph}
              {forms.length > 0 && <small>{forms.join(' ')}</small>}
            </span>
            <span className="radical-card__name" lang="vi">
              <b>Bộ {radical.pinyin}</b>
              {radical.meaning}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Every radical: the ones Lessons teach with a picture first. */
export function RadicalDirectory() {
  const drawn = radicalDirectory.filter((r) => !r.radical.plain);
  const plain = radicalDirectory.filter((r) => r.radical.plain);
  return (
    <div className="radical-directory">
      <h2>{t('Learn with a picture')}</h2>
      <p className="muted">{t('Tap a radical to see the picture become the character, as in Lessons.')}</p>
      <RadicalCards entries={drawn} />
      <h2>{t('More radicals')}</h2>
      <p className="muted">{t('These have no picture yet. Tap one to see how it is written.')}</p>
      <RadicalCards entries={plain} />
    </div>
  );
}

/** The radical in the address, taught by the same player as in Lessons. */
export function RadicalDialog() {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const ref = useRef<HTMLDialogElement>(null);
  const number = Number(params.get('radical'));
  const entry = radicalDirectory.find((r) => r.number === number);

  useEffect(() => {
    if (entry && !ref.current?.open) ref.current?.showModal();
  }, [entry]);

  if (!entry) return null;
  const close = () => {
    if (state?.opened) return navigate(-1);
    const next = new URLSearchParams(params);
    next.delete('radical');
    setParams(next, { replace: true });
  };
  const { radical, forms, words } = entry;
  return (
    <dialog
      ref={ref}
      className="radical-dialog"
      aria-label={`Bộ ${radical.pinyin}`}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => e.target === ref.current && close()}
    >
      <div className="radical-dialog__body">
        <button type="button" className="btn btn-ghost radical-dialog__close" aria-label={t('Close')} onClick={close}>
          <Icon name="x" />
        </button>
        <RadicalPlayer key={number} radical={radical} />
        {forms.length > 0 && (
          <p className="radical-dialog__forms">
            {t('Also written')}{' '}<span lang="zh-Hans">{forms.join('  ')}</span>
          </p>
        )}
        <h2>{t('Words with this radical')}</h2>
        <ul className="radical-dialog__words">
          {words.map(([word, pinyin, meaning]) => (
            <li key={word}>
              <span lang="zh-Hans">{word}</span>
              <span className="muted" lang="zh-Latn-pinyin">{pinyin}</span>
              <span lang="vi">{meaning}</span>
            </li>
          ))}
        </ul>
      </div>
    </dialog>
  );
}
