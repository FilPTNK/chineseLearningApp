import { expect, test, type Page } from '@playwright/test';

/** The first unit: each vowel's reading, and the example words its quiz asks to build. */
const VOWELS: Record<string, string> = { ㅣ: 'i', ㅡ: 'eu', ㅏ: 'a', ㅓ: 'eo', ㅗ: 'o', ㅜ: 'u' };
const WORDS: Record<string, string> = { 'a i': '아이', 'eo i': '어이', 'o i': '오이', 'u a': '우아' };

// Voices differ between machines; without one there are no listening questions.
// Web Audio is replaced by a counter, so tests can check that answers make a sound.
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'speechSynthesis', { value: undefined, configurable: true });
    const w = window as unknown as { __notes: number; AudioContext: unknown };
    w.__notes = 0;
    const param = { setValueAtTime() {}, exponentialRampToValueAtTime() {} };
    const node = { connect: (n: unknown) => n };
    w.AudioContext = class {
      state = 'running';
      currentTime = 0;
      destination = {};
      createOscillator() {
        w.__notes++;
        return { ...node, type: '', frequency: param, start() {}, stop() {} };
      }
      createGain() {
        return { ...node, gain: param };
      }
      resume() {}
    };
  });
});

const notes = (page: Page) => page.evaluate(() => (window as unknown as { __notes: number }).__notes);

/** Answers the current question, right or wrong: reading, finding or building. Writing by hand is swapped for one to tap. */
async function answer(page: Page, right: boolean) {
  const heading = page.locator('h1').first();
  if (/^Write /.test(await heading.innerText())) await page.getByRole('button', { name: 'Can’t write now' }).click();
  const sought = (await page.locator('.quiz').innerText()).match(/Which one is read (\w+)\?/)?.[1];
  const target = page.locator('.spell__target b');
  if (await target.isVisible()) {
    const word = [...WORDS[(await target.textContent())!.trim()]];
    const tiles = page.getByRole('group', { name: 'Syllables' }).getByRole('button');
    const names = await tiles.evaluateAll((buttons) => buttons.map((b) => b.lastChild?.textContent ?? ''));
    const picks = right ? word : names.filter((n) => !word.includes(n)).slice(0, word.length);
    for (const syllable of picks) await tiles.nth(names.indexOf(syllable)).click();
    return;
  }
  const expected = sought ? Object.keys(VOWELS).find((l) => VOWELS[l] === sought) : VOWELS[(await page.locator('.quiz__glyph').textContent())!.trim()];
  const options = page.getByRole('group', { name: 'Answers' }).getByRole('button');
  const names = await options.evaluateAll((buttons) => buttons.map((b) => b.lastChild?.textContent ?? ''));
  await options.nth(names.findIndex((name) => (name === expected) === right)).click();
}

/** Answers every question correctly until the finish screen shows. */
async function answerAll(page: Page) {
  const done = page.getByRole('heading', { name: /(complete|done)$/ });
  const question = page.locator('.quiz h1');
  for (let i = 0; i < 30; i++) {
    // Wait for the next question or the finish screen, whichever comes.
    await expect(question.or(done).first()).toBeVisible();
    if (await done.isVisible()) break;
    await answer(page, true);
    await expect(page.getByRole('status').filter({ hasText: 'Correct' })).toBeVisible();
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(done).toBeVisible();
}

test('picks a language on the first visit and remembers it', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'What would you like to learn?' })).toBeVisible();
  await page.getByRole('link', { name: /Korean/ }).first().click();
  await expect(page).toHaveURL(/\/ko$/);
  await expect(page.getByRole('heading', { name: 'Learn to read and write Korean' })).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-lang', 'ko');

  await page.goto('/');
  await expect(page).toHaveURL(/\/ko$/);

  // The switch in the header goes to Chinese, with its own skin.
  await page.getByRole('navigation', { name: 'Choose a language' }).getByRole('link', { name: /Chinese/ }).click();
  await expect(page).toHaveURL(/\/zh$/);
  await expect(page.locator('html')).toHaveAttribute('data-lang', 'zh');
});

/** Opens the quiz of a lesson part without its study pages. */
const skipToQuiz = (page: Page) => page.getByRole('button', { name: 'Skip to the quiz' }).click();

test('learns the first vowels, then reviews them', async ({ page }) => {
  test.slow();
  await page.goto('/ko');
  await page.getByRole('link', { name: 'Start the first unit' }).click();
  // Straight into the first two letters, each drawn stroke by stroke.
  await expect(page.getByText('Letter 1 of 2')).toBeVisible();
  await expect(page.getByRole('img', { name: 'How to write ㅣ, stroke by stroke.' })).toBeVisible();
  await page.getByRole('button', { name: 'Watch again' }).click();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Write', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Write the new letters' })).toBeVisible();
  await page.getByRole('button', { name: 'How it works' }).click();
  await expect(page.getByRole('heading', { name: 'Unit 1: Basic vowels' })).toBeVisible();
  await expect(page.getByRole('note')).toContainText('no Korean voice');
  await page.getByRole('button', { name: 'Start the quiz' }).click();

  // A wrong answer plays a sound and comes back at the end. Each letter is read, found and written.
  await answer(page, false);
  await expect(page.getByRole('status').filter({ hasText: 'come back at the end' })).toBeVisible();
  expect(await notes(page)).toBe(2);
  await page.getByRole('button', { name: 'Continue' }).click();
  await expect(page.getByText('2 / 7')).toBeVisible();
  await answerAll(page);
  await expect(page.getByRole('heading', { name: 'Part 1 of 3 done' })).toBeVisible();
  await expect(page.getByText('1 of 3 parts done.')).toBeAttached();

  // Back at its lightstick on the map. The letters come back tomorrow, or now when asked.
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/ko\/lessons\?level=hangul#ko:basic-vowels$/);
  await page.goto('/ko');
  await expect(page.getByRole('link', { name: /2\s*Letters and words learned/ })).toBeVisible();
  await page.getByRole('link', { name: /Due for review/ }).click();
  await page.getByRole('button', { name: 'Practice ahead' }).click();
  await answerAll(page);
  await expect(page.getByRole('heading', { name: 'Review complete' })).toBeVisible();

  // Korean progress stays out of the Chinese pages.
  await page.goto('/zh');
  await expect(page.getByRole('heading', { name: 'Learn to write Chinese, stroke by stroke' })).toBeVisible();

  // The chart, now the first tab of the Dictionary, marks what was learned.
  await page.goto('/ko/chart');
  await expect(page).toHaveURL(/\/ko\/dictionary$/);
  await expect(page.locator('.jamo')).toHaveCount(40);
  await expect(page.locator('.jamo.is-learned')).toHaveCount(2);
});

test('plays letters inside a word, and never asks for one by ear', async ({ page }) => {
  // A stand-in for a Korean voice that writes down what it is asked to say.
  await page.addInitScript(() => {
    const w = window as unknown as { __said: string[]; SpeechSynthesisUtterance: unknown };
    w.__said = [];
    w.SpeechSynthesisUtterance = class {
      constructor(public text: string) {}
    };
    const synth = { getVoices: () => [{ lang: 'ko-KR' }], cancel() {}, addEventListener() {}, speak: (u: { text: string }) => w.__said.push(u.text) };
    Object.defineProperty(window, 'speechSynthesis', { value: synth, configurable: true });
  });
  const said = () => page.evaluate(() => (window as unknown as { __said: string[] }).__said);
  await page.goto('/ko/lessons/first-consonants?part=2');
  await expect(page.getByText('Letter 1 of 2')).toBeVisible();
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Hear it in 나라' }).click();
  expect(await said()).toEqual(['나라']);

  await skipToQuiz(page);
  for (let i = 0; i < 30 && (await page.locator('.quiz').isVisible()); i++) {
    const heading = page.locator('.quiz h1');
    await expect(heading).not.toHaveText('Which one did you hear?');
    if (/^Write /.test(await heading.innerText())) await page.getByRole('button', { name: 'Can’t write now' }).click();
    const tiles = page.locator('.choice--tile:not([disabled])');
    if (await tiles.count()) while (await page.locator('.spell__slot:not(.is-filled)').count()) await tiles.first().click();
    else await page.locator('.choice').first().click();
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  expect(await said()).toEqual(['나라']);

  // A block that is no word is heard in one, too. The chart does the same.
  await page.goto('/ko/lessons/syllable-blocks?part=1');
  await expect(page.getByText('Example: 가수')).toBeVisible();
  expect(await said()).toEqual([]);
  await page.goto('/ko/dictionary');
  await page.getByRole('button', { name: 'ㅡ, eu. Play 크다' }).click();
  expect(await said()).toEqual(['크다']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('turns answer sounds off in Settings', async ({ page }) => {
  await page.goto('/settings');
  const toggle = page.getByRole('checkbox', { name: 'Play a sound for right and wrong answers' });
  await expect(toggle).toBeChecked();
  await toggle.uncheck();
  await page.reload();
  await expect(toggle).not.toBeChecked();

  await page.goto('/ko/lessons/basic-vowels');
  await skipToQuiz(page);
  await answer(page, true);
  await expect(page.getByRole('status').filter({ hasText: 'Correct' })).toBeVisible();
  expect(await notes(page)).toBe(0);
});

test('builds ㅑ from ㅏ by adding one stroke', async ({ page }) => {
  await page.goto('/ko/lessons/y-vowels');
  await expect(page.getByRole('img', { name: 'ㅑ is ㅏ with one more stroke.' })).toBeVisible();
  await expect(page.locator('.letter-build__from')).toBeVisible();
  await expect(page.locator('.letter-svg__stroke.is-new')).toHaveCount(1);
  await expect(page.getByText('a → ya')).toBeVisible();
});

test('shows how a letter is built, without motion when asked', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/ko/lessons/aspirated-consonants');
  await expect(page.getByRole('img', { name: 'ㅋ is ㄱ with one more stroke.' })).toBeVisible();
  await expect(page.getByText('ㄱ with one more stroke: g → k')).toBeVisible();
  // Under reduced motion the new stroke is already drawn.
  const offset = await page.locator('.letter-svg__stroke.is-new').evaluate((el) => getComputedStyle(el).strokeDashoffset);
  expect(parseFloat(offset)).toBe(0);
});

test('sends old Chinese links to their new home', async ({ page }) => {
  await page.goto('/lessons?hsk=2');
  await expect(page).toHaveURL(/\/zh\/dictionary\?hsk=2$/);
  await page.goto('/practice');
  await expect(page).toHaveURL(/\/zh\/practice$/);
});

test('works through a beginner lesson, then reviews its pattern', async ({ page }) => {
  test.slow(); // a whole part, a second one up to its grammar, and the way to the review
  await page.goto('/ko/lessons');
  await expect(page.getByRole('heading', { name: 'Hangul course' })).toBeVisible();
  await page.getByRole('tab', { name: /TOPIK 1/ }).click();
  await expect(page.getByRole('heading', { name: 'Korean · TOPIK 1' })).toBeVisible();
  await page.getByRole('tab', { name: /TOPIK 2/ }).click();
  await expect(page.locator('.wall__stop')).toHaveCount(42);
  await page.getByRole('tab', { name: /TOPIK 6/ }).click();
  await expect(page.locator('.wall__stop')).toHaveCount(36);
  await page.getByRole('tab', { name: /TOPIK 1/ }).click();
  await expect(page.locator('.wall__stop')).toHaveCount(54);
  await page.getByRole('link', { name: /I am a student/ }).click();
  await expect(page).toHaveURL(/\/ko\/lessons\/i-am$/);

  // One word at a time, three in a part, then the page to write them.
  await expect(page.getByText('Word 1 of 3')).toBeVisible();
  await expect(page.locator('.player')).toContainText('I, me (polite)');
  for (let i = 0; i < 2; i++) await page.getByRole('button', { name: 'Next word' }).click();
  await expect(page.getByText('Word 3 of 3')).toBeVisible();
  await page.getByRole('button', { name: 'Write', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Write the new words' })).toBeVisible();

  // The grammar and the dialogue wait for the later parts.
  await page.goto('/ko/lessons/i-am?part=3');
  while (!(await page.getByRole('heading', { name: 'N이에요/예요' }).isVisible())) await page.locator('.quiz-nav .btn-primary').click();
  await expect(page.getByRole('row', { name: /After a vowel/ })).toContainText('의사예요');

  // Answer everything with the first option (or every tile in turn); missed questions come back once.
  await page.goto('/ko/lessons/i-am');
  await skipToQuiz(page);
  const done = page.getByRole('heading', { name: 'Part 1 of 4 done' });
  for (let i = 0; i < 45 && !(await done.isVisible()); i++) {
    if (/^Write /.test(await page.locator('h1').first().innerText())) await page.getByRole('button', { name: 'Can’t write now' }).click();
    const words = page.getByRole('group', { name: 'Words' });
    const meanings = page.getByRole('group', { name: 'Meanings' }).getByRole('button');
    if (await meanings.count()) {
      const count = await meanings.count();
      for (let w = 0; w < count; w++)
        for (let m = 0; m < count && (await words.getByRole('button').nth(w).getAttribute('aria-disabled')) !== 'true'; m++) {
          if ((await meanings.nth(m).getAttribute('aria-disabled')) === 'true') continue;
          await page.keyboard.press(String(w + 1));
          await page.keyboard.press(String(count + m + 1));
        }
    } else if (await page.locator('.spell__slots').isVisible()) {
      const slots = await page.locator('.spell__slot').count();
      for (let t = 1; t <= slots; t++) await page.keyboard.press(String(t));
    } else if (await words.isVisible()) {
      const count = await words.getByRole('button').count();
      for (let t = 0; t < count; t++) await words.getByRole('button').nth(t).click();
    } else {
      await page.getByRole('group', { name: 'Answers' }).getByRole('button').first().click();
    }
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  await expect(done).toBeVisible();

  // Its lightstick has one light on, and the new words are due right away.
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/ko\/lessons\?level=1#ko:lesson:i-am$/);
  await expect(page.getByRole('link', { name: /I am a student/ })).toContainText('1 of 4 parts done');
  await page.getByRole('link', { name: /^Review \d+ cards?$/ }).click();
  await expect(page).toHaveURL(/\/ko\/review$/);
  await expect(page.locator('h1')).toHaveText(/What does this mean\?|Which word means this\?|How is this read\?|Build the word/);
});

test('writes a letter by hand', async ({ page }) => {
  await page.goto('/ko/lessons/basic-vowels');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('button', { name: 'Write', exact: true }).click();
  const steps = page.locator('.writing-steps li');
  await expect(steps).toHaveText(['Trace', 'On your own']);
  for (let i = 0; i < 2; i++) {
    await expect(steps.nth(i)).toHaveAttribute('aria-current', 'step');
    const canvas = page.locator('.char-canvas svg').first();
    await canvas.scrollIntoViewIfNeeded();
    const box = (await canvas.boundingBox())!;
    const x = box.x + box.width / 2;
    await page.mouse.move(x, box.y + box.height * 0.17);
    await page.mouse.down();
    await page.mouse.move(x, box.y + box.height * 0.83, { steps: 12 });
    await page.mouse.up();
    if (i === 0) await expect(steps.nth(1)).toHaveAttribute('aria-current', 'step');
  }
  await expect(page.getByText('Written').first()).toBeVisible();
});

test('plans Korean by day, from the letters on', async ({ page }) => {
  test.slow();
  await page.goto('/ko');
  await page.getByRole('link', { name: 'Make my plan' }).click();
  await page.getByRole('button', { name: 'Create my plan' }).click();
  await expect(page).toHaveURL(/\/ko\/plan$/);
  await page.locator('.plan-day.is-today').getByRole('link', { name: /Basic vowels/ }).click();
  await expect(page).toHaveURL(/\/ko\/lessons\/basic-vowels\?.*plan=1/);
  await skipToQuiz(page);
  await answerAll(page);
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page).toHaveURL(/\/ko\/plan$/);
  await expect(page.locator('.plan-day.is-today .is-done')).toContainText('Basic vowels');
  // The Chinese plan is its own.
  await page.goto('/zh');
  await expect(page.getByRole('link', { name: 'Make my plan' })).toBeVisible();
});

test('learns TOPIK words, then builds a flashcard deck from them', async ({ page, isMobile }) => {
  await page.goto('/ko/vocabulary');
  await expect(page).toHaveURL(/\/ko\/dictionary$/);
  const learning = page.getByRole('navigation', { name: 'Learning', exact: true });
  await expect(learning.getByRole('link')).toHaveText(['Home', ...(isMobile ? [] : ['Plan']), 'Lessons', 'Dictionary', 'Flashcards', 'Rewards']);
  const search = page.getByRole('searchbox', { name: 'Search words and letters' });
  await search.fill('namu');
  await expect(page.locator('.word-row').first()).toContainText('tree');
  await search.fill('');
  await page.getByRole('tab', { name: /TOPIK 1/ }).click();
  await page.getByRole('link', { name: /Lesson 1\b/ }).first().click();
  await expect(page).toHaveURL(/\/ko\/dictionary\/topik1-1$/);
  await expect(page.getByText('Word 1 of 10')).toBeVisible();
  await page.getByRole('link', { name: 'Word list and quiz' }).click();
  await expect(page.locator('.vocab__row')).toHaveCount(10);

  await page.goto('/ko/flashcards/decks/new');
  await page.getByLabel('Deck name').fill('My words');
  await page.getByRole('combobox', { name: 'TOPIK level' }).selectOption('1');
  await page.getByRole('combobox', { name: 'Lesson' }).selectOption('ko:topik1-1');
  await page.getByRole('button', { name: 'Select all 10' }).click();
  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page).toHaveURL(/\/ko\/flashcards\?deck=/);
  await expect(page.getByRole('radio', { name: /My words/ })).toBeChecked();
  await page.getByRole('button', { name: 'Start · 10 cards' }).click();
  await expect(page.locator('.flashcard')).toBeVisible();

  // Korean decks stay out of the Chinese page.
  await page.goto('/zh/flashcards');
  await expect(page.getByText('No decks yet.')).toBeVisible();
});

test('keeps the Korean pages within a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ['/ko', '/ko/lessons', '/ko/lessons/first-consonants', '/ko/lessons/vowels', '/ko/lessons/i-am', '/ko/plan/settings', '/ko/practice', '/ko/dictionary', '/ko/dictionary?level=1', '/ko/dictionary?q=na', '/ko/dictionary/topik1-1', '/ko/dictionary/topik1-1?mode=quiz', '/ko/flashcards', '/ko/flashcards/decks/new']) {
    await page.goto(path);
    await expect(page.locator(/lessons\/|practice/.test(path) ? 'main' : 'h1')).not.toBeEmpty();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
});
