import { animals, hats, glasses, portrait, thumbnail } from './avatars.js';
import { bindSoundControl, soundScene, unlockSound } from './sound.js';

const screen = document.querySelector('#screen');
const notice = document.querySelector('#notice');
const error = document.querySelector('#error');
const exit = document.querySelector('#exit');
let send;
let busy;
let previous;
let timer;

function hostGesture(event) {
  if (screen.classList.contains('host') || event.target.closest('.create')) unlockSound();
}
document.addEventListener('click', hostGesture);
document.addEventListener('keydown', hostGesture);

function el(tag, className, ...children) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  node.append(...children);
  return node;
}

function art(name, alt = '') {
  const image = el('img', name);
  image.src = `/${name}.svg`;
  image.alt = alt;
  return image;
}

function button(label, action, style = '') {
  const control = el('button', style, label);
  control.type = action ? 'button' : 'submit';
  if (action) control.onclick = () => { if (!busy) action(); };
  return control;
}

function field(id, label, maxLength) {
  const input = el('input');
  input.id = input.name = id;
  input.required = true;
  input.maxLength = maxLength;
  input.autocomplete = 'off';
  input.pattern = '.*\\S.*';
  input.title = id === 'name' ? 'Scrie cum te cheamă.' : 'Scrie un răspuns.';
  input.oninvalid = () => input.setCustomValidity(input.title);
  input.addEventListener('input', () => input.setCustomValidity(''));
  return el('label', 'field', el('span', '', label), input);
}

function formFor(label, submit, ...fields) {
  const form = el('form', 'entry', ...fields, button(label, null, 'primary'));
  form.onsubmit = event => {
    event.preventDefault();
    if (!busy) submit(new FormData(form));
  };
  return form;
}

function home(code) {
  const room = field('code', 'Codul camerei', 4);
  const input = room.querySelector('input');
  input.value = code || '';
  input.autocapitalize = 'characters';
  input.spellcheck = false;
  input.pattern = '[a-zA-Z]{4}';
  input.title = 'Scrie cele patru litere de pe ecran.';
  input.placeholder = '4 litere';
  const name = field('name', 'Numele tău', 20);
  name.querySelector('input').autocomplete = 'nickname';
  const heading = el('h1', 'poster', art('logo', 'Vorba vine!'), art('swallow'));
  const join = formFor('Intră în joc', data => {
    send('join', { code: data.get('code').toUpperCase(), name: data.get('name').trim() });
  }, room, name);
  const create = button('Creează o cameră', () => send('create'), 'create');
  const host = el('div', 'setup', el('span', '', 'Pe laptop, pentru toată lumea'), create);
  return el('div', 'welcome', heading, el('div', 'paper ticket', join, host));
}

function roomButton(action) {
  const fresh = action === 'create';
  const change = action === 'switch';
  const label = fresh ? 'Joc nou' : change ? 'Schimbă camera' : 'Ieși din cameră';
  return button(label, () => {
    exit.querySelector('h2').textContent = fresh ? 'Începi un joc nou?' : change ? 'Schimbi camera?' : 'Ieși din cameră?';
    exit.querySelector('p').textContent = fresh
      ? 'Vei primi un cod nou. Toți jucătorii vor trebui să intre din nou.'
      : change ? 'Revii la ecranul de intrare. Ceilalți pot continua jocul.'
      : 'Camera se va închide pentru toți jucătorii.';
    const confirm = exit.querySelector('button[value]');
    confirm.value = action;
    confirm.textContent = fresh ? 'Creează o cameră nouă' : change ? 'Schimbă camera' : 'Ies din cameră';
    exit.returnValue = '';
    exit.showModal();
  }, 'link room-action');
}

exit.onclose = () => {
  if (['create', 'switch', 'leave'].includes(exit.returnValue) && !busy) send(exit.returnValue);
};

function avatarImage(avatar) {
  const image = el('span', 'avatar', portrait(avatar));
  image.setAttribute('role', 'img');
  image.setAttribute('aria-label', [animals[avatar.character], hats[avatar.hat], glasses[avatar.glasses]]
    .map(option => option.name).join(', '));
  return image;
}

const groups = [
  ['character', 'Personaj', animals],
  ['hat', 'Pălării', hats],
  ['glasses', 'Ochelari', glasses],
];

function picker() {
  const form = el('form', 'picker', el('div', 'preview'));
  for (const [key, title, choices] of groups) {
    const row = el('div', 'swatches');
    const legend = el('legend', '', title, el('span', 'selection'));
    for (const [id, { name }] of Object.entries(choices)) {
      const radio = el('input');
      radio.type = 'radio';
      radio.name = key;
      radio.value = id;
      radio.setAttribute('aria-label', name);
      const label = el('label', '', radio, thumbnail(choices, id));
      label.title = name;
      row.append(label);
    }
    form.append(el('fieldset', '', legend, row));
  }
  const toggle = button('Sunt gata!', null, 'primary');
  form.append(el('p', 'confirmation'), toggle);
  form.onchange = () => {
    const avatar = Object.fromEntries(new FormData(form));
    preview(form, avatar);
    send('avatar', { ...avatar, ready: false });
  };
  form.onsubmit = event => {
    event.preventDefault();
    if (!busy) send('avatar', { ...Object.fromEntries(new FormData(form)), ready: !form.classList.contains('ready') });
  };
  return form;
}

function preview(form, avatar) {
  const image = form.querySelector('.preview');
  const key = JSON.stringify(avatar);
  if (image.dataset.avatar === key) return;
  image.dataset.avatar = key;
  image.replaceChildren(avatarImage(avatar));
  for (const [key, , choices] of groups) {
    const radios = form.elements.namedItem(key);
    radios.value = avatar[key];
    radios[0].closest('fieldset').querySelector('.selection').textContent = `: ${choices[avatar[key]].name}`;
  }
}

function updatePicker(me) {
  const form = screen.querySelector('.picker');
  preview(form, me.avatar);
  if (form.classList.contains('ready') === me.ready) return;
  form.classList.toggle('ready', me.ready);
  const confirmation = me.ready ? 'Ești gata! Gazda dă startul de pe laptop.' : '';
  form.querySelector('.confirmation').textContent = confirmation;
  notice.textContent = confirmation;
  const toggle = form.querySelector('button');
  toggle.textContent = me.ready ? 'Schimbă avatarul' : 'Sunt gata!';
  toggle.classList.toggle('primary', !me.ready);
  if (me.ready && form.contains(document.activeElement)) toggle.focus();
  if (!me.ready && toggle === document.activeElement) form.querySelector('input:checked').focus();
}

function updateRoster(game) {
  const list = screen.querySelector('.names');
  const key = JSON.stringify(game.players);
  if (list.dataset.roster === key) return;
  list.dataset.roster = key;
  list.replaceChildren();
  for (const { id, name, avatar, ready } of game.players) {
    const row = el('li', id === game.me ? 'me' : '', avatarImage(avatar),
      el('span', '', name + (id === game.me ? ' (tu)' : '')),
      el('small', '', ready ? 'Gata' : 'Încă alege'));
    row.classList.toggle('ready', ready);
    list.append(row);
  }
}

function lobby(state, host) {
  const { game, code, joinUrl } = state;
  const people = el('section', 'people', el('h2', 'total'), el('ul', 'names'));
  people.querySelector('h2').setAttribute('aria-live', 'polite');
  if (!host) {
    const me = game.players.find(p => p.id === game.me);
    return el('div', 'waiting', el('h1', '', `Salut, ${me.name}!`),
      picker(),
      el('p', 'moderator-note'), people,
      el('p', 'rules', 'Inventează un răspuns credibil. Apoi ghicește adevărul dintre toate răspunsurile.'),
      points());
  }
  const qr = el('img', 'qr');
  qr.src = `/api/qr?code=${encodeURIComponent(code)}`;
  qr.alt = 'Cod QR pentru a intra în joc de pe telefon';
  const url = new URL(joinUrl);
  const invite = el('div', 'invite paper', qr,
    el('p', '', 'Sau intrați pe ', el('strong', '', url.host + url.pathname.replace(/\/$/, ''))),
    el('p', 'room', el('span', '', 'Codul camerei'), el('b', '', code)));
  const check = el('input');
  check.type = 'checkbox';
  check.id = 'moderation';
  check.onchange = () => {
    const enabled = check.checked;
    check.checked = !enabled;
    if (!busy) send('moderation', enabled);
  };
  const controls = el('div', 'controls',
    el('label', 'check', check, 'Verificare înainte de vot'),
    el('p', 'moderator-note'),
    button('Începe jocul', () => send('start'), 'primary start'), roomButton('leave'));
  return el('div', 'lobby-layout', invite, el('div', 'group',
    el('h1', '', lobbyTitle(game.players.length)), people, controls));
}

function lobbyTitle(size) {
  return size === 12 ? 'Suntem toți!' : 'Scanați codul cu telefonul';
}

function updateLobby(game) {
  const size = game.players.length;
  const ready = game.players.filter(p => p.ready).length;
  const total = screen.querySelector('.total');
  const label = `${size} din 12 jucători${size ? ` · ${ready} gata` : ''}`;
  if (total.textContent !== label) total.textContent = label;
  updateRoster(game);
  const check = screen.querySelector('#moderation');
  const note = screen.querySelector('.moderator-note');
  if (check) {
    const heading = screen.querySelector('.group h1');
    const title = lobbyTitle(size);
    if (heading.textContent !== title) heading.textContent = title;
    check.checked = game.moderation;
    screen.querySelector('.start').disabled = size < 2 || ready !== size;
    note.textContent = size
      ? `Doar ${game.players[0].name} poate verifica răspunsurile pe telefon.`
      : 'Ca să verifici răspunsurile în privat, intră primul de pe telefonul tău.';
    if (size < 2) note.append(' E nevoie de cel puțin 2 jucători.');
  } else {
    if (!busy) updatePicker(game.players.find(p => p.id === game.me));
    note.textContent = game.moderator && game.moderation
      ? 'Tu verifici răspunsurile înainte de vot, doar pe telefonul tău.' : '';
  }
}

function question(prompt, tag = 'h1') {
  const [before, after] = prompt.split('___');
  const blank = el('span', 'blank', el('span', 'sr', 'spațiu liber'));
  return el(tag, tag === 'h1' ? 'question' : 'context', before, blank, after);
}

function bluffForm() {
  const answer = field('bluff', 'Inventează un răspuns credibil', 40);
  const input = answer.querySelector('input');
  const feedback = el('p', 'bluff-feedback');
  feedback.id = 'bluff-feedback';
  feedback.setAttribute('role', 'status');
  input.setAttribute('aria-describedby', feedback.id);
  const letters = el('span', 'letters', '0/40');
  letters.setAttribute('aria-hidden', 'true');
  answer.append(el('span', 'sr', 'Maximum 40 de caractere.'));
  answer.firstChild.append(letters);
  function clearFeedback() {
    feedback.textContent = '';
    input.removeAttribute('aria-invalid');
  }
  input.oninput = () => {
    clearFeedback();
    letters.textContent = `${input.value.length}/40`;
  };
  input.autocapitalize = 'sentences';
  return formFor('Trimite răspunsul', async () => {
    clearFeedback();
    const message = await send('bluff', input.value.trim());
    if (!message || !input.isConnected) return;
    feedback.textContent = message;
    input.setAttribute('aria-invalid', 'true');
    input.focus();
    input.select();
    feedback.scrollIntoView({ block: 'nearest' });
  }, el('div', '', answer, feedback));
}

// Phone keyboards often capitalize the first word; don't single out the curated answer.
function answerLabel(text) {
  return text.charAt(0).toLocaleUpperCase('ro') + text.slice(1);
}

function choices(options, host) {
  const list = el('ol', 'choices');
  for (const [index, { id, text, disabled }] of options.entries()) {
    const answer = el('span', '', answerLabel(text));
    const number = el('span', 'number', `${index + 1}`);
    const choice = host ? el('li', 'choice', number) : button(number, () => send('vote', id), 'choice');
    if (!host) {
      choice.disabled = disabled;
      if (disabled) answer.append(el('small', '', 'Răspunsul tău'));
    }
    choice.append(answer);
    list.append(host ? choice : el('li', '', choice));
  }
  return list;
}

function review(options) {
  const list = el('ul', 'review-list');
  for (const { id, text } of options) {
    const remove = button('Elimină', () => send('remove', id), 'link');
    remove.setAttribute('aria-label', `Elimină: ${answerLabel(text)}`);
    const item = el('li', '', el('span', '', answerLabel(text)), remove);
    item.dataset.id = id;
    list.append(item);
  }
  return el('div', 'review-panel', el('p', '', 'Și adevărul e pe listă. Elimină doar răspunsurile nepotrivite.'), list,
    button('Aprobă și începe votul', () => send('approve'), 'primary'));
}

function updateReview(options) {
  const remaining = new Set(options.map(option => String(option.id)));
  for (const item of screen.querySelectorAll('.review-list li')) {
    if (remaining.has(item.dataset.id)) continue;
    if (item.contains(document.activeElement)) {
      const next = item.nextElementSibling || item.parentElement.nextElementSibling;
      (next.querySelector('button') || next).focus({ preventScroll: true });
    }
    item.remove();
    notice.textContent = 'Răspuns eliminat.';
  }
}

function timed(game, host, header) {
  const { phase, submitted, moderator, options, prompt } = game;
  const waiting = !host && submitted && phase !== 'review';
  const ballot = !host && phase === 'vote' && !submitted;
  const area = el('div', 'play');
  if (ballot) {
    const summary = el('summary', '', `Întrebarea ${game.round}/${game.total}`);
    const reminder = el('details', 'reminder', summary, question(prompt, 'p'));
    reminder.addEventListener('focusout', event => {
      if (!reminder.contains(event.relatedTarget)) reminder.open = false;
    });
    reminder.onkeydown = event => {
      if (event.key === 'Escape') {
        reminder.open = false;
        summary.focus({ preventScroll: true });
      }
    };
    header.append(reminder);
  } else {
    header.append(el('span', '', `Întrebarea ${game.round} din ${game.total}`));
    if (!waiting && phase !== 'vote') area.append(art('swallow'));
    area.append(question(prompt, waiting ? 'p' : 'h1'));
  }
  const clock = el('strong', 'clock');
  clock.setAttribute('role', 'timer');
  clock.setAttribute('aria-label', 'Timp rămas');
  header.append(clock);
  if (phase === 'review') {
    area.append(!host && moderator ? review(options)
      : el('p', 'message', 'Se verifică răspunsurile. Urmează votul.'));
  } else {
    const writing = phase === 'bluff';
    if (waiting) {
      area.append(art('swallow'), el('h1', 'message', writing ? 'Răspuns trimis!' : 'Vot înregistrat!'),
        el('p', '', writing ? 'Așteptăm să termine și ceilalți.' : 'Privește ecranul mare!'));
    } else if (writing) {
      area.append(host ? el('p', 'message', 'Inventați un răspuns pe telefon.') : bluffForm());
    } else {
      area.append(host ? el('h2', '', 'Alegeți adevărul pe telefon.') : el('h1', '', 'Care e adevărul?'),
        choices(options, host));
    }
    const progress = el('p', 'progress');
    progress.setAttribute('role', 'status');
    if (host) {
      const street = el('div', 'street');
      street.setAttribute('aria-hidden', 'true');
      for (const _ of game.players) street.append(el('span'));
      header.append(el('div', 'tally', street, progress));
    } else {
      area.append(progress);
    }
  }
  if (host) header.append(button('Mai dă 30 de secunde', () => send('extend'), 'extend'));
  return area;
}

function updateTimed(game) {
  const progress = screen.querySelector('.progress');
  if (progress) {
    const action = game.phase === 'vote' ? 'votat' : 'răspuns';
    const text = `${game.count} din ${game.players.length} ${game.count === 1 ? 'a' : 'au'} ${action}`;
    if (progress.textContent !== text) {
      progress.textContent = text;
      screen.querySelectorAll('.street span').forEach((house, i) => house.classList.toggle('lit', i < game.count));
    }
  }
  if (game.phase === 'review' && game.moderator) updateReview(game.options);
  const clock = screen.querySelector('.clock');
  clearInterval(timer);
  clock.hidden = !game.deadline;
  if (!game.deadline) return;
  function tick() {
    const seconds = Math.max(0, Math.ceil((game.deadline - Date.now()) / 1000));
    const time = `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
    if (clock.textContent === time) return;
    clock.textContent = time;
    if (game.duration) clock.style.setProperty('--remaining', Math.min(1, seconds * 1000 / game.duration));
    clock.classList.toggle('soon', seconds <= 10);
    if (seconds === 10) notice.textContent = 'Mai sunt 10 secunde.';
    if (!seconds) clearInterval(timer);
  }
  timer = setInterval(tick, 250);
  tick();
}

function votersText({ voters, kind }) {
  if (!voters.length) return 'Nimeni nu a ales acest răspuns.';
  return `${voters.length === 1 ? 'A' : 'Au'} ${kind === 'truth' ? 'ghicit' : 'ales'}: ${voters.join(', ')}`;
}

function authorText({ authors }) {
  if (!authors.length) return 'O invenție a jocului.';
  return `${authors.length === 1 ? 'Autor' : 'Autori'}: ${authors.join(', ')}`;
}

function bluffSummary(cards, players) {
  const labels = ['Invenția', 'Cine a inventat-o', 'Cine a ales-o', 'Voturi'];
  const headings = labels.map(label => {
    const cell = el('th', '', label);
    cell.scope = 'col';
    return cell;
  });
  const body = el('tbody');
  for (const { text, authors, voters } of cards) {
    const answer = el('th', '', answerLabel(text));
    answer.scope = 'row';
    const author = el('td', 'author');
    if (!authors.length) author.append('Jocul');
    for (const name of authors) {
      const player = players.find(p => p.name === name);
      const avatar = avatarImage(player.avatar);
      avatar.setAttribute('aria-hidden', 'true');
      author.append(el('span', 'writer', avatar, el('span', '', name)));
    }
    const chosenBy = el('td', 'chosen-by', voters.join(', '));
    const votes = el('td', 'votes', el('b', '', String(voters.length)));
    const row = el('tr', '', answer, author, chosenBy, votes);
    for (const cell of row.cells) cell.dataset.label = labels[cell.cellIndex];
    body.append(row);
  }
  const table = el('table', 'bluff-list paper', el('thead', '', el('tr', '', ...headings)), body);
  if (previous) table.classList.add('arriving');
  table.setAttribute('aria-labelledby', 'bluff-title');
  return table;
}

function recap() {
  return el('details', 'recap', el('summary', '', 'Răspunsurile dezvăluite'), el('ol'));
}

function updateRecap(game) {
  const list = screen.querySelector('.recap ol');
  if (!list) return;
  const cards = game.reveal.cards;
  const updates = [];
  for (const card of cards.slice(list.childElementCount)) {
    const truth = card.kind === 'truth';
    if (truth && game.phase === 'reveal') break;
    const label = `${truth ? 'Adevărul' : 'Invenție'}: ${answerLabel(card.text)}`;
    const detail = truth ? card.story : authorText(card);
    list.append(el('li', '', el('strong', '', label),
      el('p', '', votersText(card)), el('p', '', detail)));
    updates.push(`${label}. ${votersText(card)}. ${detail}`);
  }
  if (updates.length && game.phase === 'reveal' && game.reveal.stage !== 'truth') {
    notice.textContent = updates.join(' ');
  }
}

function reveal({ reveal: { stage, cards }, players, prompt, round, total }, host) {
  const content = el('div', `result scene-${stage}`);
  if (stage === 'truth') {
    const card = cards.at(-1);
    content.append(question(prompt, 'p'), el('div', 'slip truth', el('div', 'face paper', art('sunrise'),
      el('h1', '', 'Adevărul!', el('strong', '', answerLabel(card.text))),
      el('p', 'story', card.story), el('p', 'voters', votersText(card)))));
    if (host) {
      const label = round === total ? 'Vezi rezultatul final' : 'Vezi clasamentul';
      content.append(button(label, () => send('next'), 'primary'));
    } else if (cards.length > 1) content.append(recap());
  } else if (!host) {
    content.append(art('swallow'), el('h1', '', 'Privește ecranul mare!'), recap());
  } else {
    const title = el('h1', '', 'Invenții care au prins!');
    title.id = 'bluff-title';
    content.append(title, bluffSummary(cards, players),
      button('Arată adevărul', () => send('next'), 'primary'));
  }
  return content;
}

function points() {
  return el('p', 'points', '+2 puncte dacă ghicești adevărul. +1 punct pentru fiecare jucător păcălit.');
}

function finale(players) {
  const places = new Map();
  const list = el('ol', 'standings paper');
  for (const player of players) {
    const { place, name, score, avatar } = player;
    if (!places.has(place)) places.set(place, []);
    places.get(place).push(player);
    list.append(el('li', place === 1 ? 'first' : '', el('b', '', `${place}.`),
      avatarImage(avatar), el('span', '', name), el('strong', '', `${score} p.`)));
  }
  const winners = places.get(1);
  const title = winners.length === 1 ? `${winners[0].name} a câștigat!`
    : places.size === 1 ? 'Ați câștigat cu toții!' : 'Egalitate pe primul loc!';
  const heading = el('h1', '', el('span', 'award', art('champion'), title));
  const podium = el('div', 'podium');
  const stage = el('div', 'ceremony', heading, podium);
  heading.prepend(el('span', 'suspense', art('swallow'), 'Cine ia cupa?'));
  heading.setAttribute('aria-live', 'polite');
  if (winners.length === 1 && winners[0].name.length > 12) heading.className = 'long-name';

  // Count down only occupied places: a tie for first skips second, not third.
  const ranks = [...places.keys()].filter(rank => rank <= 3).reverse();
  for (const [beat, rank] of ranks.entries()) {
    const group = places.get(rank);
    const faces = el('div', 'faces', ...group.map(player => avatarImage(player.avatar)));
    faces.style.setProperty('--across', group.length > 6 ? Math.ceil(group.length / 2) : group.length);
    const names = group.map(player => player.name).join(', ');
    const label = group.length > 1 && names.length > 22
      ? el('span', '', `${group.length} jucători`, el('span', 'sr', `: ${names}`))
      : el('span', '', names);
    const step = el('div', `place place-${rank}`, faces,
      el('div', 'plinth', el('b', '', el('span', 'sr', 'Locul '), String(rank)), label));
    step.style.setProperty('--beat', rank === 1 ? 'var(--final-beat)' : `${.15 + beat * .8}s`);
    podium.append(step);
  }

  const replay = button('Încă un joc', () => send('replay'), 'primary');
  const sheet = el('div', 'final-scores', el('h2', '', 'Clasament'), list,
    el('div', 'encore', replay, roomButton('leave')));
  const result = el('div', 'results', stage, sheet);
  // Reconnecting to the final table or changing motion preferences must not start a second show.
  if (previous && matchMedia('(prefers-reduced-motion: no-preference)').matches) {
    result.classList.add('presenting');
    result.style.setProperty('--final-beat', `${.65 + (ranks.length - 1) * .8}s`);
    const settle = () => result.classList.remove('presenting');
    sheet.addEventListener('animationend', settle);
    sheet.addEventListener('animationcancel', settle);
  }
  return result;
}

function personalResult({ players: [player], phase }) {
  const { avatar, name, place, previousScore, score } = player;
  const final = phase === 'finished';
  const slip = el('div', 'personal paper', el('div', 'preview', avatarImage(avatar)),
    el('b', '', name), el('h1', '', `Locul ${place}`),
    el('div', 'tally-points',
      el('p', '', final ? 'Ultima rundă' : 'Runda asta', el('strong', 'gain', `+${score - previousScore}`)),
      el('p', '', 'Total', el('strong', '', `${score} p.`))));
  const result = el('div', 'results', slip);
  if (final) result.append(el('p', '', 'Gazda poate porni un nou joc de pe laptop.'));
  result.append(recap());
  return result;
}

function lead(players) {
  const leaders = players.filter(p => p.place === 1);
  if (leaders.length === players.length) return 'Toți la egalitate!';
  if (leaders.length > 1) return 'Egalitate pe primul loc!';
  if (leaders[0].previousPlace > 1) return 'Lider nou!';
  return `${leaders[0].name} conduce!`;
}

function roundScores(players, round) {
  const animate = previous && matchMedia('(prefers-reduced-motion: no-preference)').matches;
  // Stable sorts from join order keep ties exactly where the last board left them.
  const before = animate ? players.filter(p => p.previousPlace <= 6)
    .sort((a, b) => a.previousPlace - b.previousPlace) : [];
  const after = players.filter(p => p.place <= 6).sort((a, b) => a.place - b.place);
  const announcement = el('span', '', lead(players));
  const heading = el('h1', '', announcement);
  const list = el('ol', 'standings');
  list.style.setProperty('--rows', after.length);
  if (before.length > after.length) {
    list.classList.add('shortening');
    list.style.setProperty('--extra', before.length - after.length);
  }
  const sheet = el('div', 'score-sheet paper',
    el('div', 'score-labels', el('span', '', players.length > 6 ? 'Primele 6 locuri' : 'Jucători'),
      el('span', '', `Runda ${round}`), el('span', '', 'Total')), list);
  const next = button('Următoarea întrebare', () => send('next'), 'primary');
  const result = el('div', 'results', heading, sheet, next);
  for (const player of [...after, ...before.filter(p => p.place > 6)]) {
    const { place, previousPlace, name, avatar, score, previousScore } = player;
    const from = before.indexOf(player);
    const to = after.indexOf(player);
    const leaving = to === -1;
    const rank = el('b', '', el('span', '', `${leaving ? previousPlace : place}.`));
    const total = el('strong', '', el('span', '', `${leaving ? previousScore : score} p.`));
    const row = el('li', place === 1 ? 'first' : '', rank, avatarImage(avatar), el('span', '', name),
      el('span', score === previousScore ? 'gain zero' : 'gain', `+${score - previousScore}`), total);
    list.append(row);
    if (!animate) continue;
    row.style.gridRow = 1 + (leaving ? from : to);
    if (leaving) row.classList.add('leaving');
    else if (from === -1) row.classList.add('entering');
    else {
      row.style.setProperty('--shift', `${(from - to) * 100}%`);
      if (to < from) row.classList.add('climbing');
      rank.prepend(el('span', 'old', `${previousPlace}.`));
      total.prepend(el('span', 'old', `${previousScore} p.`));
    }
  }
  if (animate) {
    heading.prepend(el('span', 'old', round === 1 ? 'Prima rundă' : 'Clasament'));
    heading.setAttribute('aria-live', 'polite');
    next.disabled = true;
    result.classList.add('counting');
    const settle = () => {
      result.classList.remove('counting');
      result.querySelectorAll('.old, .leaving').forEach(node => node.remove());
      next.disabled = false;
    };
    announcement.addEventListener('animationend', settle);
    announcement.addEventListener('animationcancel', settle);
  }
  return result;
}

function scores(game, host) {
  if (!host) return personalResult(game);
  if (game.phase === 'finished') return finale([...game.players].sort((a, b) => a.place - b.place));
  return roundScores(game.players, game.round);
}

function setPicker(game) {
  const select = el('select');
  select.id = 'question-set';
  for (const { id } of game.sets) {
    const option = el('option');
    option.value = id;
    select.append(option);
  }
  select.onchange = () => send('selectSet', select.value);
  const label = game.phase === 'finished' ? 'Următorul set' : 'Set de întrebări';
  return el('label', 'set-picker', label, select);
}

function updateSetPicker(game) {
  const select = screen.querySelector('#question-set');
  select.disabled = busy;
  game.sets.forEach(({ id, total, test, plays }, i) => {
    const count = plays === 1 ? '1 joc' : `${plays} jocuri`;
    const label = `${id}${test ? ' (test)' : ''} · ${total} întrebări · ${count}`;
    if (select.options[i].text !== label) select.options[i].text = label;
  });
  if (!busy) select.value = game.selectedSet;
}

function page(state) {
  const { role, game, code } = state;
  if (role === 'home') return home(code);
  if (!game) return el('div', 'waiting', art('swallow'), el('h1', '', 'Privește ecranul mare!'), roomButton('switch'));
  const host = role === 'host';
  const header = el('header', '', host ? art('logo', 'Vorba vine!') : roomButton('switch'));
  if (host) {
    const sound = el('input');
    sound.type = 'checkbox';
    sound.id = 'sound';
    bindSoundControl(sound);
    header.append(roomButton('create'), el('label', 'check', sound, 'Sunet'));
  }
  if (game.sets) header.append(setPicker(game));
  if (game.phase === 'lobby') {
    if (!host) header.append(el('span', '', `Camera ${code}`));
    return el('div', 'stage', header, lobby(state, host));
  }
  let content;
  if (['bluff', 'vote', 'review'].includes(game.phase)) {
    header.className = 'timed';
    content = timed(game, host, header);
  } else {
    if (!game.sets) header.append(el('span', '', `Întrebarea ${game.round} din ${game.total}`));
    content = game.phase === 'reveal' ? reveal(game, host) : scores(game, host);
  }
  return el('div', 'stage', header, content);
}

export function render(state, dispatch) {
  send = dispatch;
  busy = state.busy;
  const { role, game, code } = state;
  const phase = game?.phase;
  // Keep live controls mounted during polling, submissions, and other players' turns.
  const scene = game?.reveal;
  const key = JSON.stringify([role, code, phase, game?.round, game?.submitted, scene?.stage]);
  if (previous !== key) {
    clearInterval(timer);
    notice.textContent = '';
    if (exit.open && phase !== 'reveal') exit.close();
    screen.className = `${role} ${phase || ''}`;
    screen.replaceChildren(page(state));
    const title = screen.querySelector('h1');
    title.tabIndex = -1;
    if (!exit.open && (previous || (role === 'home' && code))) {
      window.scrollTo(0, 0);
      (role === 'home' && code ? screen.querySelector('#name') : title).focus({ preventScroll: true });
    }
    if (game && ['bluff', 'vote', 'review'].includes(phase) && !game.submitted) {
      notice.textContent = screen.querySelector('.play label, .play h2, .review-panel p, .message')?.innerText || '';
    }
    soundScene(scene?.stage || phase, role === 'host' && screen.querySelector(
      '.lobby-layout, .play, .bluff-list, .truth, .scores .results, .award'), previous && !state.silent);
    previous = key;
  }
  if (game?.sets) updateSetPicker(game);
  if (phase === 'lobby') updateLobby(game);
  if (['bluff', 'vote', 'review'].includes(phase)) updateTimed(game);
  if (scene && role === 'player') updateRecap(game);
  if (error.textContent !== state.error) error.textContent = state.error;
  screen.setAttribute('aria-busy', String(busy));
  for (const control of screen.querySelectorAll('button, input:not(#sound)')) {
    if (busy) control.setAttribute('aria-disabled', 'true');
    else control.removeAttribute('aria-disabled');
    if (control.type === 'text') control.readOnly = busy;
  }
}
