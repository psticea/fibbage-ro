const screen = document.querySelector('#screen');
const notice = document.querySelector('#notice');
const error = document.querySelector('#error');
const exit = document.querySelector('#exit');
let send;
let busy;
let previous;
let timer;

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

function formFor(type, label, ...fields) {
  const form = el('form', 'entry', ...fields, button(label, null, 'primary'));
  form.onsubmit = event => {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(form);
    if (type === 'join') {
      send('join', { code: data.get('code').toUpperCase(), name: data.get('name').trim() });
    } else {
      send('bluff', data.get('bluff').trim());
    }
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
  const join = formFor('join', 'Intră în joc', room, name);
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

function roster(game) {
  const list = el('ul', 'names');
  for (const player of game.players) {
    list.append(el('li', player.id === game.me ? 'me' : '', player.name,
      player.id === game.me ? ' (tu)' : ''));
  }
  return list;
}

function lobby(state, host) {
  const { game, code, joinUrl } = state;
  const people = el('section', 'people', el('h2', 'total'), roster(game));
  people.querySelector('h2').setAttribute('aria-live', 'polite');
  if (!host) {
    const me = game.players.find(p => p.id === game.me);
    return el('div', 'waiting', el('h1', '', `Salut, ${me.name}!`),
      el('p', '', 'Gazda dă startul de pe laptop.'),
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
    el('h1', '', 'Scanați codul cu telefonul'), people, controls));
}

function updateLobby(game) {
  const size = game.players.length;
  const total = screen.querySelector('.total');
  const label = `${size} din 12 jucători`;
  if (total.textContent !== label) total.textContent = label;
  const names = screen.querySelector('.names');
  if (names.childElementCount !== size || [...names.children].some((item, i) =>
    item.textContent !== game.players[i].name + (game.players[i].id === game.me ? ' (tu)' : ''))) {
    names.replaceWith(roster(game));
  }
  const check = screen.querySelector('#moderation');
  const note = screen.querySelector('.moderator-note');
  if (check) {
    check.checked = game.moderation;
    screen.querySelector('.start').disabled = size < 2;
    note.textContent = size
      ? `Doar ${game.players[0].name} poate verifica răspunsurile pe telefon.`
      : 'Ca să verifici răspunsurile în privat, intră primul de pe telefonul tău.';
    if (size < 2) note.append(' E nevoie de cel puțin 2 jucători.');
  } else {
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
  const letters = el('span', 'letters', '0/40');
  letters.setAttribute('aria-hidden', 'true');
  answer.append(el('span', 'sr', 'Maximum 40 de caractere.'));
  answer.firstChild.append(letters);
  input.oninput = () => { letters.textContent = `${input.value.length}/40`; };
  input.autocapitalize = 'sentences';
  return formFor('bluff', 'Trimite răspunsul', answer);
}

// Phone keyboards often capitalize the first word; don't single out the curated answer.
function answerLabel(text) {
  return text.charAt(0).toLocaleUpperCase('ro') + text.slice(1);
}

function choices(options, host) {
  const list = el('ol', 'choices');
  for (const { id, text, disabled } of options) {
    if (host) {
      list.append(el('li', 'choice', answerLabel(text)));
    } else {
      const vote = button(answerLabel(text), () => send('vote', id), 'choice');
      vote.disabled = disabled;
      if (disabled) vote.append(el('small', '', 'Răspunsul tău'));
      list.append(el('li', '', vote));
    }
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

function timed(game, host) {
  const { phase, submitted, moderator, options, prompt } = game;
  const waiting = !host && submitted && phase !== 'review';
  const area = el('div', 'play', question(prompt, waiting ? 'p' : 'h1'));
  if (phase === 'review') {
    area.append(!host && moderator ? review(options)
      : el('p', 'message', 'Se verifică răspunsurile. Urmează votul.'));
  } else {
    const writing = phase === 'bluff';
    if (waiting) {
      area.append(art('swallow'), el('h1', 'message', writing ? 'Răspuns trimis!' : 'Vot înregistrat!'),
        el('p', '', 'Așteptăm să termine și ceilalți.'));
    } else if (writing) {
      area.append(host ? el('p', 'message', 'Inventați un răspuns pe telefon.') : bluffForm());
    } else {
      area.append(el('h2', '', host ? 'Alegeți adevărul pe telefon.' : 'Care e adevărul?'),
        choices(options, host));
    }
    const progress = el('p', 'progress');
    progress.setAttribute('role', 'status');
    area.append(progress);
  }
  if (host) area.append(button('Mai dă 30 de secunde', () => send('extend'), 'extend'));
  return area;
}

function updateTimed(game) {
  const progress = screen.querySelector('.progress');
  if (progress) {
    const action = game.phase === 'vote' ? 'votat' : 'răspuns';
    const text = `${game.count} din ${game.players.length} ${game.count === 1 ? 'a' : 'au'} ${action}`;
    if (progress.textContent !== text) progress.textContent = text;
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

function reveal({ card, prompt }, host) {
  const { kind, text, authors, voters, story } = card;
  const truth = kind === 'truth';
  const slip = el('div', `slip paper ${kind}`,
    el('h1', '', truth ? 'Adevărul!' : 'O invenție!', el('strong', '', answerLabel(text))));
  if (truth) {
    slip.append(el('p', 'story', story));
  } else {
    slip.append(el('p', '', authors.length
      ? `${authors.length === 1 ? 'Autor' : 'Autori'}: ${authors.join(', ')}`
      : 'Un răspuns inventat de joc.'));
  }
  slip.append(el('p', '', voters.length
    ? `${voters.length === 1 ? 'A' : 'Au'} ${truth ? 'ghicit' : 'ales acest răspuns'}: ${voters.join(', ')}`
    : 'Nimeni nu a ales acest răspuns.'));
  const content = el('div', 'result', question(prompt, 'p'), slip);
  if (host) content.append(button(truth ? 'Vezi clasamentul' : 'Mai departe', () => send('next'), 'primary'));
  return content;
}

function points() {
  return el('p', 'points', '+2 puncte dacă ghicești adevărul. +1 punct pentru fiecare jucător păcălit.');
}

function scores(game, host) {
  const final = game.phase === 'finished';
  const players = [...game.players].sort((a, b) => b.score - a.score);
  const winners = players.filter(p => p.score === players[0].score);
  const title = final ? (winners.length > 1 ? 'Egalitate pe primul loc!' : `${winners[0].name} a câștigat!`) : 'Clasament';
  const result = el('div', 'results', el('h1', '', title));
  if (final && winners.length > 1) result.append(el('p', 'winners', winners.map(p => p.name).join(', ')));
  const list = el('ol', 'standings');
  let place;
  players.forEach(({ id, name, score }, index) => {
    if (!index || players[index - 1].score !== score) place = index + 1;
    list.append(el('li', place === 1 ? 'first' : '', el('b', '', `${place}.`),
      el('span', '', name + (game.me === id ? ' (tu)' : '')), el('strong', '', `${score} p.`)));
  });
  result.append(list);
  if (!final) result.append(points());
  if (host) {
    const label = final ? 'Încă un joc' : game.round === game.total ? 'Vezi rezultatul final' : 'Următoarea întrebare';
    result.append(button(label, () => send(final ? 'replay' : 'next'), 'primary'));
  } else if (final) {
    result.append(el('p', '', 'Gazda poate porni un nou joc de pe laptop.'));
  }
  if (final && host) result.append(roomButton('leave'));
  return result;
}

function page(state) {
  const { role, game, code } = state;
  if (role === 'home') return home(code);
  if (!game) return el('div', 'waiting', el('h1', '', 'Se încarcă jocul…'), roomButton('switch'));
  const host = role === 'host';
  const header = el('header', '', host ? art('logo', 'Vorba vine!') : roomButton('switch'));
  if (host) header.append(roomButton('create'));
  if (game.phase === 'lobby') {
    header.append(el('span', '', host ? `${game.total} întrebări` : `Camera ${code}`));
    return el('div', 'stage', header, lobby(state, host));
  }
  const clock = el('strong', 'clock');
  clock.setAttribute('role', 'timer');
  clock.setAttribute('aria-label', 'Timp rămas');
  clock.hidden = true;
  header.append(el('span', '', `Întrebarea ${game.round} din ${game.total}`), clock);
  let content;
  switch (game.phase) {
    case 'scores':
    case 'finished': content = scores(game, host); break;
    case 'reveal': content = reveal(game, host); break;
    default: content = timed(game, host);
  }
  return el('div', 'stage', header, content);
}

export function render(state, dispatch) {
  send = dispatch;
  busy = state.busy;
  const { role, game, code } = state;
  const phase = game?.phase;
  // Keep live controls mounted during polling, submissions, and other players' turns.
  const key = JSON.stringify([role, code, phase, game?.round, game?.submitted, game?.card?.text]);
  if (previous !== key) {
    clearInterval(timer);
    notice.textContent = '';
    if (exit.open) exit.close();
    screen.className = `${role} ${phase || ''}`;
    screen.replaceChildren(page(state));
    const title = screen.querySelector('h1');
    title.tabIndex = -1;
    if (previous || (role === 'home' && code)) {
      window.scrollTo(0, 0);
      (role === 'home' && code ? screen.querySelector('#name') : title).focus({ preventScroll: true });
    }
    if (game && ['bluff', 'vote', 'review'].includes(phase) && !game.submitted) {
      notice.textContent = screen.querySelector('.play label, .play h2, .review-panel p, .message')?.innerText || '';
    }
    previous = key;
  }
  if (phase === 'lobby') updateLobby(game);
  if (['bluff', 'vote', 'review'].includes(phase)) updateTimed(game);
  if (error.textContent !== state.error) error.textContent = state.error;
  screen.setAttribute('aria-busy', String(busy));
  for (const control of screen.querySelectorAll('button, input')) {
    if (busy) control.setAttribute('aria-disabled', 'true');
    else control.removeAttribute('aria-disabled');
    if (control.type === 'text') control.readOnly = busy;
  }
}
