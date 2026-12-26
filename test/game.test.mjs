import assert from 'node:assert/strict';
import test from 'node:test';
import { act, createGame, join, shown, tick, view } from '../game.mjs';
import { animals, hats, glasses } from '../public/avatars.js';

const deck = Array.from({ length: 10 }, (_, i) => ({
  prompt: `Întrebarea ${i}: lipsește ___.`,
  answer: `Țara de foc ${i}`,
  aliases: [`Insula ${i}`],
  decoys: [`Ploaie ${i}`, `Gheață ${i}`, `Zăpadă ${i}`],
  story: `Povestea ${i}`,
  source: `Sursa ${i}`,
}));

function catalog() {
  return [
    { id: '01', questions: deck.slice(0, 5), test: false, plays: 0 },
    { id: '02', questions: deck.slice(5), test: false, plays: 0 },
  ];
}

function room(size, random = () => 0.999) {
  const game = createGame(catalog(), random);
  for (let i = 0; i < size; i++) join(game, `p${i}`, `Nume ${i}`);
  for (const player of game.players) ready(game, player);
  return game;
}

function ready(game, player) {
  act(game, player.id, { type: 'avatar', value: { ...player.avatar, ready: true } }, 0);
}

function host(game, type, now = 0, value) {
  act(game, 'host', { type, value }, now);
}

function submit(game, player, value, now = 0) {
  act(game, `p${player}`, { type: 'bluff', value }, now);
}

function vote(game, player, text, now = 0) {
  const id = view(game, `p${player}`).options.find(option => option.text === text).id;
  act(game, `p${player}`, { type: 'vote', value: id }, now);
}

const screen = game => view(game, 'host');
const card = game => screen(game).reveal.cards[0];
const scores = game => screen(game).players.map(p => p.score);

test('the laptop is not a player; the lobby accepts up to 12 distinct phone players', () => {
  const game = room(0);
  assert.deepEqual(screen(game), {
    phase: 'lobby', round: 0, total: 5, players: [], me: null, moderator: false,
    selectedSet: '01', sets: [
      { id: '01', total: 5, test: false, plays: 0 },
      { id: '02', total: 5, test: false, plays: 0 },
    ],
    moderation: false, prompt: '', deadline: null, duration: null, submitted: false,
    count: 0, options: [], reveal: null,
  });
  assert.throws(() => join(game, 'host', 'Ana'));
  assert.throws(() => join(game, '', 'Ana'));
  for (const invalid of ['', '   ', 1, null, 'a'.repeat(21)]) {
    assert.throws(() => join(game, 'p0', invalid));
  }
  join(game, 'p0', '  Ștefan  Ion  ');
  assert.equal(screen(game).players[0].name, 'Ștefan Ion');
  assert.equal(view(game, 'p0').moderator, true);
  assert.throws(() => join(game, 'p0', 'Ana'));
  assert.throws(() => join(game, 'p1', 'stefanION'));
  assert.throws(() => host(game, 'start'), /doi/);
  join(game, 'p1', 'a'.repeat(20));
  for (let i = 2; i < 12; i++) join(game, `p${i}`, `Jucător ${i}`);
  assert.throws(() => join(game, 'p12', 'Ana'), /12/);
  assert.throws(() => act(game, 'p0', { type: 'start' }, 0));
  assert.throws(() => host(game, 'moderation', 0, 'false'));
  assert.throws(() => host(game, 'next'));
  assert.throws(() => host(game, 'replay'));
  assert.equal(new Set(game.players.map(p => p.avatar.character)).size, 12);
  for (const player of game.players) ready(game, player);
  host(game, 'start');
  assert.throws(() => host(game, 'start'));
  assert.throws(() => host(game, 'moderation', 0, true));
  assert.throws(() => join(game, 'p12', 'Ana'), /început/);
  assert.throws(() => submit(game, 12, 'Ana'));
  assert.throws(() => host(game, 'bluff', 0, 'Ana'));
  assert.equal(screen(game).players.length, 12);
});

test('phones get random usable avatars and all must confirm, including after editing again', () => {
  const game = room(0, seeded(42));
  join(game, 'p0', 'Ana');
  join(game, 'p1', 'Dan');
  const [ana, dan] = screen(game).players;
  assert.equal(ana.ready, false);
  assert.ok(Object.hasOwn(animals, ana.avatar.character));
  assert.ok(Object.hasOwn(hats, ana.avatar.hat));
  assert.ok(Object.hasOwn(glasses, ana.avatar.glasses));
  assert.notDeepEqual(ana.avatar, room(1, seeded(89)).players[0].avatar);
  ready(game, dan);
  assert.throws(() => host(game, 'start'), /gata/);
  const avatar = { character: 'owl', hat: 'straw', glasses: 'heart' };
  const choose = changes => act(game, 'p0', { type: 'avatar', value: { ...avatar, ready: true, ...changes } }, 0);
  for (const invalid of [{ hat: 'heart' }, { glasses: 'straw' }, { character: 'constructor' },
    { glasses: ['sun'] }, { hat: null }, { ready: 'true' }]) {
    assert.throws(() => choose(invalid), /personaj/);
  }
  assert.throws(() => host(game, 'avatar', 0, { ...avatar, ready: true }));
  assert.deepEqual(screen(game).players[0], ana);
  choose();
  assert.deepEqual(screen(game).players[0], { ...ana, avatar, ready: true });
  choose({ ready: false });
  assert.throws(() => host(game, 'start'), /gata/);
  choose({ hat: 'none' });
  assert.deepEqual(view(game, 'p1').players[0].avatar, { ...avatar, hat: 'none' });
  host(game, 'start');
  assert.throws(() => choose({ glasses: 'none' }));
});

test('reject invalid decks that cannot supply distinct choices', () => {
  assert.throws(() => createGame([{ questions: deck.slice(1) }]));
  for (const decoys of [['a', 'b', 'Ă'], ['a', 'b', 'insula0'], ['a', 'b', '„Insula 0!”'], ['a', 'b']]) {
    assert.throws(() => createGame([{ questions: [{ ...deck[0], decoys }, ...deck.slice(1, 5)] }]));
  }
});

test('only the host picks a set; a seven-question game finishes on seven and can replay a test set', () => {
  const game = room(2);
  game.sets.push({ id: '06', questions: deck.slice(0, 7), test: false, plays: 0 },
    { id: '11', questions: deck.slice(5), test: true, plays: 0 });
  assert.throws(() => act(game, 'p0', { type: 'selectSet', value: '06' }, 0));
  assert.throws(() => host(game, 'selectSet', 0, '99'));
  host(game, 'selectSet', 0, '06');
  assert.equal(screen(game).total, 7);
  assert.equal(screen(game).sets[2].plays, 0);
  assert.equal(view(game, 'p1').sets, undefined);
  host(game, 'start');
  assert.throws(() => host(game, 'selectSet', 1, '11'));
  for (let i = 0; i < 7; i++) {
    assert.equal(screen(game).prompt, deck[i].prompt);
    assert.equal(view(game, 'p0').total, 7);
    for (const player of [0, 1]) submit(game, player, `Invenție ${player}`);
    for (const player of [0, 1]) vote(game, player, deck[i].answer);
    host(game, 'next');
    if (i < 6) host(game, 'next');
  }
  assert.equal(screen(game).phase, 'finished');
  assert.equal(screen(game).sets[2].plays, 1);
  assert.deepEqual(scores(game), [14, 14]);
  host(game, 'selectSet', 0, '11');
  assert.equal(screen(game).total, 7);
  host(game, 'replay');
  assert.equal(screen(game).total, 5);
  assert.equal(screen(game).prompt, deck[5].prompt);
  assert.deepEqual(scores(game), [0, 0]);
  assert.equal(game.sets[3].plays, 1);
});

test('correct guesses require a retry; all duplicate authors earn points only at scores', () => {
  const game = room(6);
  host(game, 'start', 100);
  const before = screen(game);
  assert.equal(before.phase, 'bluff');
  assert.equal(before.round, 1);
  assert.equal(before.deadline, 90_100);
  assert.equal(before.prompt, deck[0].prompt);
  for (const invalid of [' ', 'a'.repeat(41), null, 7]) {
    assert.throws(() => submit(game, 0, invalid, 101));
  }
  submit(game, 0, '  Șarpe  ', 101);
  assert.throws(() => submit(game, 0, 'Altceva', 102));
  assert.deepEqual(screen(game), { ...before, count: 1 });
  assert.equal(view(game, 'p0').submitted, true);
  assert.equal(view(game, 'p1').submitted, false);
  submit(game, 1, 'S\u0327a RPe', 102);
  assert.throws(() => submit(game, 2, ' „TARA   DE foc 0!” ', 103), /Ai ghicit/);
  assert.throws(() => submit(game, 3, ' insula0 ', 104), /Ai ghicit/);
  assert.deepEqual(screen(game), { ...before, count: 2 });
  assert.equal(view(game, 'p2').submitted, false);
  submit(game, 2, 'Nimic', 104);
  submit(game, 3, 'Nimic', 104);
  submit(game, 4, 'a'.repeat(40), 105);
  submit(game, 5, 'Nimic', 106);
  const ballot = screen(game);
  assert.equal(ballot.phase, 'vote');
  assert.equal(ballot.deadline, 60_106);
  assert.equal(ballot.count, 0);
  assert.equal(ballot.reveal, null);
  assert.deepEqual(ballot.options.map(o => o.text).sort(),
    ['Șarpe', deck[0].answer, 'a'.repeat(40), 'Nimic'].sort());
  for (const option of ballot.options) {
    assert.deepEqual(Object.keys(option).sort(), ['disabled', 'id', 'text']);
    assert.equal(option.disabled, false);
    assert.equal(typeof option.id, 'string');
  }
  for (const i of [0, 1]) {
    assert.deepEqual(view(game, `p${i}`).options.filter(o => o.disabled).map(o => o.text), ['Șarpe']);
    assert.throws(() => vote(game, i, 'Șarpe', 107), /propriul/);
  }
  for (const i of [2, 3]) {
    assert.deepEqual(view(game, `p${i}`).options.filter(o => o.disabled).map(o => o.text), ['Nimic']);
  }
  assert.throws(() => act(game, 'p0', { type: 'vote', value: 'invalid' }, 107));
  vote(game, 0, deck[0].answer, 108);
  assert.throws(() => vote(game, 0, 'Nimic', 108));
  assert.deepEqual(screen(game), { ...ballot, count: 1 });
  assert.equal(view(game, 'p0').submitted, true);
  vote(game, 1, deck[0].answer, 109);
  vote(game, 2, 'Șarpe', 110);
  vote(game, 3, 'Șarpe', 111);
  vote(game, 4, deck[0].answer, 112);
  vote(game, 5, deck[0].answer, 113);
  assert.equal(screen(game).phase, 'reveal');
  assert.equal(screen(game).deadline, null);
  assert.deepEqual(screen(game).options, []);
  assert.equal(screen(game).reveal.stage, 'guess');
  assert.equal(card(game).authors, null);
  assert.equal(view(game, 'p2').reveal.cards[0].authors, null);
  shown(game, 114);
  assert.equal(tick(game, 60_114), false);
  assert.throws(() => act(game, 'p0', { type: 'next' }, 60_115));
  host(game, 'next', 60_115);
  assert.deepEqual(card(game), {
    kind: 'bluff', text: 'Șarpe', authors: ['Nume 0', 'Nume 1'],
    voters: ['Nume 2', 'Nume 3'], story: '',
  });
  assert.deepEqual(scores(game), [0, 0, 0, 0, 0, 0]);
  assert.throws(() => host(game, 'next', 60_116));
  shown(game, 60_117);
  assert.equal(tick(game, 63_116), false);
  assert.equal(tick(game, 63_117), true);
  assert.deepEqual(card(game), {
    kind: 'truth', text: deck[0].answer, authors: [],
    voters: ['Nume 0', 'Nume 1', 'Nume 4', 'Nume 5'], story: deck[0].story,
  });
  assert.deepEqual(scores(game), [0, 0, 0, 0, 0, 0]);
  host(game, 'next', 63_118);
  assert.equal(screen(game).phase, 'scores');
  assert.equal(screen(game).reveal, null);
  assert.equal(view(game, 'p2').reveal.cards.length, 2);
  assert.deepEqual(scores(game), [4, 4, 0, 0, 2, 2]);
  host(game, 'next', 63_119);
  assert.equal(view(game, 'p2').reveal, null);
  assert.equal(screen(game).round, 2);
  assert.equal(screen(game).deadline, 153_119);
  assert.deepEqual(scores(game), [4, 4, 0, 0, 2, 2]);
});

test('extensions and exact deadlines pass missing responses, not future turns; picked decoys get cards', () => {
  const game = room(2);
  host(game, 'start');
  host(game, 'extend', 89_999);
  assert.equal(view(game, 'p1').duration, 120_000);
  submit(game, 0, 'gheata0', 90_001);
  tick(game, 119_999);
  assert.equal(screen(game).deadline, 120_000);
  assert.throws(() => submit(game, 1, 'Prea târziu', 120_000), /expirat/);
  const ballot = view(game, 'p0').options;
  assert.equal(ballot.length, 4);
  assert.equal(ballot.filter(o => o.disabled).length, 1);
  assert.ok(!ballot.some(o => o.text === 'Gheață 0'));
  assert.equal(screen(game).deadline, 180_000);
  assert.equal(screen(game).duration, 60_000);
  host(game, 'extend', 120_001);
  assert.equal(screen(game).duration, 90_000);
  vote(game, 1, 'Ploaie 0', 120_002);
  tick(game, 209_999);
  assert.equal(screen(game).phase, 'vote');
  tick(game, 210_000);
  assert.deepEqual(card(game), {
    kind: 'bluff', text: 'Ploaie 0', authors: [], voters: ['Nume 1'], story: '',
  });
  assert.throws(() => host(game, 'extend', 210_001));
  tick(game, 300_000);
  assert.equal(card(game).kind, 'bluff');
  shown(game, 300_001);
  tick(game, 303_001);
  assert.equal(card(game).kind, 'truth');
  assert.deepEqual(card(game).voters, []);
  host(game, 'next', 303_002);
  assert.deepEqual(scores(game), [0, 0]);
});

test('twelve tied bluffs play in batches, reserving the last in ballot order for guessing', () => {
  const game = room(12);
  host(game, 'start');
  const bluffs = game.players.map((_, i) => `Varianta ${i}`);
  bluffs.forEach((text, i) => submit(game, i, text));
  bluffs.forEach((_, i) => vote(game, i, bluffs[(i + 1) % 12]));
  let now = 0;
  for (let start = 0; start < 11; start += 3) {
    assert.equal(screen(game).reveal.stage, 'bluffs');
    assert.deepEqual(screen(game).reveal.cards.map(c => c.text), bluffs.slice(start, Math.min(11, start + 3)));
    assert.equal(tick(game, now += 10_000), false);
    shown(game, now);
    assert.equal(tick(game, now += 4000), true);
  }
  assert.equal(screen(game).reveal.stage, 'guess');
  assert.equal(card(game).text, bluffs[11]);
  host(game, 'next', ++now);
  shown(game, now);
  tick(game, now + 3000);
  assert.equal(card(game).kind, 'truth');
  assert.equal(view(game, 'p0').reveal.cards.length, 13);
});

test('a popular decoy cannot take the spotlight from a player', () => {
  const game = room(4);
  host(game, 'start');
  game.players.forEach((_, i) => submit(game, i, i ? 'Câinele' : 'Pisica'));
  game.players.forEach((_, i) => vote(game, i, i === 1 ? 'Pisica' : deck[0].decoys[0]));
  assert.deepEqual(card(game).authors, []);
  shown(game, 0);
  tick(game, 4000);
  assert.equal(screen(game).reveal.stage, 'guess');
  assert.equal(card(game).text, 'Pisica');
});

test('only the first phone reviews anonymous entries; removal and approval create a fresh ballot', () => {
  const game = room(4);
  host(game, 'moderation', 0, true);
  host(game, 'start');
  ['Secret', 'SECRET', 'Secret', 'Păstrat'].forEach((text, i) => submit(game, i, text));
  const review = view(game, 'p0');
  assert.equal(review.phase, 'review');
  assert.equal(review.deadline, 60_000);
  assert.deepEqual(review.options.map(o => o.text).sort(),
    ['Păstrat', 'Secret', deck[0].answer, deck[0].decoys[0]].sort());
  for (const option of review.options) {
    assert.deepEqual(option, { id: option.id, text: option.text, disabled: false });
  }
  const remove = { type: 'remove', value: review.options.find(o => o.text === 'Secret').id };
  for (const actor of ['host', 'p1', 'p2', 'p3']) {
    const state = view(game, actor);
    assert.deepEqual(state.options, []);
    assert.equal(state.moderator, false);
    assert.equal(JSON.stringify(state).includes('Secret'), false);
    assert.throws(() => act(game, actor, remove, 1));
    assert.throws(() => act(game, actor, { type: 'approve' }, 1));
  }
  act(game, 'p0', remove, 1);
  assert.throws(() => act(game, 'p0', remove, 2));
  assert.equal(view(game, 'p0').options.length, 3);
  const truth = review.options.find(o => o.text === deck[0].answer);
  act(game, 'p0', { type: 'remove', value: truth.id }, 2);
  assert.ok(!view(game, 'p0').options.some(o => o.text === truth.text));
  act(game, 'p0', { type: 'approve' }, 3);
  const ballot = screen(game);
  assert.equal(ballot.phase, 'vote');
  assert.equal(ballot.deadline, 60_003);
  assert.ok(!ballot.options.some(o => o.text === 'Secret' || review.options.some(r => r.id === o.id)));
  assert.ok(ballot.options.some(o => o.text === truth.text));
  assert.equal(view(game, 'p3').options.filter(o => !o.disabled).length, 3);
  assert.equal(view(game, 'p3').options.find(o => o.text === 'Păstrat').disabled, true);
  assert.equal(view(game, 'p0').options.some(o => o.disabled), false);
});

test('if everyone guesses correctly and times out, review and voting still work normally', () => {
  const game = room(2, seeded(42));
  host(game, 'moderation', 0, true);
  host(game, 'start');
  const q = deck.find(item => item.prompt === screen(game).prompt);
  assert.throws(() => submit(game, 0, q.answer), /Ai ghicit/);
  assert.throws(() => submit(game, 1, q.aliases[0], 89_999), /Ai ghicit/);
  assert.equal(screen(game).phase, 'bluff');
  assert.equal(screen(game).count, 0);
  assert.equal(tick(game, 90_000), true);
  const review = view(game, 'p0');
  assert.equal(review.phase, 'review');
  assert.equal(review.options.length, 3);
  assert.ok(review.options.some(o => o.text === q.answer));
  act(game, 'p0', { type: 'approve' }, 90_001);
  assert.deepEqual(screen(game).options.map(o => o.text).sort(), review.options.map(o => o.text).sort());
  vote(game, 0, q.answer, 90_002);
  vote(game, 1, q.answer, 90_003);
  assert.equal(card(game).kind, 'truth');
  host(game, 'next', 90_004);
  assert.deepEqual(scores(game), [2, 2]);
});

test('unapproved submissions never reach the wall after review expires', () => {
  const game = room(2);
  host(game, 'moderation', 0, true);
  host(game, 'start');
  submit(game, 1, 'Secret');
  tick(game, 90_000);
  assert.equal(screen(game).phase, 'review');
  tick(game, 150_000);
  assert.equal(screen(game).phase, 'vote');
  assert.equal(screen(game).options.length, 3);
  assert.ok(!JSON.stringify(screen(game)).includes('Secret'));
  tick(game, 210_000);
  assert.equal(card(game).kind, 'truth');
  assert.deepEqual(card(game).voters, []);
});

test('a removed guess matching a curated decoy stays out when other decoys suffice', () => {
  const game = room(2);
  host(game, 'moderation', 0, true);
  host(game, 'start');
  submit(game, 0, 'PLOAIE0');
  submit(game, 1, 'PLOAIE0');
  const guess = view(game, 'p0').options.find(o => o.text === 'PLOAIE0');
  act(game, 'p0', { type: 'remove', value: guess.id }, 1);
  act(game, 'p0', { type: 'approve' }, 2);
  assert.equal(screen(game).options.length, 3);
  assert.ok(!screen(game).options.some(o => o.text === deck[0].decoys[0]));
});

test('tied winners keep their avatars and replay defaults to a different regular set', () => {
  const game = room(2);
  const players = screen(game).players;
  host(game, 'start');
  for (let i = 0; i < 10; i++) {
    assert.equal(screen(game).round, i % 5 + 1);
    assert.equal(screen(game).prompt, deck[i].prompt);
    submit(game, 0, 'O invenție');
    submit(game, 1, 'Altă invenție');
    assert.equal(screen(game).options.length, 4);
    vote(game, 0, deck[i].answer);
    vote(game, 1, deck[i].answer);
    assert.equal(card(game).kind, 'truth');
    host(game, 'next');
    assert.deepEqual(view(game, 'p0').players.map(p => [p.place, p.previousScore, p.score]),
      [[1, (i % 5) * 2, (i % 5 + 1) * 2]]);
    if (i % 5 === 4) {
      assert.equal(screen(game).phase, 'finished');
      assert.equal(view(game, 'p0').phase, 'finished');
      assert.equal(screen(game).round, 5);
      assert.deepEqual(scores(game), [10, 10]);
      assert.throws(() => host(game, 'next'));
      host(game, 'replay');
      assert.deepEqual(screen(game).players, players);
      assert.equal(view(game, 'p0').me, 'p0');
    } else {
      assert.equal(screen(game).phase, 'scores');
      host(game, 'next');
    }
  }
  assert.equal(screen(game).prompt, deck[0].prompt);
});

function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

test('200 seeded games and replays: valid choices, shuffled truth, bounded reveals and scoring', () => {
  const firstPrompts = new Set();
  const positions = new Set();
  const reviewPositions = new Set();
  const totals = [0, 0, 0, 0];
  for (let seed = 1; seed <= 200; seed++) {
    const random = seeded(seed);
    const size = 4 + seed % 9;
    const game = room(size, random);
    const seen = new Set();
    let now = 0;
    host(game, 'moderation', now, seed % 2 === 0);
    for (const command of ['start', 'replay']) {
      host(game, command, now);
      firstPrompts.add(screen(game).prompt);
      const expected = Array(size).fill(0);
      let lastPlaces = Array(size).fill(1);
      for (let round = 1; round <= 5; round++) {
        const { prompt, players } = screen(game);
        const q = deck.find(item => item.prompt === prompt);
        assert.ok(!seen.has(prompt));
        seen.add(prompt);
        const submissions = players.map((_, i) =>
          i === 3 ? null : `Invenție ${Math.floor(random() * size)}`);
        submissions.forEach((text, i) => {
          if (text === null) assert.throws(() => submit(game, i, q.answer, ++now), /Ai ghicit/);
          else submit(game, i, text, ++now);
        });
        now = screen(game).deadline;
        assert.equal(tick(game, now), true);
        if (screen(game).phase === 'review') {
          const review = view(game, 'p0').options;
          reviewPositions.add(review.findIndex(o => o.text === q.answer));
          assert.ok(review.every(o => !o.disabled));
          act(game, 'p0', { type: 'approve' }, ++now);
          assert.deepEqual(screen(game).options.map(o => o.text).sort(), review.map(o => o.text).sort());
        }
        const ballot = screen(game);
        assert.equal(ballot.phase, 'vote');
        assert.equal(new Set(ballot.options.map(o => o.text)).size, ballot.options.length);
        positions.add(ballot.options.findIndex(o => o.text === q.answer));
        const picked = new Set();
        players.forEach(({ id }, i) => {
          const choices = view(game, id).options.filter(o => !o.disabled);
          assert.ok(choices.length >= 3);
          assert.ok(!choices.some(o => o.text === submissions[i]));
          // Compare an informed vote with first-choice, random and always-submitting-truth play.
          const pick = i === 0 ? q.answer : i === 1 ? choices[0].text
            : choices[Math.floor(random() * choices.length)].text;
          vote(game, i, pick, ++now);
          if (pick === q.answer) expected[i] += 2;
          else {
            picked.add(pick);
            submissions.forEach((text, author) => {
              if (text === pick) expected[author]++;
            });
          }
        });
        const humanPicks = [...picked].filter(text => submissions.includes(text));
        let actions = 0;
        while (screen(game).reveal.stage !== 'truth') {
          const { stage, cards } = screen(game).reveal;
          shown(game, ++now);
          if (stage === 'guess') {
            assert.equal(picked.size, 1);
            assert.ok(humanPicks.includes(cards[0].text));
            assert.equal(cards[0].authors, null);
            host(game, 'next', ++now);
            actions++;
          } else {
            for (const result of cards) {
              assert.equal(result.kind, 'bluff');
              assert.ok(picked.delete(result.text));
            }
            now += 4000;
            assert.equal(tick(game, now), true);
          }
        }
        assert.equal(actions, humanPicks.length ? 1 : 0);
        assert.equal(picked.size, 0);
        assert.equal(card(game).text, q.answer);
        host(game, 'next', ++now);
        assert.deepEqual(scores(game), expected);
        const standings = screen(game).players;
        assert.deepEqual(standings.map(p => p.previousScore), players.map(p => p.score));
        const ordered = expected.toSorted((a, b) => b - a);
        assert.deepEqual(standings.map(p => p.place), expected.map(score => ordered.indexOf(score) + 1));
        if (round < 5) assert.deepEqual(standings.map(p => p.previousPlace), lastPlaces);
        lastPlaces = standings.map(p => p.place);
        if (round < 5) host(game, 'next', ++now);
      }
      assert.equal(screen(game).phase, 'finished');
      totals.forEach((_, i) => { totals[i] += expected[i]; });
    }
    assert.equal(seen.size, 10);
  }
  assert.ok(firstPrompts.size > 1 && positions.size > 1 && reviewPositions.size > 1);
  assert.ok(totals[0] > 1.2 * Math.max(...totals.slice(1)));
});
