import { locale } from '../lib/i18n';
import { useEffect, useRef, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import { endBurst, getPurse, landCoin, type Burst } from '../lib/coinFlight';
import { playSfx } from '../lib/sfx';
import { Coin } from './RewardArt';

/** ms: a coin jumps out, hangs for a moment, then flies. Each one sets off a little after the one before. */
const OUT = 380;
const FLY = 520;
const GAP = 50;

/** Coins flying from a Collect button to the balance, on top of everything. Purely for show. */
export function CoinFlight({ bursts, shown }: { bursts: Burst[]; shown: number }) {
  const standIn = useRef<HTMLSpanElement>(null);
  if (!bursts.length) return null;
  return createPortal(
    <div className="coin-flight" aria-hidden="true">
      {bursts.some((b) => b.away) && (
        <span ref={standIn} className="coin-purse">
          <Coin />
          {shown.toLocaleString(locale('en'))}
        </span>
      )}
      {bursts.map((burst) => (
        <Pile key={burst.id} burst={burst} standIn={standIn} />
      ))}
    </div>,
    document.body,
  );
}

function Pile({ burst, standIn }: { burst: Burst; standIn: RefObject<HTMLSpanElement | null> }) {
  const ref = useRef<HTMLDivElement>(null);
  const { id, x, y, count, away } = burst;
  useEffect(() => {
    const target = away ? standIn.current : getPurse();
    if (!target) return endBurst(id);
    const icon = (target.querySelector('.coin') ?? target).getBoundingClientRect();
    const end = `translate(${icon.x + icon.width / 2}px, ${icon.y + icon.height / 2}px)`;
    let stopped = false;
    const flights = [...ref.current!.children].map((coin, i) => {
      // Out in a ring, wider than tall and mostly upwards, kept inside the window.
      const angle = (i / count) * 2 * Math.PI + Math.random() * 0.6;
      const reach = 45 + Math.random() * 55;
      const left = Math.min(window.innerWidth - 16, Math.max(16, x + Math.cos(angle) * reach * 1.25));
      const out = `translate(${left}px, ${y - 30 + Math.sin(angle) * reach * 0.8}px)`;
      const spin = (Math.random() - 0.5) * 300;
      const wait = i * GAP;
      const total = OUT + wait + FLY;
      const flight = coin.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(0.3)`, opacity: 1, easing: 'cubic-bezier(0.15, 0.9, 0.3, 1)' },
          { transform: `${out} rotate(${spin}deg) scale(1.1)`, opacity: 1, offset: OUT / total },
          { transform: `${out} rotate(${spin}deg) scale(1.1)`, opacity: 1, offset: (OUT + wait) / total, easing: 'cubic-bezier(0.5, 0, 0.85, 0.6)' },
          { transform: `${end} rotate(${spin + 180}deg) scale(0.75)`, opacity: 1 },
        ],
        { duration: total },
      );
      flight.onfinish = () => {
        if (stopped) return;
        playSfx('pickup', i / (count - 1));
        target.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }], 140);
        landCoin(id);
      };
      return flight;
    });
    // The full number stays for a moment before a stand-in leaves.
    const done = setTimeout(() => endBurst(id), OUT + (count - 1) * GAP + FLY + (away ? 900 : 200));
    return () => {
      stopped = true;
      clearTimeout(done);
      flights.forEach((flight) => flight.cancel());
    };
  }, [id, x, y, count, away, standIn]);
  return (
    <div ref={ref}>
      {Array.from({ length: count }, (_, i) => (
        <Coin key={i} />
      ))}
    </div>
  );
}
