import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import QRCode from 'qrcode';
import { createApp } from '../server.mjs';
import questions from '../questions.json' with { type: 'json' };

test('one projected room and twelve private phones stay in sync', async t => {
  const server = createApp().listen(0, '127.0.0.1');
  t.after(() => server.close());
  await once(server, 'listening');
  const origin = `http://127.0.0.1:${server.address().port}`;
  async function send(seat, type, value, status = 200) {
    const headers = { 'Content-Type': 'application/json' };
    if (seat.ticket) headers.Authorization = `Bearer ${seat.ticket}`;
    const res = await fetch(`${origin}/api`, {
      method: 'POST', headers,
      body: JSON.stringify({ code: seat.code, step: seat.step, type, value }),
    });
    const data = await res.json();
    assert.equal(res.status, status, JSON.stringify(data));
    if (res.ok) Object.assign(seat, data);
    return data;
  }

  const host = {};
  const { code } = await send(host, 'create');
  const qr = await fetch(`${origin}/api/qr?code=${code}`, { headers: { 'x-forwarded-proto': 'https' } });
  const expected = await QRCode.toBuffer(`${origin.replace('http:', 'https:')}/?code=${code}`, { width: 360, margin: 4 });
  assert.deepEqual(Buffer.from(await qr.arrayBuffer()), expected);
  assert.equal((await fetch(`${origin}/questions.json`)).status, 404);
  const visitor = { code };
  await send(visitor, 'join', 'Jucător 0');
  await send(visitor, 'leave');
  await send(visitor, 'sync', null, 401);
  const phones = Array.from({ length: 12 }, () => ({ code }));
  const all = fn => Promise.all(phones.map(fn));
  await all((phone, i) => send(phone, 'join', `Jucător ${i}`));
  await send({ code }, 'join', 'În plus', 400);
  await send({ code }, 'sync', null, 401);
  await send(host, 'start');
  assert.equal(host.game.players.length, 12);
  const { answer, story } = questions.find(q => q.prompt === host.game.prompt);
  await all(phone => send(phone, 'sync'));
  await send(phones[0], 'bluff', 'Pisica din pod');
  await send(host, 'sync');
  assert.ok(!JSON.stringify(host.game).includes('Pisica din pod'));
  assert.ok(!JSON.stringify(host.game).includes(story));
  const restored = { ticket: phones[0].ticket, code };
  await send(restored, 'sync');
  assert.equal(restored.game.me, phones[0].game.me);
  assert.equal(restored.game.submitted, true);
  await Promise.all(phones.slice(1).map((phone, i) => send(phone, 'bluff', `Varianta ${i}`)));
  await all(phone => send(phone, 'sync'));
  assert.equal(phones[0].game.options.length, 13);
  assert.equal(phones[0].game.options.find(o => o.text === 'Pisica din pod').disabled, true);
  const truth = phones[0].game.options.find(o => o.text === answer);
  await all(phone => send(phone, 'vote', truth.id));
  await send(phones[0], 'sync');
  assert.equal(phones[0].game, null);
  await send(host, 'sync');
  assert.equal(host.game.card.story, story);
  await send(phones[0], 'shown', null, 403);
  await send(host, 'shown');
  await send(phones[0], 'sync');
  assert.deepEqual(phones[0].game.card, host.game.card);
  const previous = { ...host };
  await send(host, 'next');
  await send(previous, 'next', null, 409);
  await send(phones[0], 'sync');
  assert.equal(phones[0].game, null);
  await send(host, 'shown');
  await send(phones[0], 'sync');
  assert.ok(phones[0].game.players.every(p => p.score === 2));
  const replacement = await send(host, 'create');
  assert.notEqual(replacement.code, code);
  assert.equal(replacement.game.phase, 'lobby');
  assert.deepEqual(replacement.game.players, []);
  await send(phones[0], 'sync', null, 404);
  await send(host, 'sync');
});
