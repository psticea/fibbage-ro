// Each prompt has one blank: invent a convincing answer, then pick the truth.
// Reading what the family will believe matters: even two identical bluffs can both score.
// The room guesses who wrote the most convincing bluff. The host opens that slip, then the scores.
// With moderation on, the first phone can remove entries before approving the ballot.
import { animals, hats, glasses } from './public/avatars.js';

const durations = { bluff: 90_000, review: 60_000, vote: 60_000 };

function key(text) {
  return text.normalize('NFD').toLowerCase().replace(/[\p{M}\s]/gu, '');
}

function answerKey(text) {
  return key(text).replace(/^\p{P}+|\p{P}+$/gu, '');
}

function truthKeys(q) {
  return new Set([q.answer, ...q.aliases].map(answerKey));
}

function clean(value, limit, label) {
  const text = typeof value === 'string' ? value.normalize().trim().replace(/\s+/gu, ' ') : '';
  if (!key(text) || [...text].length > limit) {
    throw new Error(`${label} trebuie să aibă între 1 și ${limit} de caractere.`);
  }
  return text;
}

function shuffled(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function validQuestion(q) {
  const hasText = value => typeof value === 'string' && key(value).length > 0;
  if (!hasText(q?.prompt) || q.prompt.split('___').length !== 2 ||
      !hasText(q.answer) || !hasText(q.story) ||
      !Array.isArray(q.aliases) || !q.aliases.every(hasText) ||
      !Array.isArray(q.decoys) || q.decoys.length !== 3 || !q.decoys.every(hasText)) {
    return false;
  }
  const truths = truthKeys(q);
  const decoys = q.decoys.map(answerKey);
  return new Set(decoys).size === 3 && !decoys.some(text => truths.has(text));
}

function suggestSet(sets, previous) {
  return sets.filter(set => !set.test && set !== previous)
    .sort((a, b) => a.plays - b.plays)[0] ?? sets[0];
}

export function createGame(sets, random = Math.random) {
  if (!Array.isArray(sets) || !sets.length || typeof random !== 'function' ||
      sets.some(set => !Array.isArray(set?.questions) || ![5, 7].includes(set.questions.length) ||
        !set.questions.every(validQuestion))) {
    throw new Error('Fiecare set trebuie să aibă cinci sau șapte întrebări valide.');
  }
  return {
    sets, selected: suggestSet(sets), questions: [], random,
    phase: 'lobby', round: 0, players: [], moderation: false, deadline: null,
    responses: new Map(), options: [], ballot: 0, reveal: null,
  };
}

export function join(game, id, name) {
  if (game.phase !== 'lobby') throw new Error('Jocul a început deja.');
  if (game.players.length >= 12) throw new Error('Sunt deja 12 jucători.');
  if (typeof id !== 'string' || !id.trim() || id === 'host' || game.players.some(p => p.id === id)) {
    throw new Error('Identificatorul jucătorului nu este valid.');
  }
  const text = clean(name, 20, 'Numele');
  if (game.players.some(p => key(p.name) === key(text))) {
    throw new Error('Acest nume este deja folosit.');
  }
  const pick = choices => choices[Math.floor(game.random() * choices.length)];
  const unused = Object.keys(animals).filter(key => !game.players.some(p => p.avatar.character === key));
  const avatar = { character: pick(unused), hat: pick(Object.keys(hats)), glasses: pick(Object.keys(glasses)) };
  game.players.push({ id, name: text, score: 0, avatar, ready: false });
}

function question(game) {
  return game.questions[game.round - 1];
}

function enter(game, phase, now) {
  game.phase = phase;
  game.startedAt = now;
  game.deadline = durations[phase] ? now + durations[phase] : null;
  game.responses.clear();
}

function begin(game, now) {
  game.questions = shuffled(game.selected.questions, game.random);
  game.round = 0;
  for (const player of game.players) player.score = 0;
  startRound(game, now);
  game.selected.plays++;
}

function startRound(game, now) {
  game.round++;
  for (const player of game.players) player.previousScore = player.score;
  game.options = [];
  game.reveal = null;
  enter(game, 'bluff', now);
}

function startBallot(game, phase, bluffs, now) {
  const q = question(game);
  const options = [...bluffs, { kind: 'truth', text: q.answer, authors: [] }];
  // Each author loses exactly one choice, even when several wrote the same bluff.
  const minimum = bluffs.length ? 4 : 3;
  for (const text of game.decoys) {
    if (options.length >= minimum) break;
    if (!options.some(option => key(option.text) === key(text))) {
      options.push({ kind: 'bluff', text, authors: [] });
    }
  }
  // Both ballots hide submission order and use the same curated choices unless bluffs change.
  game.ballot++;
  game.options = shuffled(options, game.random).map((option, index) => ({
    ...option, id: `${game.ballot.toString(36)}-${index.toString(36)}`,
  }));
  enter(game, phase, now);
}

function closeBluffs(game, now) {
  const q = question(game);
  const bluffs = new Map();
  for (const [id, text] of game.responses) {
    const normalized = key(text);
    if (!bluffs.has(normalized)) bluffs.set(normalized, { kind: 'bluff', text, authors: [] });
    bluffs.get(normalized).authors.push(id);
  }
  // Prefer unused text even if a submitted copy of a curated decoy is later removed.
  game.decoys = shuffled(q.decoys, game.random).sort((a, b) =>
    Number(bluffs.has(key(a))) - Number(bluffs.has(key(b))));
  startBallot(game, game.moderation ? 'review' : 'vote', [...bluffs.values()], now);
}

function reveal(game) {
  const cards = game.options.map(option => ({ ...option, voters: [] }));
  for (const [voter, id] of game.responses) {
    cards.find(card => card.id === id).voters.push(voter);
  }
  // Stable ties use the already shuffled ballot, not submission order. Decoys never headline.
  const rank = card => card.authors.length ? card.voters.length : 0;
  game.options = cards.filter(card => card.kind === 'bluff' && card.voters.length)
    .sort((a, b) => rank(a) - rank(b));
  game.options.push(cards.find(card => card.kind === 'truth'));
  enter(game, 'reveal');
  showFrom(game, 0);
}

function showFrom(game, start) {
  const truth = game.options.length - 1;
  const spotlight = game.options[truth - 1]?.authors.length ? truth - 1 : truth;
  if (start < spotlight) {
    game.reveal = { stage: 'bluffs', start, end: Math.min(start + 3, spotlight) };
  } else {
    game.reveal = { stage: start === truth ? 'truth' : 'guess', start, end: start + 1 };
  }
}

// Start reading time only once the projection has actually displayed this group.
export function shown(game, now) {
  const scene = game.reveal;
  if (scene?.stage === 'bluffs') scene.advanceAt = now + 1400 + 800 * (scene.end - scene.start);
  if (scene?.stage === 'author') scene.advanceAt = now + 3000;
}

function next(game, now) {
  if (game.phase === 'scores') return startRound(game, now);
  if (game.phase !== 'reveal') throw new Error('Nu poți continua încă.');
  if (game.reveal.stage === 'guess') {
    game.reveal.stage = 'author';
    return;
  }
  if (game.reveal.stage !== 'truth') throw new Error('Dezvăluirea continuă automat.');
  for (const card of game.options) {
    for (const player of game.players) {
      if (card.kind === 'truth' && card.voters.includes(player.id)) player.score += 2;
      if (card.authors.includes(player.id)) player.score += card.voters.length;
    }
  }
  const finished = game.round === game.questions.length;
  enter(game, finished ? 'finished' : 'scores');
  if (finished) game.selected = suggestSet(game.sets, game.selected);
}

export function tick(game, now) {
  if (!Number.isFinite(now)) throw new Error('Ora jocului nu este validă.');
  if (game.reveal?.advanceAt <= now) {
    showFrom(game, game.reveal.end);
    return true;
  }
  if (game.deadline === null || now < game.deadline) return false;
  if (game.phase === 'bluff') closeBluffs(game, now);
  else if (game.phase === 'review') startBallot(game, 'vote', [], now);
  else if (game.phase === 'vote') reveal(game);
  return true;
}

function checkActor(game, actor) {
  if (actor !== 'host' && !game.players.some(p => p.id === actor)) {
    throw new Error('Jucător necunoscut.');
  }
}

export function act(game, actor, action, now) {
  checkActor(game, actor);
  if (tick(game, now)) throw new Error('Timpul a expirat.');
  const { type, value } = action ?? {};
  if (actor === 'host') {
    if (type === 'selectSet' && ['lobby', 'finished'].includes(game.phase)) {
      const selected = game.sets.find(set => set.id === value);
      if (!selected) throw new Error('Alege un set de întrebări din listă.');
      game.selected = selected;
      return;
    }
    if (type === 'moderation' && game.phase === 'lobby' && typeof value === 'boolean') {
      game.moderation = value;
      return;
    }
    if (type === 'start' && game.phase === 'lobby') {
      if (game.players.length < 2) throw new Error('Este nevoie de cel puțin doi jucători.');
      if (!game.players.every(p => p.ready)) throw new Error('Nu toți jucătorii sunt gata.');
      return begin(game, now);
    }
    if (type === 'extend' && game.deadline !== null) {
      game.deadline += 30_000;
      return;
    }
    if (type === 'next') return next(game, now);
    if (type === 'replay' && game.phase === 'finished') return begin(game, now);
  } else if (game.phase === 'lobby' && type === 'avatar') {
    const { character, hat, glasses: frames, ready } = value ?? {};
    const valid = (choices, key) => typeof key === 'string' && Object.hasOwn(choices, key);
    if (!valid(animals, character) || !valid(hats, hat) || !valid(glasses, frames) || typeof ready !== 'boolean') {
      throw new Error('Alege un personaj și accesorii din listă.');
    }
    const player = game.players.find(p => p.id === actor);
    player.avatar = { character, hat, glasses: frames };
    player.ready = ready;
    return;
  } else if (game.phase === 'review' && actor === game.players[0].id) {
    if (type === 'approve') {
      const approved = game.options.filter(option => option.authors.length);
      return startBallot(game, 'vote', approved, now);
    }
    if (type === 'remove') {
      const index = game.options.findIndex(option => option.id === value);
      if (index < 0) throw new Error('Răspunsul nu există.');
      game.options.splice(index, 1);
      return;
    }
  } else if ((type === 'bluff' || type === 'vote') && game.phase === type) {
    if (game.responses.has(actor)) throw new Error('Ai răspuns deja.');
    if (type === 'bluff') {
      const text = clean(value, 40, 'Răspunsul');
      if (truthKeys(question(game)).has(answerKey(text))) {
        throw new Error('Ai ghicit! Acum inventează alt răspuns.');
      }
      game.responses.set(actor, text);
      if (game.responses.size === game.players.length) closeBluffs(game, now);
    } else {
      const option = game.options.find(item => item.id === value);
      if (!option) throw new Error('Varianta nu există.');
      if (option.authors.includes(actor)) throw new Error('Nu poți vota propriul răspuns.');
      game.responses.set(actor, option.id);
      if (game.responses.size === game.players.length) reveal(game);
    }
    return;
  }
  throw new Error('Acțiunea nu este permisă acum.');
}

export function view(game, actor) {
  checkActor(game, actor);
  const me = actor === 'host' ? null : actor;
  const moderator = me === game.players[0]?.id;
  const voting = game.phase === 'vote';
  const showOptions = voting || (game.phase === 'review' && moderator);
  const scene = me || game.phase === 'reveal' ? game.reveal : null;
  const nameOf = id => game.players.find(p => p.id === id).name;
  const results = game.phase === 'scores' || game.phase === 'finished';
  const players = results && me ? game.players.filter(p => p.id === me) : game.players;
  const place = (field, score) => 1 + game.players.filter(p => p[field] > score).length;
  return {
    phase: game.phase, round: game.round, total: game.questions.length || game.selected.questions.length,
    ...(!me && ['lobby', 'finished'].includes(game.phase) && {
      selectedSet: game.selected.id,
      sets: game.sets.map(({ id, questions, test, plays }) => ({ id, total: questions.length, test, plays })),
    }),
    players: players.map(({ id, name, score, previousScore, avatar, ready }) => ({
      id, name, avatar: { ...avatar }, ready,
      ...((!me || id === me) && { score }),
      ...(results && { previousScore, place: place('score', score) }),
      ...(game.phase === 'scores' && !me && { previousPlace: place('previousScore', previousScore) }),
    })),
    me, moderator, moderation: game.moderation,
    prompt: game.round ? question(game).prompt : '', deadline: game.deadline,
    duration: game.deadline === null ? null : game.deadline - game.startedAt,
    submitted: game.responses.has(me), count: game.responses.size,
    options: showOptions ? game.options.map(({ id, text, authors }) => ({
      id, text, disabled: voting && authors.includes(me),
    })) : [],
    reveal: scene ? {
      stage: scene.stage,
      // Phones keep the already projected slips for anyone who missed a beat.
      cards: game.options.slice(me ? 0 : scene.start, scene.end).map(card => ({
        kind: card.kind, text: card.text,
        authors: scene.stage === 'guess' && card === game.options[scene.start] ? null : card.authors.map(nameOf),
        voters: card.voters.map(nameOf), story: card.kind === 'truth' ? question(game).story : '',
      })),
    } : null,
  };
}
