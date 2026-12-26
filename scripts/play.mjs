import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { createGame, join, view } from '../game.mjs';
import { createApp } from '../server.mjs';
import { loadQuestionSets } from '../questions/index.mjs';

const channel = existsSync(chromium.executablePath()) ? undefined : 'msedge';
const browser = await chromium.launch({ channel });
const server = createApp().listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}`;
const errors = [];

async function screen(width, height, phone = false) {
  const page = await browser.newPage({
    viewport: { width, height }, hasTouch: phone, isMobile: phone,
    deviceScaleFactor: phone ? 3 : 1, locale: 'ro-RO',
  });
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  await page.addInitScript(() => {
    // Meter each music mix at the speakers, separately from the direct, short cues.
    window.mixes = [];
    const { connect } = GainNode.prototype;
    GainNode.prototype.connect = function (target, ...args) {
      if (target === this.context.destination) {
        const meter = this.context.createAnalyser();
        meter.fftSize = 4096;
        window.mixes.push(meter);
        connect.call(this, meter);
        return meter.connect(target);
      }
      return connect.call(this, target, ...args);
    };
    // Observe actual Web Audio output, not just the UI's intent to play a cue.
    window.cues = [];
    let playing;
    const { start, stop } = AudioBufferSourceNode.prototype;
    AudioBufferSourceNode.prototype.start = function (...args) {
      const screen = document.querySelector('#screen');
      const scene = screen.querySelector('.result')?.classList[1].slice(6) || screen.classList[1];
      const beat = screen.querySelector('.award, .truth');
      if (beat && !beat.checkVisibility({ opacityProperty: true, visibilityProperty: true })) {
        window.cues.push('too early');
      }
      if (playing && playing.end > this.context.currentTime) window.cues.push('overlap');
      const samples = this.buffer.getChannelData(0);
      const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
      if (peak < .01 || peak > .15 || this.buffer.duration > .85) window.cues.push('bad level or length');
      start.apply(this, args);
      playing = { source: this, end: this.context.currentTime + this.buffer.duration };
      window.cues.push(scene);
    };
    AudioBufferSourceNode.prototype.stop = function (...args) {
      if (playing?.source === this) playing = null;
      stop.apply(this, args);
    };
  });
  return page;
}

async function checkCues(page, expected) {
  assert.deepEqual(await page.evaluate(() => window.cues.splice(0)), expected);
}

async function checkMusic(page, starts, audible = starts > 0) {
  await page.waitForFunction(({ starts, audible }) => window.mixes.length >= starts &&
    window.mixes.every((meter, i) => {
      const samples = new Float32Array(meter.fftSize);
      meter.getFloatTimeDomainData(samples);
      const peak = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
      return audible && i === starts - 1 ? peak > .001 && peak < .15 : peak === 0;
    }), { starts, audible });
  assert.equal(await page.evaluate(() => window.mixes.length), starts, 'Music restarted or layered');
}

async function fits(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `Horizontal overflow at ${page.viewportSize().width}px`);
}

async function readable(page, selector, minimum, projection = false) {
  await fits(page);
  const text = page.locator(selector);
  await text.first().waitFor();
  const problems = await text.evaluateAll((nodes, { minimum, projection }) => nodes.filter(node => {
    const { left, right, top, bottom } = node.getBoundingClientRect();
    return parseFloat(getComputedStyle(node).fontSize) < minimum || left < 0 || right > innerWidth
      || (projection && (top < 0 || bottom > innerHeight));
  }).map(node => node.innerText), { minimum, projection });
  assert.deepEqual(problems, [], `Small or off-screen text at ${page.viewportSize().width}px`);
}

async function visibleResult(wall) {
  await fits(wall);
  assert.ok(await wall.locator('.result').evaluate(node => node.getBoundingClientRect().bottom <= innerHeight),
    'The reveal must fit the projection without scrolling');
}

async function checkStandings(sets) {
  const wall = await screen(1366, 768);
  await wall.goto(origin);
  const game = createGame(sets);
  for (let i = 1; i <= 12; i++) join(game, `p${i}`, `Nume ${i}`);
  game.questions = sets[0].questions;
  game.phase = 'scores';
  game.round = 2;
  const show = () => wall.evaluate(async game => {
    const { render } = await import('/ui.js');
    render({ game, role: 'host', code: 'TEST', error: '' });
  }, view(game, 'host'));
  const rows = wall.locator('.standings li');
  const next = wall.locator('.results .primary:enabled');
  const ranks = () => rows.locator('b').allInnerTexts();
  const old = [10, 9, 7, 6, 5, 3, 3, 2, 1, 1, 0, 0];
  const totals = [10, 12, 7, 9, 6, 4, 5, 5, 2, 1, 0, 0];
  game.players.forEach((p, i) => Object.assign(p, { previousScore: old[i], score: totals[i] }));
  await show();
  const climber = rows.filter({ hasText: 'Nume 2' });
  const seek = ms => wall.locator('.results').evaluate((panel, ms) => {
    for (const animation of panel.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = ms;
    }
  }, ms);
  await seek(300);
  const start = (await climber.boundingBox()).y;
  assert.equal(await climber.locator('strong').innerText(), '9 p.');
  assert.ok(await climber.locator('.gain').isHidden());
  assert.ok(await rows.filter({ hasText: 'Nume 8' }).isHidden());
  await seek(1300);
  assert.equal(await climber.locator('.gain').innerText(), '+3');
  assert.equal((await climber.boundingBox()).y, start);
  await seek(2200);
  const moving = (await climber.boundingBox()).y;
  assert.ok(moving < start);
  await wall.locator('.results').evaluate(panel => {
    for (const animation of panel.getAnimations({ subtree: true })) animation.finish();
  });
  await next.waitFor();
  assert.ok((await climber.boundingBox()).y < moving);
  assert.deepEqual(await ranks(), ['1.', '2.', '3.', '4.', '5.', '6.', '6.']);
  assert.equal(await rows.filter({ hasText: 'Nume 6' }).count(), 0);
  assert.ok(await rows.filter({ hasText: 'Nume 8' }).isVisible());
  assert.equal(await wall.locator('h1').innerText(), 'Lider nou!');
  await show();
  assert.equal(await wall.locator('.counting').count(), 0);
  await wall.emulateMedia({ reducedMotion: 'reduce' });
  game.round++;
  game.players.forEach(p => Object.assign(p, { previousScore: 0, score: 0 }));
  await show();
  assert.equal(await rows.count(), 12);
  assert.equal(await wall.locator('.first').count(), 12);
  assert.equal(await wall.locator('.counting').count(), 0);
  for (const [width, height, minimum] of [[1366, 768, 22], [1920, 1080, 28]]) {
    await wall.setViewportSize({ width, height });
    await readable(wall, '.standings strong, .gain, .standings b, .results button', minimum, true);
  }
  await wall.emulateMedia({ reducedMotion: 'no-preference' });
  game.round++;
  game.players.forEach((p, i) => { p.score = i >= 6 ? 2 : 0; });
  await show();
  await seek(300);
  await readable(wall, '.standings strong .old, .leaving strong', 28, true);
  await wall.emulateMedia({ reducedMotion: 'reduce' });
  await next.waitFor();
  assert.equal(await rows.count(), 6);
  assert.equal(await wall.locator('.first').count(), 6);
  assert.ok(await rows.filter({ hasText: 'Nume 12' }).isVisible());
  game.phase = 'finished';
  game.round = game.questions.length;
  game.players.forEach((p, i) => { p.score = i < 2 ? 10 : 0; });
  await show();
  assert.equal(await rows.count(), 12);
  assert.equal(await wall.locator('.place-1 .avatar').count(), 2);
  assert.equal(await wall.locator('.place-2').count(), 0);
  assert.equal(await wall.locator('.place-3 .avatar').count(), 10);
  await readable(wall, '.standings strong', 28, true);
  await wall.close();
}

try {
  const sets = loadQuestionSets();
  await checkStandings(sets);
  const [wall, first, second, third] = await Promise.all([
    screen(1280, 800), screen(393, 852, true), screen(360, 780, true), screen(430, 932, true),
  ]);
  const phones = [first, second, third];
  await third.emulateMedia({ reducedMotion: 'reduce' });
  const names = ['Ana', 'Toma', 'Ștefan'];
  await wall.goto(origin);
  await checkCues(wall, []);
  await checkMusic(wall, 0);
  await wall.locator('.create').click();
  const qr = wall.locator('img[src*="/api/qr"]');
  await qr.waitFor();
  const code = new URL(await qr.getAttribute('src'), origin).searchParams.get('code');
  assert.match(code, /^[A-Z]{4}$/);
  const picker = wall.locator('#question-set');
  const sound = wall.getByRole('checkbox', { name: 'Sunet', exact: true });
  await wall.waitForFunction(() => window.cues.length);
  await checkCues(wall, ['lobby']);
  await checkMusic(wall, 1);
  await wall.evaluate(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await checkMusic(wall, 1, false);
  await wall.evaluate(() => {
    window.dispatchEvent(new Event('pagehide'));
    delete document.hidden;
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await checkMusic(wall, 1, false);
  await wall.evaluate(() => {
    window.dispatchEvent(new Event('pageshow'));
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await checkMusic(wall, 2);
  const target = await sound.locator('..').boundingBox();
  assert.ok(target.width >= 44 && target.height >= 44);
  await sound.press('Space');
  assert.ok(!await sound.isChecked());
  await checkMusic(wall, 2, false);
  assert.equal(await picker.locator('option').count(), 11);
  await picker.selectOption('11');
  await wall.locator('#question-set:enabled').waitFor();
  await wall.reload();
  assert.equal(await picker.inputValue(), '11');
  assert.ok(!await sound.isChecked());
  await checkMusic(wall, 0);
  await sound.check();
  await checkMusic(wall, 1);
  await Promise.all(phones.map(async (page, i) => {
    await page.goto(i ? `${origin}/?code=${code}` : origin);
    if (!i) await page.locator('#code').fill(code);
    await page.locator('#name').fill(names[i]);
    await fits(page);
  }));
  for (const [i, page] of phones.entries()) {
    await page.locator('.entry .primary').click();
    await wall.getByText(names[i], { exact: true }).first().waitFor();
    await page.getByRole('button', { name: 'Sunt gata!' }).waitFor();
    assert.ok(await wall.locator('.start').isDisabled());
    assert.ok(await page.locator('.picker input').evaluateAll(inputs =>
      inputs.length === 24 && inputs.every(input => {
        const { width, height } = input.getBoundingClientRect();
        return width >= 44 && height >= 44;
      })));
    await fits(page);
  }
  const pick = name => first.getByRole('radio', { name, exact: true });
  const confirm = page => page.getByRole('button', { name: 'Sunt gata!' }).click();
  const change = first.getByRole('button', { name: 'Schimbă avatarul' });
  const chosen = 'Bufniță, Șapcă, Rotunzi';
  await pick('Bufniță').check();
  await pick('Șapcă').check();
  await pick('Rotunzi').check();
  await pick('Rotunzi').focus();
  const funny = ['Broscuță flămândă', 'Hamburger', 'Ouă ochiuri'];
  for (const name of funny) await second.getByRole('radio', { name, exact: true }).check();
  await confirm(second);
  await first.locator('.names .ready').waitFor();
  await wall.locator('.names .ready').getByRole('img', { name: funny.join(', ') }).waitFor();
  assert.ok(await pick('Rotunzi').evaluate(input => input === document.activeElement));
  assert.equal(await first.locator('.preview .avatar').getAttribute('aria-label'), chosen);
  await first.reload();
  for (const name of ['Bufniță', 'Șapcă', 'Rotunzi']) assert.ok(await pick(name).isChecked());
  await Promise.all([confirm(first), confirm(third)]);
  await change.waitFor();
  await first.reload();
  await change.waitFor();
  await wall.locator('.start:enabled').waitFor();
  await change.click();
  await wall.locator('.start:disabled').waitFor();
  await pick('Fără ochelari').check();
  assert.ok(await pick('Șapcă').isChecked());
  await pick('Fără ochelari').press('ArrowRight');
  assert.ok(await pick('Rotunzi').isChecked());
  await pick('Fără pălărie').check();
  assert.ok(await pick('Rotunzi').isChecked());
  await pick('Șapcă').check();
  await confirm(first);
  await wall.locator('.names .ready').filter({ hasText: names[0] }).getByRole('img', { name: chosen }).waitFor();
  await checkMusic(wall, 1);
  await Promise.all(phones.map(page => checkMusic(page, 0)));
  await wall.locator('.start').click();
  const seen = new Set();
  for (let round = 1; round <= 6; round++) {
    await first.locator('#bluff').waitFor();
    await readable(first, '.question', 18);
    if (round === 2) await readable(wall, '.question', 28, true);
    const text = await first.locator('body').innerText();
    const set = sets.find(s => s.id === (round === 6 ? '06' : '11'));
    const q = set.questions.find(item => text.includes(item.prompt.split('___')[0].trim()));
    assert.ok(q, `Missing prompt: ${text}`);
    assert.ok(!seen.has(q.prompt), 'Repeat on replay');
    seen.add(q.prompt);
    if (round === 6) {
      await wall.waitForFunction(() => window.cues.includes('bluff'));
      await checkCues(wall, ['bluff']);
      await checkMusic(wall, 1);
      await sound.uncheck();
      await checkMusic(wall, 1, false);
      break;
    }
    if (round === 4) await wall.emulateMedia({ reducedMotion: 'reduce' });
    if (round === 5) await wall.emulateMedia({ reducedMotion: 'no-preference' });
    if (round === 1) {
      await wall.locator('.extend').click();
      await first.locator('.clock').filter({ hasText: /^(1:5\d|2:00)$/ }).waitFor();
      const fraction = await first.locator('.clock').evaluate(clock =>
        Number(clock.style.getPropertyValue('--remaining')));
      assert.ok(fraction > 0.9 && fraction <= 1);
    }
    const answers = ['O cutie cu nasturi', round === 2 ? 'O cutie cu nasturi' : 'Un urs cu pălărie', 'O bicicletă'];
    for (const [i, page] of phones.entries()) {
      const input = page.locator('#bluff');
      await input.fill(answers[i]);
      await input.press('Enter');
      await input.waitFor({ state: 'hidden' });
      if (round === 1 && !i) await page.reload();
    }
    await wall.waitForFunction(() => window.cues.includes('vote'));
    await checkCues(wall, ['bluff', 'vote']);
    await checkMusic(wall, 1);
    const picks = round === 1 ? [answers[1], answers[0], answers[0]]
      : round === 2 ? [q.answer, q.answer, answers[0]]
      : [q.answer, round === 3 ? q.answer : answers[0], q.answer];
    for (const [i, page] of phones.entries()) {
      const options = page.locator('button.choice');
      await options.first().waitFor();
      assert.equal(await options.count(), 4);
      assert.equal(await page.locator('.choices .avatar').count(), 0);
      assert.ok(await options.filter({ hasText: answers[i] }).isDisabled());
      await readable(page, '.choice > span:last-child', 18);
      await options.filter({ hasText: picks[i] }).click();
      if (!i) await page.getByText('Privește ecranul mare!').waitFor();
    }
    if (round !== 3) {
      const open = wall.getByRole('button', { name: 'Arată adevărul' });
      await open.waitFor();
      const rows = wall.locator('.bluff-list tbody tr');
      assert.equal(await rows.count(), round === 1 ? 2 : 1);
      const firstBluff = rows.first();
      assert.equal(await firstBluff.locator('th').innerText(), answers[0]);
      assert.deepEqual(await firstBluff.locator('.writer').allInnerTexts(), round === 2 ? ['Ana', 'Toma'] : ['Ana']);
      assert.equal(await firstBluff.locator('.chosen-by').innerText(),
        round === 1 ? 'Toma, Ștefan' : round === 2 ? 'Ștefan' : 'Toma');
      assert.equal(await firstBluff.locator('.votes').innerText(), round === 1 ? '2' : '1');
      if (round === 1) {
        assert.equal(await rows.last().locator('.author').innerText(), 'Toma');
        assert.equal(await rows.last().locator('.chosen-by').innerText(), 'Ana');
      }
      if (round === 2) {
        await wall.reload();
        await third.reload();
        await open.waitFor();
      }
      await third.locator('.recap summary').click();
      const recap = third.locator('.recap');
      await recap.getByText(round === 2 ? 'Autori: Ana, Toma' : 'Autor: Ana').waitFor();
      if (round === 1) {
        await recap.getByText('Autor: Toma').waitFor();
        await recap.getByText('Au ales: Toma, Ștefan').waitFor();
      }
      assert.ok(await wall.locator('.bluff-list').evaluate(table =>
        table.getAnimations().every(animation => animation.playState !== 'running')));
      assert.ok(!(await recap.textContent()).includes(q.story));
      await fits(third);
      await open.click();
    }
    await wall.getByText(q.story, { exact: false }).first().waitFor();
    await third.getByText(q.story, { exact: false }).first().waitFor();
    await wall.locator('.result .primary').click();
    if (round === 1) {
      await wall.locator('.counting .gain').first().waitFor();
      assert.ok(await third.locator('.personal').isHidden());
      assert.ok(await wall.locator('.results .primary').isDisabled());
    }
    if (round === 5) {
      await wall.locator('.suspense').waitFor();
      assert.ok(await wall.locator('.award').isHidden());
      assert.ok(await wall.locator('.standings').isHidden());
      assert.ok(await third.locator('#screen.finished').isHidden());
    }
    await wall.locator('.standings').first().waitFor();
    await wall.locator('.standings li').filter({ hasText: names[0] }).getByRole('img', { name: chosen }).waitFor();
    await first.locator('.personal').getByRole('img', { name: chosen }).waitFor();
    const cues = [];
    if (![2, 3].includes(round)) cues.push('bluffs');
    await checkCues(wall, [...cues, 'truth', round === 5 ? 'finished' : 'scores']);
    await checkMusic(wall, 1);
    await readable(first, '.personal strong, .personal h1', 18);
    assert.equal(await first.locator('.personal h1').innerText(), 'Locul 1');
    assert.deepEqual(await first.locator('.personal strong').allInnerTexts(),
      [`+${[2, 3, 2, 3, 3][round - 1]}`, `${[2, 5, 7, 10, 13][round - 1]} p.`]);
    assert.equal(await first.locator('.standings, .award, .podium').count(), 0);
    await readable(second, '.personal strong', 18, true);
    await readable(wall, '.standings strong', round === 1 ? 22 : 28, true);
    if (round === 1) {
      await third.locator('.personal').waitFor();
      assert.equal(await third.locator('.personal h1').innerText(), 'Locul 3');
      await wall.reload();
      await wall.locator('.results .primary:enabled').waitFor();
      assert.equal(await wall.locator('.counting').count(), 0);
      await checkMusic(wall, 0);
      await wall.locator('h1').click();
      await checkMusic(wall, 1);
      await third.locator('.recap summary').click();
      assert.equal(await third.locator('.recap li').count(), 3);
      await third.locator('.recap').getByText(q.story).waitFor();
    }
    if (round === 5) {
      await wall.locator('#screen.finished').waitFor();
      await third.locator('#screen.finished').waitFor();
      await wall.locator('.place-1').getByRole('img', { name: chosen }).waitFor();
      assert.equal(await wall.locator('.award').innerText(), 'Ana a câștigat!');
      assert.equal(await third.locator('.personal h1').innerText(), 'Locul 2');
      assert.deepEqual(await wall.locator('.standings b').allInnerTexts(), ['1.', '2.', '2.']);
      await third.locator('.recap summary').click();
      await third.locator('.recap').getByText(q.story).waitFor();
      assert.match(await picker.locator('option[value="11"]').innerText(), /test.*5 întrebări.*1 joc$/);
      await picker.selectOption('06');
      await wall.locator('#question-set:enabled').waitFor();
    }
    await wall.locator('.results .primary').click();
    if (round === 1) {
      await wall.setViewportSize({ width: 1920, height: 1080 });
      await second.setViewportSize({ width: 780, height: 360 });
    }
  }
  await wall.getByRole('button', { name: 'Joc nou', exact: true }).click();
  await wall.getByRole('button', { name: 'Rămân în joc' }).click();
  await Promise.all(phones.map(async page => {
    await page.locator('#bluff').waitFor();
    await page.getByRole('button', { name: 'Schimbă camera' }).click();
    await page.locator('dialog button[value="switch"]').click();
    await page.locator('#code').waitFor();
    await page.reload();
    assert.equal(await page.locator('#code').inputValue(), '');
  }));
  await wall.getByRole('button', { name: 'Joc nou', exact: true }).click();
  await wall.getByRole('button', { name: 'Creează o cameră nouă' }).click();
  const fresh = await wall.locator('.room b').innerText();
  assert.notEqual(fresh, code);
  assert.match(await picker.locator('option[value="06"]').innerText(), /7 întrebări.*1 joc$/);
  await checkCues(wall, []);
  await wall.reload();
  assert.equal(await wall.locator('.room b').innerText(), fresh);
  assert.ok(!await sound.isChecked());
  await sound.check();
  await first.goto(`${origin}/?code=${fresh}`);
  await first.locator('#name').fill(names[0]);
  await first.locator('.entry .primary').click();
  await confirm(first);
  await change.waitFor();
  await wall.locator('.names').getByText(names[0], { exact: true }).waitFor();
  assert.ok(await wall.locator('.start').isDisabled());
  await wall.setViewportSize({ width: 1366, height: 768 });
  const family = [...phones, ...await Promise.all(Array.from({ length: 9 }, () => screen(360, 780, true)))];
  await Promise.all(family.slice(1).map(async (page, i) => {
    await page.goto(`${origin}/?code=${fresh}`);
    await page.locator('#name').fill(`Jucător ${i + 2}`);
    await page.locator('.entry .primary').click();
    await confirm(page);
  }));
  await wall.getByText('Suntem toți!').waitFor();
  await wall.locator('#moderation').click();
  await wall.locator('#moderation:checked').waitFor();
  await wall.locator('.start').click();
  const entries = family.map((_, i) => `Coșul cu numărul ${i + 1} din grădina bunicii`);
  await Promise.all(family.map(async (page, i) => {
    await page.locator('#bluff').fill(entries[i]);
    await page.locator('#bluff').press('Enter');
  }));
  await wall.locator('.host.review').waitFor();
  await wall.waitForFunction(() => window.cues.includes('review'));
  await checkMusic(wall, 1);
  await first.locator('.review-panel .primary').click();
  await wall.locator('.choice').nth(12).waitFor();
  for (const [width, height, minimum] of [[1920, 1080, 28], [1366, 768, 22]]) {
    await wall.setViewportSize({ width, height });
    await readable(wall, '.question, .choice > span, .clock, .progress, .extend', minimum, true);
  }
  const narrow = family.at(-1);
  await narrow.locator('.choice').nth(12).waitFor();
  await narrow.evaluate(() => {
    const root = document.documentElement;
    root.style.fontSize = `${2 * parseFloat(getComputedStyle(root).fontSize)}px`;
  });
  await readable(narrow, '.choice > span, .clock, .reminder summary', 36);
  await narrow.evaluate(() => document.documentElement.style.removeProperty('font-size'));
  await Promise.all(family.map((page, i) =>
    page.locator('button.choice').filter({ hasText: entries[(i + 1) % family.length] }).click()));
  await wall.locator('.bluff-list .author').last().waitFor();
  await checkMusic(wall, 1);
  assert.equal(await wall.locator('.bluff-list tbody tr').count(), 12);
  assert.equal(await wall.locator('.bluff-list .writer .avatar').count(), 12);
  await first.locator('.recap summary').waitFor();
  for (const [width, height, minimum] of [[1920, 1080, 28], [1366, 768, 22]]) {
    await wall.setViewportSize({ width, height });
    await readable(wall, '.bluff-list th, .author, .chosen-by, .votes', minimum, true);
    await visibleResult(wall);
  }
  await first.reload();
  await first.locator('.recap summary').click();
  assert.equal(await first.locator('.recap li').count(), 12);
  await wall.getByRole('button', { name: 'Arată adevărul' }).click();
  await wall.locator('.sunrise').waitFor();
  await first.locator('.sunrise').waitFor();
  await checkCues(wall, ['bluff', 'review', 'vote', 'bluffs', 'truth']);
  await wall.locator('.result .primary').click();
  await narrow.locator('.personal').waitFor();
  await checkCues(wall, ['scores']);
  await Promise.all(family.map(page => checkCues(page, [])));
  await Promise.all(family.map(page => checkMusic(page, 0)));
  assert.equal(await wall.locator('.standings li').count(), 12);
  await readable(wall, '.standings strong, .gain', 22, true);
  await Promise.all(family.map(page => page.close()));
  await wall.getByRole('button', { name: 'Joc nou', exact: true }).click();
  await wall.getByRole('button', { name: 'Creează o cameră nouă' }).click();
  await checkMusic(wall, 1);
  await wall.getByRole('button', { name: 'Ieși din cameră' }).click();
  await wall.locator('dialog button[value="leave"]').click();
  await wall.locator('.create').waitFor();
  await checkMusic(wall, 1, false);
  assert.deepEqual(errors, []);
  console.log('Five rounds, reconnect, scores, replay, restart and a 12-player reveal passed.');
} finally {
  await browser.close();
  server.close();
}
