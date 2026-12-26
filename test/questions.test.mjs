import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const questions = JSON.parse(readFileSync(new URL('../questions.json', import.meta.url), 'utf8'));

function fold(text) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ');
}

function checkText(text, limit) {
  assert.equal(typeof text, 'string');
  assert.ok(text.length > 0 && text === text.trim(), `Empty or untrimmed: "${text}"`);
  assert.ok([...text].length <= limit, `More than ${limit} characters: "${text}"`);
}

test('the deck has ten distinct prompts and truths, including alternative spellings', () => {
  assert.ok(Array.isArray(questions));
  assert.equal(questions.length, 10);
  const prompts = questions.map(({ prompt }) => fold(prompt));
  const truths = questions.flatMap(({ answer, aliases }) => [answer, ...aliases].map(fold));
  assert.equal(new Set(prompts).size, prompts.length, 'Repeated prompt');
  assert.equal(new Set(truths).size, truths.length, 'Repeated answer or alias');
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
