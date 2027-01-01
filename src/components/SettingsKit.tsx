import { useId, useLayoutEffect, useRef, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

export const Group = ({ children }: { children: ReactNode }) => <div className="set-group">{children}</div>;

type RowProps = {
  title: string;
  detail?: ReactNode;
  danger?: boolean;
};

function RowHead({ title, detail, htmlFor, titleId, detailId }: RowProps & { htmlFor?: string; titleId?: string; detailId?: string }) {
  return (
    <div className="set-row__text">
      <h3 id={titleId}>{htmlFor ? <label htmlFor={htmlFor}>{title}</label> : title}</h3>
      {detail && <div className="set-row__detail" id={detailId}>{detail}</div>}
    </div>
  );
}

/**
 * One line: what it is, its value and one button. What the button opens replaces it below the line, and focus
 * comes back to the button when that closes.
 */
export function Row({
  action,
  children,
  ...head
}: RowProps & {
  action?: { label: string; name?: string; onClick: () => void; disabled?: boolean };
  /** The open form, or null while closed. */
  children?: ReactNode;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const open = Boolean(children);
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    if (wasOpen.current && !open) button.current?.focus();
    wasOpen.current = open;
  }, [open]);
  return (
    <div className={`set-row${head.danger ? ' is-danger' : ''}`}>
      <RowHead {...head} />
      {action && !open && (
        <button ref={button} type="button" className="btn set-row__action" onClick={action.onClick} disabled={action.disabled} aria-label={action.name}>
          {action.label}
        </button>
      )}
      {open && <div className="set-row__form">{children}</div>}
    </div>
  );
}

/** A setting that lives on another page. */
export function LinkRow({ to, label, ...head }: RowProps & { to: string; label: string }) {
  return (
    <div className="set-row">
      <RowHead {...head} />
      <Link to={to} className="btn set-row__action">{label}</Link>
    </div>
  );
}

/** A setting that is on or off. The whole line can be tapped. */
export function SwitchRow({ checked, onChange, ...head }: RowProps & { checked: boolean; onChange: (on: boolean) => void }) {
  const id = useId();
  return (
    <div className="set-row set-row--switch">
      <RowHead {...head} htmlFor={id} detailId={`${id}-detail`} />
      <input
        id={id}
        type="checkbox"
        className="set-switch"
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        aria-describedby={head.detail ? `${id}-detail` : undefined}
      />
    </div>
  );
}

/** A setting with a few values, all in view. Real radio buttons, so the arrow keys move between them. */
export function ChoiceRow<T extends string | number | false>({
  value,
  options,
  onChange,
  large = false,
  ...head
}: RowProps & {
  value: T;
  options: readonly { value: T; label: string; name?: string; picture?: ReactNode }[];
  onChange: (value: T) => void;
  /** Cards with a picture, on a line of their own. */
  large?: boolean;
}) {
  const id = useId();
  return (
    <div className={`set-row set-row--choice${large ? ' is-large' : ''}`}>
      <RowHead {...head} titleId={id} detailId={`${id}-detail`} />
      <div className={large ? 'set-cards' : 'set-choices'} role="radiogroup" aria-labelledby={id} aria-describedby={head.detail ? `${id}-detail` : undefined}>
        {options.map((option) => (
          <label key={String(option.value)}>
            <input type="radio" name={id} checked={option.value === value} onChange={() => onChange(option.value)} aria-label={option.name} />
            {option.picture}
            <span>{option.label}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
