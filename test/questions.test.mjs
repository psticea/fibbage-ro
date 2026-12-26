import assert from 'node:assert/strict';
import test from 'node:test';
import { act, createGame, join, tick, view } from '../game.mjs';
import { loadQuestionSets } from '../questions/index.mjs';

const sets = loadQuestionSets();
const questions = sets.flatMap(set => set.questions);

function fold(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ');
}

function checkText(text, limit) {
  assert.equal(typeof text, 'string');
  assert.ok(text.length > 0 && text === text.trim(), `Empty or untrimmed: "${text}"`);
  assert.ok([...text].length <= limit, `More than ${limit} characters: "${text}"`);
}

test('eleven numbered sets include a separate test game and 65 distinct prompts', () => {
  assert.deepEqual(sets.map(s => s.questions.length), [5, 5, 5, 5, 5, 7, 7, 7, 7, 7, 5]);
  assert.deepEqual(sets.filter(s => s.test).map(s => s.id), ['11']);
  assert.equal(questions.length, 65);
  const prompts = questions.map(({ prompt }) => fold(prompt));
  const truths = questions.flatMap(({ answer, aliases }) => [answer, ...aliases].map(fold));
  assert.equal(new Set(prompts).size, prompts.length, 'Repeated prompt');
  assert.equal(new Set(truths).size, truths.length, 'Repeated answer or alias');
});

function startWith(question) {
  const set = sets.find(s => s.questions.includes(question));
  const ordered = [question, ...set.questions.filter(q => q !== question)];
  const game = createGame([{ ...set, questions: ordered }], () => 0.999);
  join(game, 'p0', 'Ana');
  join(game, 'p1', 'Dan');
  for (const { id, avatar } of game.players) {
    act(game, id, { type: 'avatar', value: { ...avatar, ready: true } }, 0);
  }
  act(game, 'host', { type: 'start' }, 0);
  return game;
}

for (const [answer, equivalents, bluff] of [
  ['chiar blocul lor', ['Un bloc de locuințe', 'UN BLOC de LOCUINTE', 'un bloc', 'chiar blocul lor',
    'un bloc cu locatarii înăuntru', '„Un bloc cu locatarii inauntru!”'], 'o casă'],
  ['un elicopter', ['helicopter', 'elicopter', 'un elicopter', 'helicopterul', 'un helicopter',
    'helickopter', ' ( UN   HELICOPTER?! ) '], 'o machetă de elicopter'],
  ['un pinguin', ['pinguinul regal'], 'un pinguin imperial'],
  ['o muzicuță', ['o armonica de gura'], 'o armonică de mână'],
  ['stupi de albine', ['un stup cu albine'], 'faguri de miere'],
  ['sirop de arțar', ['sirop din sevă de arțar'], 'sevă de arțar'],
]) {
  test(`only equivalents of "${answer}" prompt a retry`, () => {
    const question = questions.find(q => q.answer === answer);
    assert.ok(question);
    const game = startWith(question);
    act(game, 'p1', { type: 'bluff', value: bluff }, 1);
    const before = view(game, 'p0');
    for (const value of equivalents) {
      assert.throws(() => act(game, 'p0', { type: 'bluff', value }, 2), /Ai ghicit/, value);
      assert.deepEqual(view(game, 'p0'), before);
    }
    tick(game, before.deadline);

    const ballot = view(game, 'host');
    assert.equal(ballot.phase, 'vote');
    const choices = ballot.options.map(o => o.text).filter(text => !question.decoys.includes(text));
    assert.deepEqual(choices.sort(), [answer, bluff].sort());
    assert.deepEqual(view(game, 'p0').options, ballot.options);
    assert.deepEqual(view(game, 'p1').options.filter(o => o.disabled).map(o => o.text), [bluff]);
  });
}

test('every prompt rejects its answer and aliases before accepting a different bluff', () => {
  for (const question of questions) {
    const game = startWith(question);
    for (const value of [question.answer, ...question.aliases]) {
      assert.throws(() => act(game, 'p0', { type: 'bluff', value }, 1), /Ai ghicit/, value);
    }
    act(game, 'p0', { type: 'bluff', value: question.decoys[0] }, 2);
    assert.equal(view(game, 'p0').submitted, true);
    assert.equal(view(game, 'host').count, 1);
  }
});

for (const [index, question] of questions.entries()) {
  test(`question ${index + 1}: ${question.prompt}`, () => {
    assert.deepEqual(Object.keys(question).sort(), ['aliases', 'answer', 'decoys', 'prompt', 'source', 'story']);
    const { prompt, answer, aliases, decoys, story, source } = question;
    checkText(prompt, 150);
    assert.match(prompt, /^[^_]*___[^_]*$/);
    checkText(story, 180);
    assert.equal(typeof source, 'string');
    const url = new URL(source);
    assert.equal(url.protocol, 'https:');
    assert.notEqual(url.pathname, '/');
    assert.ok(Array.isArray(aliases));
    assert.ok(Array.isArray(decoys));
    assert.equal(decoys.length, 3);
    const choices = [answer, ...aliases, ...decoys];
    for (const choice of choices) checkText(choice, 40);
    assert.equal(new Set(choices.map(fold)).size, choices.length, 'Duplicate choice or alias');
  });
}
