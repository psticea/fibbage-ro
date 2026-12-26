import { readFileSync } from 'node:fs';

// One shared catalog per running server, never per room or per browser.
export function loadQuestionSets() {
  return Array.from({ length: 11 }, (_, index) => {
    const id = String(index + 1).padStart(2, '0');
    const questions = JSON.parse(readFileSync(new URL(`./${id}.json`, import.meta.url), 'utf8'));
    const size = index >= 5 && index < 10 ? 7 : 5;
    if (!Array.isArray(questions) || questions.length !== size) {
      throw new Error(`Setul ${id} trebuie să aibă ${size} întrebări.`);
    }
    return { id, questions, test: id === '11', plays: 0 };
  });
}
