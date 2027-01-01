import { readdirSync, readFileSync } from 'node:fs';
import { render } from '@testing-library/react';
import { loadMessages, plural, t } from '../lib/i18n';
import { setTeachIn } from '../lib/teachIn';
import vi_ from '../data/vi.json';

const vietnamese: Record<string, string> = vi_;
const files = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? (e.name === '__tests__' ? [] : files(`${dir}/${e.name}`)) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : []));

const keys = new Set(
  files('src').flatMap((file) => {
    const source = readFileSync(file, 'utf8');
    const texts = [...source.matchAll(/\bt\(\s*'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\(.)/g, '$1'));
    return [...texts, ...[...source.matchAll(/\bplural\([^;]*?, '([a-z ]+)'\)/g)].map((m) => m[1])];
  }),
);
const of = (key: string) => vietnamese[key] ?? vietnamese[key.replace(/s$/, '')];
const holes = (text: string) => (text.match(/\{\d\}/g) ?? []).sort().join();

it('has Vietnamese for every text of the interface, with the same values in it', () => {
  expect(keys.size).toBeGreaterThan(900);
  expect([...keys].filter((key) => !of(key))).toEqual([]);
  expect([...keys].filter((key) => holes(key) !== holes(of(key)))).toEqual([]);
});

it('shows English as written, and Vietnamese once it is loaded', async () => {
  expect(t('Learning|stage')).toBe('Learning');
  expect(plural(2, 'word')).toBe('2 words');
  expect(t('{0} more to reach today’s goal', 3)).toBe('3 more to reach today’s goal');
  const { container } = render(<p>{t('You heard {0}.', <b>mā</b>)}</p>);
  expect(container.innerHTML).toBe('<p>You heard <b>mā</b>.</p>');

  setTeachIn('vi');
  await loadMessages();
  expect(document.documentElement.lang).toBe('vi');
  expect(t('Home')).toBe('Trang chủ');
  expect(plural(1200, 'word')).toBe('1.200 từ');
  expect(t('A text nobody has translated')).toBe('A text nobody has translated');
});
