import { readFileSync } from 'node:fs';
import { render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { FinishScreen } from '../components/FinishScreen';
import { LoaderArt } from '../components/Loading';
import { cheer, percent } from '../lib/cheer';
import { ProgressProvider } from '../state/ProgressContext';

const word = (id: string) => ({ id, text: id, roman: 'x', sound: '', say: id, meaning: 'y' });

it('cheers by result, and never mocks a bad round', () => {
  expect(percent({ correct: 3, total: 4 })).toBe(75);
  expect(percent({ correct: 0, total: 0 })).toBe(0);
  expect([null, 100, 80, 50, 49].map(cheer)).toEqual(['Well done!', 'Perfect round!', 'Great work!', 'Nice progress!', 'Good effort. Every try helps.']);
});

it('lists missed words apart from the ones that went right', () => {
  window.scrollTo = vi.fn();
  render(
    <ProgressProvider>
      <FinishScreen title="Review complete" score={{ correct: 1, total: 2 }} words={[word('好'), word('你')]} missed={new Set(['你'])} actions={<button>Done</button>} />
    </ProgressProvider>,
  );
  const missed = screen.getByRole('heading', { name: 'These will come back soon' }).parentElement!;
  expect(within(missed).getByText('你')).toBeInTheDocument();
  expect(within(missed).queryByText('好')).toBeNull();
  expect(screen.getByText('0/10')).toBeInTheDocument();
  expect(window.scrollTo).toHaveBeenCalledWith(0, 0);
});

it('draws the same globe in the app as on the opening screen in index.html', () => {
  const page = new DOMParser().parseFromString(readFileSync('index.html', 'utf8'), 'text/html');
  const tidy = (html: string) => html.replace(/>\s+</g, '><');
  const { container } = render(<LoaderArt />);
  expect(tidy(container.innerHTML)).toBe(tidy(page.querySelector('#splash .loader__art')!.outerHTML));
});
