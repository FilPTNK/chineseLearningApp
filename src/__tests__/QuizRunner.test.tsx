import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QuizRunner } from '../components/QuizRunner';
import { getHangulItem } from '../lib/hangul';
import type { Question } from '../lib/hangulQuiz';
import { getCourseLesson, KOREAN_COURSE } from '../lib/koreanCourse';
import { fill } from '../lib/koreanLesson';
import { exerciseQuestion, orderQuestion } from '../lib/courseQuiz';

const { playSyllable } = vi.hoisted(() => ({ playSyllable: vi.fn() }));
vi.mock('../lib/recordings', () => ({ playSyllable, stopRecording: () => {} }));

const question = (id: string, options: string[]): Question => {
  const item = getHangulItem(id)!;
  return { kind: 'read', item, answer: item.roman, options };
};

function setup() {
  const onAnswer = vi.fn();
  const onFinish = vi.fn();
  const questions = [question('ko:ㅏ', ['a', 'eo', 'o', 'u']), question('ko:ㅓ', ['a', 'eo', 'o', 'u'])];
  render(
    <MemoryRouter>
      <QuizRunner questions={questions} label="Unit 1" exitTo="/ko" onAnswer={onAnswer} onFinish={onFinish} />
    </MemoryRouter>,
  );
  return { onAnswer, onFinish };
}

it('brings a missed question back once and finishes with the first-try score', () => {
  const { onAnswer, onFinish } = setup();

  fireEvent.click(screen.getByRole('button', { name: 'o' }));
  expect(screen.getByRole('status')).toHaveTextContent('Not quite');
  expect(screen.getByRole('status')).toHaveTextContent('come back at the end');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

  fireEvent.click(screen.getByRole('button', { name: 'eo' }));
  expect(screen.getByRole('status')).toHaveTextContent('Correct');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

  // ㅏ again, now third of three.
  expect(screen.getByText('3 / 3')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'a' }));
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

  expect(onAnswer).toHaveBeenCalledTimes(2);
  expect(onAnswer.mock.calls.map(([q, right]) => [q.item.id, right])).toEqual([
    ['ko:ㅏ', false],
    ['ko:ㅓ', true],
  ]);
  expect(onFinish).toHaveBeenCalledWith({ correct: 1, total: 2 });
});

it('answers with the number keys', () => {
  const { onAnswer } = setup();
  fireEvent.keyDown(window, { key: '1' });
  expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ answer: 'a' }), true);
  expect(screen.getByRole('button', { name: 'a' })).toBeDisabled();
});

it('builds a word from syllable tiles and can take a tile back', () => {
  const item = getHangulItem('ko:ㅠ')!;
  const spell: Question = {
    kind: 'spell',
    item,
    answer: '우유',
    word: { word: '우유', roman: 'uyu', meaning: 'milk' },
    options: ['유', '나', '우', '라'],
  };
  const onAnswer = vi.fn();
  render(
    <MemoryRouter>
      <QuizRunner questions={[spell]} label="Unit 2" exitTo="/ko" onAnswer={onAnswer} onFinish={vi.fn()} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Build the word' })).toBeInTheDocument();

  fireEvent.click(screen.getByRole('button', { name: /나/ }));
  fireEvent.click(screen.getByRole('button', { name: 'Take back' }));
  expect(screen.getByRole('button', { name: /나/ })).toBeEnabled();

  fireEvent.click(screen.getByRole('button', { name: /우/ }));
  fireEvent.click(screen.getByRole('button', { name: /유/ }));
  expect(onAnswer).toHaveBeenCalledWith(spell, true);
  expect(screen.getByRole('status')).toHaveTextContent('Correct');
  expect(screen.getByRole('status')).toHaveTextContent('means “milk”');
});

describe('beginner course questions', () => {
  const lesson = getCourseLesson('i-am')!;
  const render1 = (q: Question) => {
    const onAnswer = vi.fn();
    render(
      <MemoryRouter>
        <QuizRunner questions={[q]} label="Lesson" exitTo="/ko" onAnswer={onAnswer} onFinish={vi.fn()} />
      </MemoryRouter>,
    );
    return onAnswer;
  };

  it('fills a blank and shows the finished sentence', () => {
    const q = exerciseQuestion(lesson, fill('저는 학생___.', 'I am a student.', ['이에요', '예요']), () => 0.5);
    const onAnswer = render1(q);
    expect(screen.getByRole('heading', { name: 'Fill in the blank' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '이에요' }));
    expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ kind: 'fill' }), true);
    expect(screen.getByRole('status')).toHaveTextContent('저는 학생이에요.');
    expect(screen.getByRole('status')).toHaveTextContent('I am a student.');
  });

  it('puts words in order with tiles', () => {
    const q = { ...orderQuestion(KOREAN_COURSE, lesson, { text: '저는 베트남 사람이에요.', en: 'I am Vietnamese.' })!, options: ['사람이에요', '저는', '베트남'] };
    const onAnswer = render1(q);
    expect(screen.getByRole('heading', { name: 'Put the words in order' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /저는/ }));
    fireEvent.click(screen.getByRole('button', { name: /베트남/ }));
    fireEvent.keyDown(window, { key: 'Backspace' });
    fireEvent.click(screen.getByRole('button', { name: /베트남/ }));
    fireEvent.click(screen.getByRole('button', { name: /사람이에요/ }));
    expect(onAnswer).toHaveBeenCalledWith(expect.objectContaining({ kind: 'order' }), true);
    expect(screen.getByRole('status')).toHaveTextContent('Correct');
  });
});

it('asks which radical a picture shows, and what a radical means', async () => {
  const item = { id: 'radical:大', text: '大', roman: 'dà', meaning: 'to lớn', sound: '', say: '大' };
  const questions: Question[] = [
    { kind: 'radical', item, picture: '大', answer: '大', options: ['大', '水', '口'] },
    { kind: 'radical', item, answer: 'to lớn', options: ['to lớn', 'nước', 'cái miệng'] },
  ];
  render(
    <MemoryRouter>
      <QuizRunner questions={questions} language="zh" label="Part 1" exitTo="/zh" onFinish={() => {}} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Which radical is this?' })).toBeInTheDocument();
  const picture = screen.getByRole('img');
  await vi.waitFor(() => expect(picture.querySelector('.pic')).not.toBeNull());
  // The label must not give the answer away.
  expect(picture).not.toHaveAccessibleName(/大/);
  fireEvent.click(screen.getByRole('button', { name: '大' }));
  expect(screen.getByRole('status')).toHaveTextContent('大 is read dà and means “to lớn”.');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
  expect(screen.getByRole('heading', { name: 'What does this radical mean?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'to lớn' }));
  expect(screen.getByRole('status')).toHaveTextContent('Correct');
});

it('asks for a word in a sentence, for an answer and for what to say in a moment', () => {
  const item = { id: 'zh:谁', text: '谁', roman: 'shéi', meaning: 'who', sound: '', say: '谁' };
  const questions: Question[] = [
    { kind: 'use', item, prompt: '他是___？', hint: 'Who is he?', answer: '谁', options: ['哪', '谁', '吗'], full: { text: '他是谁？', roman: 'Tā shì shéi?', en: 'Who is he?' } },
    { kind: 'reply', item, prompt: '那是谁？', hint: 'Nà shì shéi?', answer: '那是我妈妈。', options: ['不是。', '那是我妈妈。', '我是医生。'], full: { text: '那是谁？ 那是我妈妈。', en: 'Who is that? That’s my mom.' } },
    { kind: 'situation', item, prompt: 'You bump into someone.', answer: '对不起！', options: ['对不起！', '谢谢！', '你好！'], full: { text: '对不起！', en: 'I’m sorry!' } },
  ];
  const onAnswer = vi.fn();
  render(
    <MemoryRouter>
      <QuizRunner questions={questions} language="zh" label="Part 1" exitTo="/zh" onAnswer={onAnswer} onFinish={() => {}} />
    </MemoryRouter>,
  );
  expect(screen.getByRole('heading', { name: 'Fill in the blank' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '谁' }));
  expect(screen.getByRole('status')).toHaveTextContent('Tā shì shéi?');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

  expect(screen.getByRole('heading', { name: 'What do you answer?' })).toBeInTheDocument();
  expect(screen.getByText('Nà shì shéi?')).toBeInTheDocument();
  // What the line means is only told afterwards: understanding it is the question.
  expect(screen.queryByText(/Who is that/)).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: '那是我妈妈。' }));
  expect(screen.getByRole('status')).toHaveTextContent('That’s my mom.');
  fireEvent.click(screen.getByRole('button', { name: 'Continue' }));

  expect(screen.getByRole('heading', { name: 'What do you say?' })).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: '谢谢！' }));
  expect(screen.getByRole('status')).toHaveTextContent('Not quite');
  expect(onAnswer.mock.calls.map(([q, right]) => [q.kind, right])).toEqual([['use', true], ['reply', true], ['situation', false]]);
});

describe('sound questions', () => {
  const item = (id: string) => ({ id, text: '', roman: '', sound: '', say: '' });
  const sound = (id: string): Question => ({ kind: 'sound', item: item(id), answer: 'hǎo', options: ['hāo', 'hǎo'], sounds: ['hao1', 'hao3'] });
  const word: Question = { kind: 'read', item: { ...item('zh:好'), text: '好', roman: 'hǎo' }, answer: 'hǎo', options: ['hǎo', 'nǐ'] };
  const run = (questions: Question[]) => {
    const onAnswer = vi.fn();
    const onFinish = vi.fn();
    render(
      <MemoryRouter>
        <QuizRunner questions={questions} language="zh" label="Part 1" exitTo="/zh" onAnswer={onAnswer} onFinish={onFinish} />
      </MemoryRouter>,
    );
    return { onAnswer, onFinish };
  };
  beforeEach(() => playSyllable.mockClear());

  it('play the answer, and let every option be compared afterwards', () => {
    run([sound('a')]);
    expect(playSyllable.mock.calls).toEqual([['hao3']]);
    fireEvent.click(screen.getByRole('button', { name: 'Play the sound again' }));
    fireEvent.click(screen.getByRole('button', { name: 'hāo' }));
    expect(screen.getByRole('status')).toHaveTextContent('You heard hǎo. It will come back at the end.');
    fireEvent.click(screen.getByRole('button', { name: 'Play hāo' }));
    expect(playSyllable.mock.calls.map(([url]) => url)).toEqual(['hao3', 'hao3', 'hao1']);
  });

  it('can all be left out by someone who can’t listen, without counting as mistakes', () => {
    const { onAnswer, onFinish } = run([word, sound('a'), sound('b')]);
    fireEvent.click(screen.getByRole('button', { name: 'hǎo' }));
    fireEvent.click(screen.getByRole('button', { name: 'Continue' }));
    fireEvent.click(screen.getByRole('button', { name: 'Can’t listen now' }));
    expect(onAnswer).toHaveBeenCalledTimes(1);
    expect(onFinish).toHaveBeenCalledWith({ correct: 1, total: 1 });
  });
});
