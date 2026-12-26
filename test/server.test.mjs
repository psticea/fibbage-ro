import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import QRCode from 'qrcode';
import { createApp } from '../server.mjs';
import { loadQuestionSets } from '../questions/index.mjs';

test('one projected room and twelve private phones stay in sync', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.now() });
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
  assert.equal((await fetch(`${origin}/questions/06.json`)).status, 404);
  const otherHost = {};
  await send(otherHost, 'create');
  await send(host, 'selectSet', '06');
  await send(host, 'start', null, 400);
  await send(host, 'sync');
  assert.equal(host.game.selectedSet, '06');
  assert.ok(host.game.sets.every(s => s.plays === 0));
  const visitor = { code };
  await send(visitor, 'join', 'Jucător 0');
  await send(visitor, 'leave');
  await send(visitor, 'sync', null, 401);
  const phones = Array.from({ length: 12 }, () => ({ code }));
  const all = fn => Promise.all(phones.map(fn));
  await all((phone, i) => send(phone, 'join', `Jucător ${i}`));
  await send({ code }, 'join', 'În plus', 400);
  await send({ code }, 'sync', null, 401);
  await send(host, 'start', null, 400);
  const me = phone => phone.game.players.find(p => p.id === phone.game.me);
  const avatar = { character: 'rabbit', hat: 'cap', glasses: 'round' };
  await send(phones[0], 'avatar', { ...avatar, ready: false });
  const rejoined = { ticket: phones[0].ticket, code };
  await send(rejoined, 'sync');
  assert.deepEqual(me(rejoined).avatar, avatar);
  assert.equal(me(rejoined).ready, false);
  await all(phone => send(phone, 'avatar', { ...me(phone).avatar, ready: true }));
  await send(rejoined, 'sync');
  assert.equal(me(rejoined).ready, true);
  assert.deepEqual(me(rejoined).avatar, avatar);
  const stale = { ...host };
  await send(host, 'start');
  await send(stale, 'start', null, 409);
  assert.equal(host.game.players.length, 12);
  assert.equal(host.game.total, 7);
  const { answer, aliases, story } = loadQuestionSets().find(s => s.id === '06').questions.find(q => q.prompt === host.game.prompt);
  await send(otherHost, 'sync');
  assert.deepEqual(otherHost.game.sets.filter(s => s.plays), [{ id: '06', total: 7, test: false, plays: 1 }]);
  await all(phone => send(phone, 'sync'));
  const seats = [host, phones[0], phones[1]];
  const before = seats.map(seat => seat.game);
  for (const value of [answer, `„${aliases[0].toUpperCase()}!”`]) {
    assert.deepEqual(await send(phones[0], 'bluff', value, 400), {
      error: 'Ai ghicit! Acum inventează alt răspuns.',
    });
    await Promise.all(seats.map(seat => send(seat, 'sync')));
    assert.deepEqual(seats.map(seat => seat.game), before);
  }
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
  const bluff = phones[0].game.options.find(o => o.text === 'Pisica din pod');
  const other = phones[0].game.options.find(o => o.text === 'Varianta 0');
  await all((phone, i) => send(phone, 'vote', i === 0 ? other.id : i < 3 ? bluff.id : truth.id));
  await send(phones[0], 'sync');
  assert.equal(phones[0].game, null);
  await send(host, 'sync');
  assert.equal(host.game.reveal.stage, 'bluffs');
  assert.deepEqual(host.game.reveal.cards.map(c => c.text), ['Varianta 0']);
  await send(phones[0], 'shown', null, 403);
  t.mock.timers.tick(10_000);
  await send(host, 'shown');
  t.mock.timers.tick(2000);
  await send(host, 'shown');
  await send(restored, 'sync');
  assert.deepEqual(restored.game.reveal, host.game.reveal);
  t.mock.timers.tick(1000);
  await send(restored, 'sync');
  assert.equal(restored.game, null);
  await send(host, 'sync');
  assert.equal(host.game.reveal.stage, 'guess');
  assert.equal(host.game.reveal.cards[0].authors, null);
  await send(host, 'shown');
  await send(restored, 'sync');
  assert.deepEqual(restored.game.reveal.cards.map(c => c.authors), [['Jucător 1'], null]);
  assert.ok(!JSON.stringify(restored.game).includes(story));
  t.mock.timers.tick(30_000);
  await send(host, 'sync');
  assert.equal(host.game.reveal.stage, 'guess');
  const guessing = { ...host };
  await send(host, 'next');
  await send(guessing, 'shown');
  await send(restored, 'sync');
  assert.equal(restored.game, null);
  await send(host, 'shown');
  await send(restored, 'sync');
  assert.deepEqual(restored.game.reveal.cards.at(-1).authors, ['Jucător 0']);
  t.mock.timers.tick(3000);
  await send(host, 'sync');
  assert.equal(host.game.reveal.cards[0].story, story);
  await send(restored, 'sync');
  assert.equal(restored.game, null);
  await send(host, 'shown');
  await send(phones[0], 'sync');
  assert.deepEqual(phones[0].game.reveal.cards.at(-1), host.game.reveal.cards[0]);
  const previous = { ...host };
  await send(host, 'next');
  await send(previous, 'next', null, 409);
  await send(phones[0], 'sync');
  assert.equal(phones[0].game, null);
  await send(host, 'shown');
  await send(phones[0], 'sync');
  for (const { name, score } of host.game.players) {
    assert.equal(score, name === 'Jucător 1' ? 1 : name === 'Jucător 2' ? 0 : 2);
  }
  assert.deepEqual(phones[0].game.players.map(p => [p.id, p.place, p.previousScore, p.score]),
    [[phones[0].game.me, 1, 0, 2]]);
  await send(phones[2], 'sync');
  assert.equal(me(phones[2]).place, 12);
  assert.deepEqual(phones[2].game.reveal.cards.at(-1), previous.game.reveal.cards[0]);
  assert.deepEqual(me(phones[0]).avatar, avatar);
  const replacement = await send(host, 'create');
  assert.notEqual(replacement.code, code);
  assert.equal(replacement.game.phase, 'lobby');
  assert.deepEqual(replacement.game.players, []);
  assert.deepEqual(replacement.game.sets, otherHost.game.sets);
  await send(phones[0], 'sync', null, 404);
  await send(host, 'sync');

  const restarted = createApp().listen(0, '127.0.0.1');
  t.after(() => restarted.close());
  await once(restarted, 'listening');
  const response = await fetch(`http://127.0.0.1:${restarted.address().port}/api`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'create' }),
  });
  assert.ok((await response.json()).game.sets.every(s => s.plays === 0));
});
