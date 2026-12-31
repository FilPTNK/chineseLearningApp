import type { CharNote } from '../data/chinese/characters';
import type { Playback } from '../lib/playback';

/** Where a character comes from, for the curious: closed until it is opened. */
export function MoreAbout({ char, more, playback }: { char: string; more: NonNullable<CharNote['more']>; playback: Playback }) {
  return (
    // Reading takes longer than a scene, so the animation waits.
    <details className="player__more" onToggle={(e) => e.currentTarget.open && playback.playing && !playback.last && playback.toggle()}>
      <summary>
        More about <span lang="zh-Hans">{char}</span>
      </summary>
      <div className="player__more-text" lang="vi">
        {more.map(({ title, text, points }) => (
          <section key={title ?? text}>
            {title && <h3>{title}</h3>}
            {text && <p>{text}</p>}
            {points && (
              <ul>
                {points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </details>
  );
}
