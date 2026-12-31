import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';
import { QuizRunner } from '../components/QuizRunner';
import { ToneLine } from '../components/ToneLine';
import { soundQuestion, tonesDiffer } from '../lib/sounds';

vi.mock('../lib/recordings', () => ({ playSyllable: vi.fn(async () => true), stopRecording: vi.fn() }));

const quiz = (group: string[]) =>
  render(
    <MemoryRouter>
      <QuizRunner questions={[soundQuestion(group)]} label="Sounds" language="zh" exitTo="/" onFinish={() => {}} />
    </MemoryRouter>,
  );

test('each tone has its own line', () => {
  const paths = ['ma1', 'ma2', 'ma3', 'ma4'].map((s) => render(<ToneLine syllable={s} />).container.querySelector('.tone-line__path')!.getAttribute('d'));
  expect(new Set(paths).size).toBe(4);
});

test('lines are drawn only where they help to tell the answers apart', () => {
  expect(tonesDiffer(['ma1', 'ma2'])).toBe(true);
  expect(tonesDiffer(['ba4', 'pa4'])).toBe(false);
  expect(quiz(['ba4', 'pa4']).container.querySelector('.tone-line')).toBeNull();
});

test('playing a sound again after the answer draws its line', () => {
  const { container } = quiz(['ma1', 'ma2', 'ma3', 'ma4']);
  expect(container.querySelectorAll('.choice .tone-line')).toHaveLength(4);
  fireEvent.click(container.querySelector('.choice')!);
  fireEvent.click(screen.getByRole('button', { name: 'Play mà' }));
  expect(container.querySelectorAll('.compare .is-running')).toHaveLength(1);
  expect(screen.getByRole('button', { name: 'Play mà' }).querySelector('.is-running')).not.toBeNull();
});
