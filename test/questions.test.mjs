import assert from 'node:assert/strict';
import test from 'node:test';
import { act, createGame, join, view } from '../game.mjs';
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

for (const [answer, equivalents, bluff] of [
  ['chiar blocul lor', ['Un bloc de locuințe', 'UN BLOC de LOCUINTE', 'un bloc', 'chiar blocul lor'], 'o casă'],
  ['un pinguin', ['pinguinul regal'], 'un pinguin imperial'],
  ['o muzicuță', ['o armonica de gura'], 'o armonică de mână'],
  ['stupi de albine', ['un stup cu albine'], 'faguri de miere'],
  ['sirop de arțar', ['sirop din sevă de arțar'], 'sevă de arțar'],
]) {
  test(`only equivalent answers merge silently into "${answer}"`, () => {
    const set = sets.find(s => s.questions.some(q => q.answer === answer));
    assert.ok(set);
    const question = set.questions.find(q => q.answer === answer);
    const ordered = [question, ...set.questions.filter(q => q !== question)];
    const game = createGame([{ ...set, questions: ordered }], () => 0.999);
    const entries = [...equivalents, bluff];
    entries.forEach((_, i) => join(game, `p${i}`, `Jucător ${i}`));
    for (const { id, avatar } of game.players) {
      act(game, id, { type: 'avatar', value: { ...avatar, ready: true } }, 0);
    }
    act(game, 'host', { type: 'start' }, 0);

    equivalents.forEach((value, i) => {
      act(game, `p${i}`, { type: 'bluff', value }, 1);
      const phone = view(game, `p${i}`);
      assert.equal(phone.submitted, true);
      assert.deepEqual(phone.options, []);
    });
    const author = `p${equivalents.length}`;
    act(game, author, { type: 'bluff', value: bluff }, 2);

    const ballot = view(game, 'host');
    assert.equal(ballot.phase, 'vote');
    const choices = ballot.options.map(o => o.text).filter(text => !question.decoys.includes(text));
    assert.deepEqual(choices.sort(), [answer, bluff].sort());
    equivalents.forEach((_, i) => assert.deepEqual(view(game, `p${i}`).options, ballot.options));
    assert.deepEqual(view(game, author).options.filter(o => o.disabled).map(o => o.text), [bluff]);
  });
}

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
