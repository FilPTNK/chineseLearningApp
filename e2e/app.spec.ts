import { expect, test, type Locator, type Page } from '@playwright/test';

/** The active drawing canvas, once its stroke data has loaded. */
async function drawingCanvas(page: Page) {
  const canvas = page.locator('.char-canvas.is-interactive');
  await expect(canvas.locator('.char-canvas__target svg path').first()).toBeAttached();
  return canvas;
}

/** Drags across the canvas like a mouse stroke; fractions are of the canvas size. */
async function stroke(page: Page, from: [number, number], to: [number, number]) {
  const box = (await (await drawingCanvas(page)).boundingBox())!;
  const at = ([fx, fy]: [number, number]) => [box.x + box.width * fx, box.y + box.height * fy] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 20 });
  await page.mouse.up();
}

/** 一 is a single left-to-right horizontal stroke through the middle. */
const writeYi = (page: Page) => stroke(page, [0.12, 0.5], [0.88, 0.49]);

async function openYiFromMemory(page: Page) {
  await page.goto('/zh/dictionary/hsk1-2');
  await page.getByRole('button', { name: '一', exact: true }).click();
  await page.getByRole('button', { name: /From memory/ }).click();
  await expect(page.getByText('one; single')).toBeVisible();
}

test('learns a word in a lesson, then reviews it', async ({ page }) => {
  test.slow(); // writes the same character twice
  await openYiFromMemory(page);
  await writeYi(page);
  await expect(page.getByRole('status')).toContainText('Perfect!');

  // The learned word is now due for review; Home links to it.
  await page.locator('.brand').click();
  await page.getByRole('link', { name: /1\s*Due for review/ }).click();
  await expect(page).toHaveURL(/\/zh\/practice$/);
  await expect(page.getByRole('navigation', { name: 'Learning', exact: true }).getByRole('link', { name: /Dictionary/ })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByText('one; single')).toBeVisible();
  await writeYi(page);
  await expect(page.getByRole('status')).toContainText('Perfect!');

  // Progress survives a reload: one word learned, two activities today (learn + review).
  await page.goto('/');
  await expect(page).toHaveURL(/\/zh$/);
  await expect(page.locator('.donut__center')).toHaveText(/^1\s*words learned$/);
  await expect(page.getByRole('progressbar', { name: 'Daily goal' })).toHaveAttribute('aria-valuenow', '2');
  await expect(page.getByText('1-day streak')).toBeVisible();
});

test('counts a wrong stroke as a mistake', async ({ page }) => {
  await openYiFromMemory(page);
  await stroke(page, [0.5, 0.12], [0.5, 0.88]); // vertical: wrong
  await writeYi(page);
  await expect(page.getByRole('status')).toContainText('Correct!');
  await expect(page.getByRole('status')).toContainText('1 mistake');
});

test('writes with Apple Pencil while a palm rests on the screen', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'needs a touch screen');
  const cdp = await page.context().newCDPSession(page);
  const pen = (type: 'mousePressed' | 'mouseMoved' | 'mouseReleased', x: number, y: number) =>
    cdp.send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1, pointerType: 'pen' });
  const palm = (type: 'touchStart' | 'touchEnd', x = 0, y = 0) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 9 }] });

  /** A Pencil stroke across 一; `during` runs between samples (e.g. to put a palm down). */
  const penStroke = async (during?: (i: number, box: { x: number; y: number; width: number; height: number }) => unknown) => {
    const box = (await (await drawingCanvas(page)).boundingBox())!;
    const y = box.y + box.height * 0.5;
    const x0 = box.x + box.width * 0.12;
    const x1 = box.x + box.width * 0.88;
    await pen('mousePressed', x0, y);
    for (let i = 1; i <= 20; i++) {
      await during?.(i, box);
      await pen('mouseMoved', x0 + ((x1 - x0) * i) / 20, y);
    }
    await pen('mouseReleased', x1, y);
  };

  await openYiFromMemory(page);

  // The palm lands below the box mid-stroke and lifts again before the Pencil does.
  await penStroke(async (i, box) => {
    if (i === 2) await palm('touchStart', box.x + box.width * 0.5, box.y + box.height + 40);
    if (i === 12) await palm('touchEnd');
  });
  await expect(page.getByRole('status')).toContainText('Perfect!');

  // Having used a Pencil, the box now ignores touches: a palm resting on it first changes nothing.
  await page.getByRole('button', { name: 'Try again' }).click();
  const box = (await (await drawingCanvas(page)).boundingBox())!;
  await palm('touchStart', box.x + box.width * 0.8, box.y + box.height * 0.85);
  await penStroke();
  await palm('touchEnd');
  await expect(page.getByRole('status')).toContainText('Perfect!');

  await page.goto('/settings/learning');
  await expect(page.getByRole('checkbox', { name: 'Write with Apple Pencil only' })).toBeChecked();
});

test('keeps what is chosen in Settings', async ({ page, isMobile }) => {
  await page.goto('/settings');
  // A phone shows the list of sections first.
  if (isMobile) await expect(page.getByRole('radio', { name: 'Dark' })).toBeHidden();
  await page.getByRole('link', { name: /^General/ }).click();
  await page.getByRole('radio', { name: 'Dark' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  if (isMobile) await page.locator('.set-back').click();
  await page.getByRole('link', { name: /^Learning/ }).click();
  await page.getByRole('radio', { name: 'Strict' }).check();
  await page.getByRole('radio', { name: 'After 2 misses' }).press('ArrowRight');
  // The whole line is the switch, not only the small control (its label lies over the text, hence force).
  await page.getByText('Guide lines in the writing box.').click({ force: true });
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('radio', { name: 'Strict' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'After 3 misses' })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: 'Practice grid' })).not.toBeChecked();

  await page.goto('/settings/account');
  await page.getByRole('button', { name: 'Reset progress…' }).click();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.getByRole('button', { name: 'Reset progress…' })).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
});

test('walks through a word stroke by stroke', async ({ page }) => {
  await page.goto('/zh/dictionary/hsk1-2');
  await page.getByRole('button', { name: '我们', exact: true }).click();
  await page.getByRole('button', { name: /^2\s*Stroke by stroke$/ }).click();
  await expect(page.getByText('Character 1 of 2 · Stroke 1 of 7')).toBeVisible();
  await page.getByRole('button', { name: 'Next stroke →' }).click();
  await expect(page.getByText('Character 1 of 2 · Stroke 2 of 7')).toBeVisible();
  await page.getByRole('tab', { name: '们' }).click();
  await expect(page.getByText('Character 2 of 2 · Stroke 1 of 5')).toBeVisible();
});

/** The player is replaced while a clip loads, so press play again until the current one is running. */
const expectPlays = (player: Locator) =>
  expect
    .poll(() => player.evaluate(async (audio: HTMLAudioElement) => {
      if (audio.paused) await audio.play().catch(() => {});
      return audio.currentTime;
    }))
    .toBeGreaterThan(0);

test('listens to a contextual example during a lesson', async ({ page }) => {
  await page.goto('/zh/vocabulary/hsk1-1');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.getByRole('button', { name: '的', exact: true }).click();
  await page.getByText('Words in context', { exact: true }).click();
  const examples = page.locator('.context-notes');
  await expect(examples.getByText('Đây là sách của tôi, kia là sách của bạn.')).toBeVisible();
  await examples.getByLabel('Example').selectOption({ label: 'Dialogue · At the tea counter' });
  await expect(examples.getByText(/Bạn có trà không/)).toBeVisible();
  const player = examples.locator('audio');
  await expectPlays(player);
  await page.context().setOffline(true);
  await examples.locator('summary').click();
  await expect(player).toHaveCount(0);
  await examples.locator('summary').click();
  await expectPlays(player);
  await page.context().setOffline(false);
  await page.getByRole('button', { name: /From memory/ }).click();
  await expect(examples).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Character radicals' })).toHaveCount(0);
});

test('browses higher HSK levels in the Dictionary', async ({ page }) => {
  await page.goto('/zh/dictionary');
  await page.getByRole('tab', { name: /HSK 6/ }).click();
  await expect(page).toHaveURL(/hsk=6/);
  await page.getByRole('link', { name: /Lesson 1\b/ }).first().click();
  // HSK 6 words load as their own chunk, which can be slow while other tests run in parallel.
  await expect(page.getByRole('heading', { name: 'HSK 6 · Lesson 1' })).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.prompt-card__pinyin')).not.toBeEmpty();
});

test('works offline after the first visit', async ({ page, context }) => {
  await page.goto('/zh');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload(); // now controlled by the service worker, which caches the app
  await expect(page.getByRole('heading', { name: /Learn to write Chinese/ })).toBeVisible();

  await context.setOffline(true);
  await page.goto('/zh/dictionary');
  await expect(page.getByRole('heading', { name: /^Dictionary/ })).toBeVisible();
});

test('explains that sync is off when no backend is configured', async ({ page }) => {
  await page.goto('/account');
  await expect(page.getByText(/Accounts aren’t set up/)).toBeVisible();
  await page.getByRole('link', { name: 'About & credits' }).click();
  await expect(page.getByRole('link', { name: 'Arphic Public License' })).toHaveAttribute('href', '/char-data/ARPHICPL.TXT');
});

test('opens the privacy policy and terms from the footer', async ({ page }) => {
  await page.goto('/about');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy' }).click();
  await expect(page.getByRole('heading', { name: 'Privacy policy' })).toBeVisible();
  await page.getByRole('contentinfo').getByRole('link', { name: 'Terms' }).click();
  await expect(page.getByRole('heading', { name: 'Terms of use' })).toBeVisible();
});

test('shows the Chinese links and opens settings from the gear', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 375, height: 800 });
  await page.goto('/zh/lessons');

  const header = page.getByRole('banner');
  const learning = header.getByRole('navigation', { name: 'Learning', exact: true });
  // Phones have room for five; the plan is reached from Home there.
  await expect(learning.getByRole('link')).toHaveText([isMobile ? 'Home' : 'Plan', 'Lessons', 'Dictionary', 'Flashcards', 'Rewards']);
  await expect(learning.getByRole('link', { name: 'Lessons' })).toHaveAttribute('aria-current', 'page');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  const settings = header.getByRole('link', { name: 'Settings' });
  await expect(settings.locator('svg')).toBeVisible();
  await settings.click();
  await expect(page).toHaveURL(/\/settings$/);
  await expect(settings).toHaveAttribute('aria-current', 'page');
  // Pages shared by both languages keep the navigation of the one used last.
  await learning.getByRole('link', { name: 'Lessons' }).click();
  await expect(page).toHaveURL(/\/zh\/lessons$/);
});

test('keeps the HSK word lessons in the Dictionary', async ({ page }) => {
  await page.goto('/zh/lessons');
  await expect(page.locator('.lesson-card')).toHaveCount(0);
  await page.getByRole('navigation', { name: 'Learning' }).getByRole('link', { name: 'Dictionary' }).click();
  await expect(page.getByRole('heading', { name: /^Dictionary/ })).toBeVisible();
  await page.getByRole('link', { name: /Lesson 1\b/ }).first().click();
  await expect(page).toHaveURL(/\/zh\/dictionary\/hsk1-1$/);
  await expect(page.getByRole('navigation', { name: 'Learning', exact: true }).getByRole('link', { name: /Dictionary/ })).toHaveAttribute('aria-current', 'page');
  // Old lesson links open the same lesson in its new place.
  await page.goto('/zh/lessons/hsk1-3');
  await expect(page).toHaveURL(/\/zh\/dictionary\/hsk1-3$/);
  // The old Skills page is gone; its links go home.
  await page.goto('/zh/skills');
  await expect(page).toHaveURL(/\/zh$/);
});

test('shows the lessons as a road, level by level', async ({ page }) => {
  await page.goto('/zh/lessons');
  // A new learner starts at HSK 1, with one lesson up next and none locked.
  await expect(page.getByRole('tab', { name: /^HSK 1/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.road__stop, .wall__stop')).toHaveCount(40);
  await expect(page.locator('.is-next')).toHaveCount(1);
  await expect(page.getByRole('tab', { name: /HSK 6–9/ })).toBeDisabled();

  await page.getByRole('tab', { name: /^HSK 2/ }).click();
  await expect(page).toHaveURL(/level=2$/);
  await expect(page.locator('.road__stop, .wall__stop')).toHaveCount(30);
  await expect(page.getByText('Unit 13')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.getByRole('link', { name: /Taller than me/ }).click();
  await expect(page.getByText('Unit 9 · Lesson 3')).toBeVisible();
  await page.getByRole('button', { name: 'Start the lesson' }).click();
  await expect(page.getByText('Word 1 of 8')).toBeVisible();

  // Higher levels load one unit at a time.
  await page.goto('/zh/lessons?level=3');
  await expect(page.locator('.wall__stop')).toHaveCount(48);
  await page.getByRole('link', { name: /Put it here/ }).click();
  await expect(page.getByText('Unit 15 · Lesson 2')).toBeVisible();
  await page.getByRole('button', { name: 'Start the lesson' }).click();
  await expect(page.getByText('Word 1 of 11')).toBeVisible();

  await page.goto('/zh/lessons?level=4');
  await expect(page.locator('.wall__stop')).toHaveCount(73);
  await expect(page.getByRole('tab', { name: /^HSK 4/ })).toBeInViewport({ ratio: 1 });
  await page.getByRole('link', { name: /Finding a flat/ }).click();
  await expect(page.getByText('Unit 23 · Lesson 5')).toBeVisible();

  await page.goto('/zh/lessons?level=5');
  await expect(page.locator('.wall__stop')).toHaveCount(108);
  await expect(page.getByRole('tab', { name: /^HSK 5/ })).toBeInViewport({ ratio: 1 });
  await page.getByRole('link', { name: /A broken heart/ }).click();
  await expect(page.getByText('Unit 29 · Lesson 2')).toBeVisible();
});

/** Without a voice there are no listening questions, whichever machine runs this. */
const muteVoices = (page: Page) => page.addInitScript(() => Object.defineProperty(window, 'speechSynthesis', { value: undefined }));

/** Picks an option for "Which word means this?" and "Fill in the blank" from the meaning or the sentence shown. */
type Choose = (shown: string, options: string[]) => string | undefined;

/** Types letters into the pinyin keyboard and takes its first candidate. */
async function typePinyin(page: Page, letters: string) {
  await page.getByLabel('Your answer').focus();
  await page.keyboard.type(letters);
  await expect(page.getByRole('group', { name: 'Characters for your pinyin' }).getByRole('button').first()).toBeVisible();
  await page.keyboard.press('Space');
}

/** Answers the question on screen with the keyboard only, with the first option unless `choose` knows better. */
async function answerByKeys(page: Page, choose?: Choose) {
  // Questions answered by hand have their own test; here they become ones to tap.
  const cannotWrite = page.getByRole('button', { name: 'Can’t write now' });
  if (/^Write (?!this in Chinese)/.test(await page.getByRole('heading', { level: 1 }).innerText())) await cannotWrite.click();
  const heading = await page.getByRole('heading', { level: 1 }).innerText();
  if (/^Write this in Chinese|^Answer in your own/.test(heading)) {
    await typePinyin(page, 'ma');
    await page.keyboard.press('Enter');
  } else if (heading.startsWith('Match')) {
    const words = page.getByRole('group', { name: 'Words' }).getByRole('button');
    const meanings = page.getByRole('group', { name: 'Meanings' }).getByRole('button');
    const count = await words.count();
    for (let w = 0; w < count; w++)
      for (let m = 0; m < count && (await words.nth(w).getAttribute('aria-disabled')) !== 'true'; m++) {
        if ((await meanings.nth(m).getAttribute('aria-disabled')) === 'true') continue;
        await page.keyboard.press(String(w + 1));
        await page.keyboard.press(String(count + m + 1));
      }
    await expect(page.getByRole('status')).toContainText('All matched');
  } else if (await page.locator('.spell__slots').isVisible()) {
    const slots = await page.locator('.spell__slot').count();
    for (let i = 1; i <= slots; i++) await page.keyboard.press(String(i));
  } else {
    const options = (await page.getByRole('group', { name: 'Answers' }).getByRole('button').allInnerTexts()).map((t) => t.replace(/^\d\s*/, '').trim());
    const byText = heading === 'Which word means this?' || heading === 'Fill in the blank';
    const picked = choose && byText ? choose(await page.locator('.quiz__sentence').first().innerText(), options) : undefined;
    await page.keyboard.press(String(Math.max(0, options.indexOf(picked ?? '')) + 1));
  }
  await expect(page.getByRole('button', { name: 'Continue' })).toBeFocused();
  await page.keyboard.press('Enter');
  return heading;
}

/** Answers until the quiz is over; missed questions come back once. Returns the kinds of question met. */
async function finishQuiz(page: Page, choose?: Choose) {
  const met = new Set<string>();
  await expect(page.locator('.quiz')).toBeVisible();
  for (let i = 0; i < 60 && (await page.locator('.quiz').isVisible()); i++) met.add(await answerByKeys(page, choose));
  await expect(page.locator('.quiz')).toHaveCount(0);
  return met;
}

/** Moves through the words, radicals and grammar page of a part. Returns how many screens there were. */
async function study(page: Page) {
  let screens = 1;
  await expect(page.locator('.study')).toBeVisible();
  while (!(await page.getByRole('button', { name: 'Start the quiz' }).isVisible())) {
    await page.getByRole('button', { name: /^(Next (word|radical)|Write|Grammar)$/ }).click();
    screens++;
  }
  return screens;
}

/** Saved progress: some parts of a lesson done, with its first words in the review deck. */
const withParts = (page: Page, slug: string, words: string[], parts: number[], total: number) =>
  page.addInitScript(
    ({ slug, words, parts, total }) => {
      if (localStorage.getItem('hanzi-trainer:v1:guest')) return;
      const card = { box: 2, nextDue: Date.now() + 86_400_000, lastReviewed: Date.now(), reviews: 1, lapses: 0 };
      const ids = words.map((w) => `zh:${w}`);
      const lessons = { [`zh:lesson:${slug}`]: { completedWordIds: [...ids, ...parts.map((n) => `part:${n}/${total}`)] } };
      localStorage.setItem('hanzi-trainer:v1:guest', JSON.stringify({ version: 1, syncedUserId: null, srs: Object.fromEntries(ids.map((id) => [id, card])), lessons }));
    },
    { slug, words, parts, total },
  );

test('works through an HSK 1 lesson in parts, then reviews it apart from writing', async ({ page }) => {
  test.slow(); // three quizzes
  await muteVoices(page);
  await page.goto('/zh/lessons');
  await expect(page.getByRole('heading', { name: 'HSK 1', exact: true })).toBeVisible();
  await page.getByRole('link', { name: /Saying hello/ }).click();
  await expect(page).toHaveURL(/\/zh\/lessons\/tones$/);

  // Every part teaches a new word and lights a lamp. The grammar comes in the second one.
  const lit = page.locator('.finish .tower > svg .lamp.is-lit');
  await expect(page.getByText('New radical', { exact: true })).toBeVisible();
  while (!(await page.getByText('Word 1 of 1').isVisible())) await page.getByRole('button', { name: /^Next (word|radical)$/ }).click();
  await page.getByRole('button', { name: 'Write', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Write the new word' })).toBeVisible();
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await finishQuiz(page);
  await expect(page.getByRole('heading', { name: 'Part 1 of 3 done' })).toBeVisible();
  await expect(lit).toHaveCount(1);
  await expect(page.locator('.finish .tower.is-gold')).toHaveCount(0);
  // The round pays XP once, and its rewards wait on their own page.
  await expect(page.locator('.finish__stats')).toContainText(/XP earned\+\d+|\+\d+XP earned/);
  await expect(page.getByRole('link', { name: /rewards? to collect/ })).toBeVisible();

  // Back on the map, the tower has one lamp lit, and opens part 2.
  const tower = page.locator('.wall__stop.is-next');
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(tower.locator('.lamp.is-lit')).toHaveCount(1);
  await expect(tower.locator('.tower')).toBeInViewport({ ratio: 1 });
  await tower.getByRole('link').click();
  await expect(page.getByText('Saying hello · Part 2 of 3')).toBeVisible();
  await study(page);
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await finishQuiz(page);
  await expect(lit).toHaveCount(2);

  // Part 3 ends with the dialogue. With every lamp lit, the tower turns gold and the next lesson is up.
  await page.getByRole('link', { name: 'Continue' }).click();
  await tower.getByRole('link').click();
  await study(page);
  await page.getByRole('button', { name: 'Start the quiz' }).click();
  await finishQuiz(page);
  await expect(page.getByRole('heading', { name: 'Dialogue' })).toBeVisible();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toBeVisible();
  await expect(page.locator('.finish__stats')).toContainText('Day streak');
  await expect(lit).toHaveCount(3);
  await expect(page.locator('.finish .tower.is-gold')).toHaveCount(1);
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(tower).toContainText('Saying thank you');
  await expect(page.locator('.wall__stop .tower.is-gold')).toHaveCount(1);

  // The words and the pattern belong to Lessons; the writing deck stays empty.
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('hanzi-trainer:v1:guest')!));
  expect(Object.keys(saved.srs).sort()).toEqual(['zh:lesson:tones', 'zh:你好', 'zh:再见', 'zh:好'].sort());
  await page.goto('/zh');
  await expect(page.getByRole('link', { name: /0\s*Due for review/ })).toBeVisible();
  await page.goto('/zh/review');
  await expect(page.getByRole('group', { name: /Answers|Words/ }).or(page.getByRole('button', { name: 'Practice ahead' }))).toBeVisible();
  await page.goto('/zh/practice');
  await expect(page.getByRole('heading', { name: 'Nothing to review right now' })).toBeVisible();
});

test('asks a question early, and brings a missed word back in the next part', async ({ page }) => {
  test.slow(); // two quizzes
  await muteVoices(page);
  await page.goto('/zh/lessons/name');
  // Four screens of teaching at most before the first question; it used to be fifteen.
  expect(await study(page)).toBeLessThanOrEqual(4);
  await page.getByRole('button', { name: 'Start the quiz' }).click();

  // Never choose 我. A new word is graded by its last question, the one that puts it in a sentence.
  const unit = await (await page.request.get('/course/u2.json')).json();
  const meaning: Record<string, string> = Object.fromEntries(unit.unit.lessons[0].words.map((w: { text: string; en: string }) => [w.en, w.text]));
  const met = await finishQuiz(page, (shown, options) => (meaning[shown] && meaning[shown] !== '我' ? meaning[shown] : options.find((o) => o !== '我')));
  // The last question about a new word puts it in a sentence.
  expect(met).toContain('Fill in the blank');
  expect(met).toContain('Match the words with their meanings');
  await expect(page.locator('.finish__words')).toContainText('我');

  await page.getByRole('link', { name: 'Continue' }).click();
  await page.locator('.wall__stop.is-next').getByRole('link').click();
  await page.getByRole('button', { name: 'Skip to the quiz' }).click();
  let asked = false;
  await expect(page.locator('.quiz')).toBeVisible();
  for (let i = 0; i < 60 && !asked && (await page.locator('.quiz').isVisible()); i++) {
    asked = (await page.locator('.quiz__glyph').allInnerTexts()).includes('我');
    if (!asked) await answerByKeys(page);
  }
  expect(asked).toBe(true);
});

/** Writes a character in the open box, stroke by stroke from its data, like a careful hand. */
async function writeCharacter(page: Page, char: string, from = 0) {
  const { medians } = (await (await page.request.get(`/char-data/${encodeURIComponent(char)}.json`)).json()) as { medians: [number, number][][] };
  const box = (await (await drawingCanvas(page)).boundingBox())!;
  const pad = Math.round(box.width * 0.05);
  const scale = (box.width - 2 * pad) / 1024;
  const at = ([x, y]: [number, number]) => [box.x + pad + x * scale, box.y + pad + (900 - y) * scale] as const;
  for (const median of medians.slice(from)) {
    await page.mouse.move(...at(median[0]));
    await page.mouse.down();
    for (const point of median.slice(1)) await page.mouse.move(...at(point), { steps: 4 });
    await page.mouse.up();
  }
}

test('writes the new word by hand, on the page and in the quiz', async ({ page }) => {
  test.slow();
  await muteVoices(page);
  await page.goto('/zh/lessons/tones');
  while (!(await page.getByRole('heading', { name: 'Write the new word' }).isVisible())) await page.getByRole('button', { name: /^(Next (word|radical)|Write)$/ }).click();
  const steps = page.locator('.writing-steps li');
  await expect(steps).toHaveText(['Trace', 'First stroke', 'On your own']);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  // Traced, then finished from the first stroke, then written alone.
  for (const [i, drawn] of [0, 1, 0].entries()) {
    await expect(steps.nth(i)).toHaveAttribute('aria-current', 'step');
    await writeCharacter(page, '好', drawn);
  }
  // The word closes to one line, and can be opened to write it once more.
  await expect(page.locator('.sheet__done')).toBeVisible();
  await expect(steps).toHaveCount(0);
  await page.getByRole('button', { name: 'Write 好 again' }).click();
  await expect(steps.nth(0)).toHaveAttribute('aria-current', 'step');

  await page.getByRole('button', { name: 'Start the quiz' }).click();
  const heading = page.getByRole('heading', { level: 1 });
  for (let i = 0; i < 20 && (await heading.innerText()) !== 'Write this word'; i++) await answerByKeys(page);
  await expect(page.getByText('hǎo · “good')).toBeVisible();
  await writeCharacter(page, '好');
  await expect(page.locator('.feedback')).toContainText('Correct');
  await page.getByRole('button', { name: 'Continue' }).click();
});

test('remembers finished parts and leaves the others open', async ({ page }) => {
  await withParts(page, 'name', ['我', '你', '叫'], [1], 4);
  await page.goto('/zh/lessons');
  // The lesson left halfway is up next, and says how far it is.
  await expect(page.locator('.wall__stop.is-next')).toContainText('What is your name?');
  await expect(page.locator('.wall__stop.is-next')).toContainText('1 of 4 parts done');
  // One lamp is lit; the tower stays plain stone until all of them are.
  await expect(page.locator('.wall__stop.is-next .lamp.is-lit')).toHaveCount(1);
  await expect(page.locator('.wall__stop.is-next .tower.is-gold')).toHaveCount(0);
  await page.locator('.wall__stop.is-next').getByRole('link').click();

  // Straight into the first part not done yet, with no page in between.
  await expect(page.getByText('What is your name? · Part 2 of 4')).toBeVisible();
  await expect(page.locator('.study')).toBeVisible();

  // Leaving goes back to the same tower on the map.
  await page.getByRole('link', { name: 'Leave' }).click();
  await expect(page).toHaveURL(/\/zh\/lessons\?level=1#zh:lesson:name$/);
  await expect(page.locator('.wall__stop.is-next .tower')).toBeInViewport({ ratio: 1 });
  // Nothing is locked.
  await page.getByRole('link', { name: /Saying hello/ }).click();
  await expect(page.getByText('Saying hello · Part 1 of 3')).toBeVisible();
});

test('opens a finished lesson as a review of all its words', async ({ page }) => {
  test.slow();
  await muteVoices(page);
  await withParts(page, 'tones', ['好', '你好', '再见'], [1, 2, 3], 3);
  await page.goto('/zh/lessons');
  await page.getByRole('link', { name: /Saying hello/ }).click();
  await finishQuiz(page);
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { name: 'Review done' })).toBeVisible();
  await page.getByRole('link', { name: 'Continue' }).click();
  await expect(page.locator('.wall__stop.is-done')).toContainText('Saying hello');
});

test('ends the last part with the dialogue, new words of the whole lesson in red', async ({ page }) => {
  test.slow();
  await muteVoices(page);
  await withParts(page, 'to-be', ['是', '吗', '他', '她', '人', '国', '哪', '中国', '学生'], [1, 2, 3], 4);
  await page.goto('/zh/lessons/to-be');
  await page.getByRole('button', { name: 'Skip to the quiz' }).click();
  await expect(page.getByRole('heading', { name: 'Dialogue' })).toHaveCount(0);
  await finishQuiz(page);
  await expect(page.getByRole('heading', { name: 'Dialogue' })).toBeVisible();
  for (const word of ['是', '哪', '中国', '学生', '老师']) await expect(page.locator('mark.new-word', { hasText: word }).first()).toBeVisible();
  // Pinyin and meaning can be hidden.
  const pinyin = page.getByText('Nǐ shì nǎ guó rén?');
  await expect(pinyin).toBeVisible();
  await page.getByRole('button', { name: 'Hide pinyin' }).click();
  await expect(pinyin).toBeHidden();
  await page.getByRole('button', { name: 'Hide meaning' }).click();
  await expect(page.getByText('What country are you from?')).toBeHidden();
  await page.getByRole('button', { name: 'Finish' }).click();
  await expect(page.getByRole('heading', { name: 'Lesson complete' })).toBeVisible();
  await page.goto('/zh/lessons');
  await expect(page.getByRole('link', { name: /I am a student.*Done/ })).toBeVisible();
});

test('keeps a lesson part within a phone screen, with room to tap', async ({ page }) => {
  test.slow();
  await page.setViewportSize({ width: 375, height: 812 });
  await muteVoices(page);
  await withParts(page, 'friends', ['我们'], [1], 5);
  const fits = async (what: string) => {
    expect(await page.evaluate(() => document.documentElement.scrollWidth), what).toBeLessThanOrEqual(375);
    const small = await page.locator('main a.btn, main button').evaluateAll((all) => all.filter((e) => e.getBoundingClientRect().height < 44).map((e) => e.textContent));
    expect(small, what).toEqual([]);
  };
  await page.goto('/zh/lessons/friends');
  await expect(page.locator('.study')).toBeVisible();
  await fits('teaching');
  await page.getByRole('button', { name: 'Skip to the quiz' }).click();
  await expect(page.locator('.quiz')).toBeVisible();
  for (let i = 0; i < 60 && (await page.locator('.quiz').isVisible()); i++) {
    await fits(await page.getByRole('heading', { level: 1 }).innerText());
    await answerByKeys(page);
  }
  await expect(page.getByRole('heading', { name: 'Part 2 of 5 done' })).toBeVisible();
  await fits('done');
});

test('teaches a radical with a picture before the first word that has it', async ({ page }) => {
  await page.goto('/zh/lessons/tones');
  // 好 is 女 and 子, so both come first.
  await expect(page.getByText('Bộ nǚ (女) · phụ nữ')).toBeVisible();
  await page.getByRole('button', { name: 'Next radical' }).click();
  await expect(page.getByText('Bộ zǐ (子) · đứa trẻ')).toBeVisible();
  await page.getByRole('button', { name: 'Next word' }).click();
  await expect(page.getByText('Word 1 of 1')).toBeVisible();
  await page.goto('/zh/lessons/tones?part=2');

  await expect(page.getByText('Bộ rén (人) · người')).toBeVisible();
  // 人 is written on top of the picture, then becomes the left side of 你.
  const next = page.getByRole('button', { name: 'Next scene' });
  await next.click();
  await expect(page.locator('.pic.is-faded')).toBeVisible();
  await expect(page.locator('.player__pen')).toHaveCount(2);
  await next.click();
  await expect(page.getByRole('img', { name: '亻' }).locator('.player__stroke.is-mark')).toHaveCount(2);
  await next.click();
  await expect(page.locator('.radical__examples li')).toHaveCount(3);
  await expect(next).toBeDisabled();
  await page.getByRole('button', { name: 'Next word' }).click();
  await expect(page.getByText('Word 1 of 1')).toBeVisible();
});

test('types a sentence in pinyin at the end of a review', async ({ page }) => {
  await muteVoices(page);
  await withParts(page, 'name', ['你', '叫', '什么', '名字'], [1], 4);
  await page.goto('/zh/review');
  await page.getByRole('button', { name: 'Practice ahead' }).click();
  const heading = page.getByRole('heading', { level: 1 });
  for (let i = 0; i < 4; i++) {
    await expect(heading).toBeVisible();
    await answerByKeys(page);
  }
  await expect(heading).toHaveText('Write this in Chinese');
  await expect(page.getByText('“What is your name?”')).toBeVisible();
  await page.getByRole('button', { name: 'Check' }).click();
  await expect(page.getByRole('alert')).toHaveText('Type your answer first.');
  await typePinyin(page, 'nijiaoshenmemingzi');
  await expect(page.getByLabel('Your answer')).toHaveValue('你叫什么名字');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('status')).toContainText('Correct');
});

test('asks about the radicals a part has just taught', async ({ page }) => {
  await page.goto('/zh/lessons/finals?part=1');
  await expect(page.getByText('Bộ dà (大) · to lớn')).toBeVisible();
  await page.getByRole('button', { name: 'Skip to the quiz' }).click();
  const heading = page.locator('.quiz h1');
  const seen = new Set<string>();
  // The new word comes up by hand too, so change to questions to tap when it does.
  for (let i = 0; i < 25 && seen.size < 2; i++) {
    await expect(heading).toBeVisible();
    const asked = await heading.innerText();
    if (/radical/.test(asked)) seen.add(asked);
    if (asked === 'Which radical is this?') await expect(page.locator('.quiz__picture .pic')).toBeVisible();
    if (/^Write this in Chinese|^Answer in your own/.test(asked)) break;
    if (/^Write/.test(asked)) await page.getByRole('button', { name: 'Can’t write now' }).click();
    if (/^Match/.test(asked)) break;
    const tiles = page.locator('.choice--tile:not([disabled])');
    if (await tiles.count()) while (await page.locator('.spell__slot:not(.is-filled)').count()) await tiles.first().click();
    else await page.locator('.choice').first().click();
    await page.getByRole('button', { name: 'Continue' }).click();
  }
  expect(seen).toContain('What does this radical mean?');
});

test('shows a radical growing from picture to old to modern character', async ({ page }) => {
  await page.goto('/zh/lessons/measure-words?part=2');
  await expect(page.getByText('Word 1 of 3')).toBeVisible();
  while (!(await page.getByText('New radical', { exact: true }).isVisible())) await page.getByRole('button', { name: /^Next (word|radical)$/ }).click();
  await expect(page.getByText('Bộ quǎn (犬)')).toBeVisible();
  const next = page.getByRole('button', { name: 'Next scene' });
  await next.click();
  await expect(page.locator('.radical__path').getByRole('img')).toHaveCount(2);
  await next.click();
  await expect(page.locator('.radical__path').getByRole('img')).toHaveCount(3);
  await expect(page.getByRole('img', { name: 'Chữ cổ của 犬' })).toBeVisible();
  // Nothing is written over the picture.
  await expect(page.locator('.pic.is-faded')).toHaveCount(0);
});

test('keeps the story of 对 closed until it is opened, and waits while it is read', async ({ page }) => {
  await page.goto('/zh/lessons/finals');
  const more = page.locator('.player__more');
  while (!(await more.isVisible())) await page.getByRole('button', { name: /^Next (word|radical)$/ }).click();
  await expect(page.locator('.player__meaning')).toHaveText('đối, đối mặt');
  await expect(more.getByText('Nghĩa gốc là "đáp lại, đối thoại"')).toBeHidden();
  await more.getByText('More about 对').click();
  await expect(more.getByText('Nghĩa gốc là "đáp lại, đối thoại"')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
  for (const next = page.getByRole('button', { name: 'Next scene' }); await next.isEnabled(); ) await next.click();
  await expect(page.locator('.player__sum')).toHaveText('对 đối mặt + 不起 không nổi');
  await expect(more).toHaveCount(0); // only under its own character
});

test('takes a character apart like a short video', async ({ page }) => {
  // The app and the meanings follow the language chosen in Settings.
  await page.goto('/settings/general');
  await page.getByRole('radio', { name: 'Tiếng Việt' }).click();
  await expect(page.getByRole('heading', { name: 'Chung' })).toBeVisible();
  await page.goto('/zh/lessons/to-be');
  while (!(await page.getByText('Từ 3 / 3').isVisible())) await page.getByRole('button', { name: /^(Từ|Bộ thủ) tiếp theo$/ }).click();

  // 他 plays by itself: writing with its meaning, then each part in red.
  await expect(page.locator('.player__meaning')).toHaveText('anh ấy, ông ấy');
  await expect(page.getByText(/Bộ rén \(亻\): phần gợi nghĩa/)).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.player__stroke.is-lit')).toHaveCount(2);
  await page.getByRole('button', { name: 'Tạm dừng' }).click();
  await page.getByRole('button', { name: 'Cảnh sau' }).click();
  await expect(page.locator('.player__stroke.is-lit')).toHaveCount(3);
  await page.getByRole('button', { name: 'Cảnh sau' }).click();
  await expect(page.locator('.player__piece')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Cảnh sau' })).toBeDisabled();
  await page.getByRole('button', { name: 'Xem lại' }).click();
  await expect(page.locator('.player__meaning')).toHaveText('anh ấy, ông ấy');
});

test('keeps the Chinese pages within a phone screen', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  for (const path of ['/zh', '/zh/lessons', '/zh/lessons/numbers', '/zh/lessons/numbers?part=4', '/zh/review', '/zh/dictionary', '/zh/dictionary?hsk=7', '/zh/dictionary?hsk=radicals', '/zh/dictionary?q=cay']) {
    await page.goto(path);
    await expect(page.locator('h1, .study').first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(375);
  }
});

test('flips through a deck with flashcards', async ({ page }) => {
  await page.goto('/zh/flashcards');
  await expect(page.getByText('No decks yet.')).toBeVisible();
  await page.getByRole('link', { name: 'New deck' }).click();
  await page.getByLabel('Deck name').fill('Lesson 2');
  await page.getByRole('combobox', { name: 'HSK level' }).selectOption('1');
  await page.getByRole('combobox', { name: 'Lesson' }).selectOption('hsk1-2');
  await page.getByRole('button', { name: 'Select all 10' }).click();
  await page.getByRole('button', { name: 'Save deck' }).click();

  await page.getByRole('checkbox', { name: 'Shuffle cards' }).uncheck();
  await page.getByRole('radio', { name: 'Meaning → characters' }).click();
  await page.getByRole('button', { name: /^Lesson 2/ }).click();

  const card = page.locator('.flashcard');
  const back = card.locator('.flashcard__face--back');
  await expect(back).toBeEmpty(); // the answer isn't in the page until flipped
  await page.keyboard.press('Space');
  await expect(card).toHaveClass(/is-flipped/);
  await expect(back.locator('.flashcard__hanzi')).not.toBeEmpty();

  // Miss the first card once, then know every card.
  await page.getByRole('button', { name: '✗ Again' }).click();
  await expect(page.getByText('0 / 10 known')).toBeVisible();
  for (let i = 0; i < 10; i++) {
    await card.click();
    await page.keyboard.press('ArrowRight');
  }
  await expect(page.getByRole('heading', { name: 'Deck complete' })).toBeVisible();
  await expect(page.getByRole('img', { name: 'Score: 90%' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Review 1 missed' })).toBeVisible();
});

test('builds a custom deck from picked words and studies it', async ({ page }) => {
  await page.goto('/zh/flashcards');
  await page.getByRole('link', { name: 'New deck' }).click();
  await page.getByLabel('Deck name').fill('Food');

  await page.getByRole('searchbox', { name: 'Search words' }).fill('chi');
  await page.getByRole('checkbox', { name: /^吃\s*chī/ }).check();
  await page.getByRole('searchbox', { name: 'Search words' }).fill('mi fan');
  await page.getByRole('checkbox', { name: /^米饭/ }).check();
  await expect(page.getByText('2 words selected')).toBeVisible();

  await page.getByRole('button', { name: 'Save deck' }).click();
  await expect(page).toHaveURL(/\/zh\/flashcards\?deck=/);
  await page.getByRole('button', { name: 'Food 2 words' }).click();
  await expect(page.getByRole('heading', { name: 'Food' })).toBeVisible();

  // The deck survives a reload and can be edited.
  await page.goto('/zh/flashcards');
  await page.getByRole('link', { name: 'Edit Food' }).click();
  await page.getByRole('button', { name: 'Remove 米饭' }).click();
  await page.getByRole('button', { name: 'Save deck' }).click();
  const own = page.getByRole('button', { name: 'Food 1 word' });
  await expect(own).toBeVisible();

  // A deck of one's own earns nothing.
  await own.click();
  await page.getByRole('button', { name: 'Show answer' }).click();
  await page.getByRole('button', { name: '✓ Got it' }).click();
  await expect(page.getByText('Decks you make yourself don’t earn XP. The ready-made sets do.')).toBeVisible();
  await expect(page.getByText('XP earned')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('hanzi-trainer:v1:guest')!).lessons.game)).toBeUndefined();
});

test('earns XP once a day with a ready-made flashcard set', async ({ page }) => {
  await page.goto('/zh/flashcards');
  await expect(page.locator('.set-card')).toHaveCount(5);
  await page.getByRole('button', { name: /Food and drink/ }).click();
  const know = async () => {
    for (let i = 0; i < 20; i++) {
      await page.locator('.flashcard').click();
      await page.keyboard.press('ArrowRight');
    }
    await expect(page.getByRole('heading', { name: 'Deck complete' })).toBeVisible();
  };
  await know();
  await expect(page.locator('.finish__stat--bolt')).toContainText('+25');
  await page.getByRole('button', { name: 'Go again' }).click();
  await know();
  await expect(page.getByText('This set has earned its XP for today.')).toBeVisible();
  await page.getByRole('button', { name: 'Choose another deck' }).click();
  await expect(page.locator('.set-card', { hasText: 'Food and drink' })).toContainText('Earned today');
});

test('builds the wall while scrolling, and shows it whole under reduced motion', async ({ page }) => {
  const rise = (n: number) => page.locator('.wall__stop').nth(n).evaluate((el) => getComputedStyle(el).getPropertyValue('--rise'));
  await page.goto('/zh/lessons?level=1');
  await expect(page.locator('.wall.is-live')).toBeVisible();
  expect(Number(await rise(20))).toBe(0);
  await page.locator('.wall__stop').nth(20).evaluate((el) => el.scrollIntoView({ block: 'center' }));
  await expect.poll(async () => Number(await rise(20))).toBe(1);
  // The last tower stands once the page can't scroll any further.
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(async () => Number(await rise(39))).toBe(1);

  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.wall.is-live')).toHaveCount(0);
  expect(await rise(20)).toBe('');
});

test('makes a study plan, reviews from it and changes it', async ({ page, isMobile }) => {
  await muteVoices(page);
  await page.addInitScript(() => {
    if (localStorage.getItem('hanzi-trainer:v1:guest')) return;
    const card = { box: 2, nextDue: Date.now() - 1000, lastReviewed: Date.now() - 86_400_000, reviews: 1, lapses: 0 };
    const srs = Object.fromEntries(['zh:好', 'zh:你好', 'zh:再见', 'zh:lesson:tones'].map((id) => [id, card]));
    localStorage.setItem('hanzi-trainer:v1:guest', JSON.stringify({ version: 1, syncedUserId: null, srs, lessons: {} }));
  });
  await page.goto('/zh');
  await page.getByRole('link', { name: 'Make my plan' }).click();
  const outlook = page.locator('.plan-outlook').getByRole('status');
  await expect(outlook).toContainText('On track');

  // A date that is too near asks for more time; a rest day has nothing planned.
  const goal = await page.getByLabel('Goal date').inputValue();
  await page.getByLabel('Goal date').fill(await page.evaluate(() => new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10)));
  await expect(outlook).toContainText('too soon');
  await page.getByLabel('Goal date').fill(goal);
  await expect(outlook).toContainText('On track');
  await page.getByRole('button', { name: 'Create my plan' }).click();

  await expect(page).toHaveURL(/\/zh\/plan$/);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  const today = page.locator('.plan-day.is-today');
  await expect(today.getByRole('link', { name: /4 cards/ })).toBeVisible();
  await expect(today.getByRole('link', { name: /Saying thank you/ })).toBeVisible();
  await today.getByRole('link', { name: /4 cards/ }).click();
  await finishQuiz(page);
  await page.getByRole('link', { name: 'Done' }).click();
  await expect(today.locator('.is-done')).toContainText('5 questions'); // four cards and a sentence to type

  // One week only, and any of its days can be studied early.
  await expect(page.locator('.plan-day')).toHaveCount(7);
  await page.locator('.plan-day').last().locator('.plan-task--lesson').click();
  await expect(page).toHaveURL(/\/zh\/lessons\/[^?]+\?plan=1&part=\d/);
  await page.goto('/zh/plan');

  await page.getByRole('link', { name: 'Study plan settings' }).click();
  await page.getByRole('button', { name: 'Remove plan' }).click();
  await page.getByRole('button', { name: 'Yes, remove the plan' }).click();
  await expect(page.getByRole('link', { name: 'Make my plan' })).toBeVisible();
  // Phones have five places in the bar, so the plan is reached from Home.
  await expect(page.getByRole('navigation', { name: 'Learning', exact: true }).getByRole('link', { name: 'Plan' })).toBeVisible({ visible: !isMobile });
});

test('shows the opening screen until the app has loaded, then takes it away', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route('**/assets/*.js', async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/zh', { waitUntil: 'commit' });
  await expect(page.locator('#splash')).toContainText('Globally');
  release();
  await expect(page.locator('#splash')).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Learning' })).toBeVisible();
});

test('practises sounds by ear, with recordings when the device has no Chinese voice', async ({ page }) => {
  await muteVoices(page);
  // Counts what really starts to play.
  await page.addInitScript(() => {
    const play = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function () {
      const started = play.call(this);
      void started.then(() => (document.documentElement.dataset.played = String(Number(document.documentElement.dataset.played ?? 0) + 1)), () => {});
      return started;
    };
  });
  await page.goto('/zh/lessons');
  await page.getByRole('link', { name: 'Practise sounds' }).click();
  await page.getByRole('button', { name: 'Play hǎo' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-played', '1');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);

  // The words of the lessons are read by the same voice.
  await page.goto('/zh/dictionary?q=你好');
  await page.getByRole('button', { name: 'Listen to 你好', exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-played', '1');
  await page.goto('/zh/sounds');

  await page.getByRole('link', { name: 'Start ten questions' }).click();
  await expect(page.getByRole('heading', { name: 'Which one did you hear?' })).toBeVisible();
  await page.keyboard.press('1');
  await expect(page.getByRole('status')).toContainText('You heard');
  await expect(page.getByRole('group', { name: 'Compare the sounds' }).getByRole('button')).toHaveCount(4);
  await page.getByRole('button', { name: 'Continue' }).click();
  await finishQuiz(page);
  await expect(page.getByRole('heading', { name: 'Listening round complete' })).toBeVisible();
});

test('collects quests and badges, then spends the coins in the shop', async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem('hanzi-trainer:v1')) return;
    // Eight perfect rounds a minute ago finish any three quests.
    const lines = Array.from({ length: 8 }, (_, i) => `r|${Date.now() - 1000 + i}|review|zh|10|10|15`);
    localStorage.setItem('hanzi-trainer:language', 'zh');
    localStorage.setItem('hanzi-trainer:v1', JSON.stringify({ version: 1, lessons: { game: { completedWordIds: lines } } }));
  });
  await page.goto('/rewards');
  const coins = page.getByRole('navigation', { name: 'Rewards', exact: true }).getByRole('link', { name: /coins$/ });
  const collect = page.getByRole('button', { name: /^Collect/ });
  await expect(collect).toHaveCount(3);
  for (let i = 0; i < 4; i++) await collect.first().click(); // the last one is the chest
  await expect(coins).toHaveAccessibleName('60 coins');
  // The number climbs as the coins land, and stops on the same balance.
  await expect(coins).toHaveText('60');
  await expect(page.locator('.coin-flight')).toHaveCount(0);
  await expect(collect).toHaveCount(0);

  const sections = page.getByRole('navigation', { name: 'Rewards sections' });
  await sections.getByRole('link', { name: 'Badges' }).click();
  while (await collect.count()) await collect.first().click();
  await expect(coins).toHaveAccessibleName('110 coins');

  await sections.getByRole('link', { name: 'Shop' }).click();
  await page.getByRole('button', { name: 'Buy Streak shield for 80 coins' }).click();
  await expect(page.getByText('You have 1 of 2')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Buy Double XP/ })).toBeDisabled();

  // Saved, and still there after a reload.
  await page.reload();
  await expect(coins).toHaveAccessibleName('30 coins');
  await sections.getByRole('link', { name: 'League' }).click();
  await expect(page.getByRole('heading', { name: 'Weekly leagues' })).toBeVisible();
});
