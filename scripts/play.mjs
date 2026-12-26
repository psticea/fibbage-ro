import assert from 'node:assert/strict';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { chromium } from 'playwright';
import { createApp } from '../server.mjs';
import questions from '../questions.json' with { type: 'json' };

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
  return page;
}

async function fits(page) {
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    `Horizontal overflow at ${page.viewportSize().width}px`);
}

try {
  const [wall, first, second, third] = await Promise.all([
    screen(1280, 800), screen(393, 852, true), screen(360, 780, true), screen(430, 932, true),
  ]);
  const phones = [first, second, third];
  await third.emulateMedia({ reducedMotion: 'reduce' });
  const names = ['Ana', 'Toma', 'Ștefan'];
  await wall.goto(origin);
  await wall.locator('.create').click();
  const qr = wall.locator('img[src*="/api/qr"]');
  await qr.waitFor();
  const code = new URL(await qr.getAttribute('src'), origin).searchParams.get('code');
  assert.match(code, /^[A-Z]{4}$/);
  await Promise.all(phones.map(async (page, i) => {
    await page.goto(i ? `${origin}/?code=${code}` : origin);
    if (!i) await page.locator('#code').fill(code);
    await page.locator('#name').fill(names[i]);
    await fits(page);
  }));
  for (const [i, page] of phones.entries()) {
    await page.locator('.entry .primary').click();
    await wall.getByText(names[i], { exact: true }).first().waitFor();
  }
  await wall.locator('.start').click();
  const seen = new Set();
  for (let round = 1; round <= 6; round++) {
    await first.locator('#bluff').waitFor();
    const text = await first.locator('body').innerText();
    const q = questions.find(item => text.includes(item.prompt.split('___')[0].trim()));
    assert.ok(q, `Missing prompt: ${text}`);
    assert.ok(!seen.has(q.prompt), 'Repeat on replay');
    seen.add(q.prompt);
    if (round === 6) break;
    if (round === 1) {
      await wall.locator('.extend').click();
      await first.locator('.clock').filter({ hasText: /^(1:5\d|2:00)$/ }).waitFor();
      const fraction = await first.locator('.clock').evaluate(clock =>
        Number(clock.style.getPropertyValue('--remaining')));
      assert.ok(fraction > 0.9 && fraction <= 1);
    }
    const answers = ['O cutie cu nasturi', 'Un urs cu pălărie', 'O bicicletă'];
    for (const [i, page] of phones.entries()) {
      const input = page.locator('#bluff');
      await input.fill(answers[i]);
      await input.press('Enter');
      await input.waitFor({ state: 'hidden' });
      if (round === 1 && !i) await page.reload();
    }
    await Promise.all(phones.map(async (page, i) => {
      const options = page.locator('button.choice');
      await options.first().waitFor();
      assert.equal(await options.count(), 4);
      assert.ok(await options.filter({ hasText: answers[i] }).isDisabled());
      await fits(page);
      await options.filter({ hasText: i === 1 ? answers[0] : q.answer }).click();
    }));
    await wall.locator('.result').getByText(answers[0], { exact: false }).first().waitFor();
    await third.locator('.result').getByText(answers[0], { exact: false }).first().waitFor();
    assert.ok(await wall.locator('.result').evaluate(panel =>
      panel.getAnimations({ subtree: true }).every(animation => animation.playState !== 'running')));
    await wall.locator('.result .primary').click();
    await wall.getByText(q.story, { exact: false }).first().waitFor();
    await third.getByText(q.story, { exact: false }).first().waitFor();
    await wall.locator('.result .primary').click();
    await wall.locator('.standings').first().waitFor();
    await fits(wall);
    if (round === 5) {
      await wall.locator('#screen.finished').waitFor();
      await third.locator('#screen.finished').waitFor();
    }
    await wall.locator('.results .primary').click();
    if (round === 1) {
      await wall.setViewportSize({ width: 1920, height: 1080 });
      await second.setViewportSize({ width: 780, height: 360 });
    }
  }
  await wall.getByRole('button', { name: 'Joc nou', exact: true }).click();
  await wall.getByRole('button', { name: 'Rămân în joc' }).click();
  await first.locator('#bluff').waitFor();
  await Promise.all(phones.map(async page => {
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
  await wall.reload();
  assert.equal(await wall.locator('.room b').innerText(), fresh);
  await first.goto(`${origin}/?code=${fresh}`);
  await first.locator('#name').fill(names[0]);
  await first.locator('.entry .primary').click();
  await wall.locator('.names').getByText(names[0], { exact: true }).waitFor();
  assert.deepEqual(errors, []);
  console.log('Five rounds, reconnect, reveals, scores, replay and a mid-game restart passed.');
} finally {
  await browser.close();
  server.close();
}
