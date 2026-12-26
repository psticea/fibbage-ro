import { render } from './ui.js';

const key = 'vorba-vine.room';
const invite = new URLSearchParams(location.search).get('code')?.trim().toUpperCase() || '';
const state = { role: 'home', code: invite, game: null, error: '', busy: false, joinUrl: '' };
let session;
let step;
let timer;
let polling;
let lastView;
let reconnecting = false;
let savingAvatar = false;
let queuedAction;

function draw(silent = false) {
  render({ ...state, silent }, send);
}

function save(room) {
  session = room;
  try {
    if (room) localStorage.setItem(key, JSON.stringify(room));
    else localStorage.removeItem(key);
  } catch {
    state.error = 'Browserul nu poate salva locul în joc. Nu închide pagina.';
  }
}

function leave() {
  save(null);
  history.replaceState(null, '', '/');
  lastView = null;
  step = undefined;
  Object.assign(state, { role: 'home', code: '', game: null, joinUrl: '' });
}

async function request(type, value, signal) {
  const joining = type === 'join';
  const headers = { 'Content-Type': 'application/json' };
  if (session) headers.Authorization = `Bearer ${session.ticket}`;
  const response = await fetch('/api', {
    method: 'POST', headers, signal,
    body: JSON.stringify({
      type, step, code: joining ? value.code : session?.code,
      value: joining ? value.name : value,
    }),
  });
  const data = await response.json();
  if (signal.aborted) return;
  if (data.left) return leave();
  if (!response.ok) {
    // Keep validation feedback with the active form, independent of room snapshots.
    if (type === 'bluff' && response.status === 400) return data;
    if (response.status >= 500 && session) throw new Error(data.error);
    if (session && [401, 404].includes(response.status)) leave();
    state.error = data.error;
    return;
  }
  step = data.step;
  if (reconnecting) {
    reconnecting = false;
    state.error = '';
  }
  if (!data.game) {
    // Retire the ballot immediately, even on the last vote or a missed deadline.
    // Between reveals leave the last acknowledged slip available to read.
    if (!state.game?.reveal) {
      lastView = null;
      state.game = null;
      state.role = data.role;
    }
    return;
  }
  const snapshot = JSON.stringify(data.game);
  if (snapshot !== lastView || state.code !== data.code) {
    state.error = '';
    lastView = snapshot;
    if (data.game.deadline) data.game.deadline += Date.now() - data.now;
    state.game = data.game;
    state.role = data.role;
    state.code = data.code;
    state.joinUrl = `${location.origin}/?code=${data.code}`;
  }
  if (data.ticket) {
    save({ ticket: data.ticket, code: data.code });
    history.replaceState(null, '', '/');
  }
  return data;
}

async function acknowledgeProjection(controller) {
  // A phone with reduced motion must not reveal the author before the paper unfolds.
  await new Promise(requestAnimationFrame);
  const panel = document.querySelector('#screen .result, #screen .results');
  const animations = panel?.getAnimations?.({ subtree: true }) ?? [];
  await Promise.allSettled(animations
    .filter(animation => Number.isFinite(animation.effect?.getComputedTiming().endTime))
    .map(animation => animation.finished));
  await new Promise(requestAnimationFrame);
  if (controller === polling) send('shown');
}

async function send(type, value) {
  if (state.busy) return;
  // Keep the picker responsive. Each change (including Ready) carries all three choices.
  if (savingAvatar) {
    queuedAction = { type, value };
    return;
  }
  clearTimeout(timer);
  polling?.abort();
  if (type === 'switch') {
    if (!reconnecting && ['lobby', 'finished'].includes(state.game?.phase)) {
      type = 'leave';
    } else {
      // Leave the current round intact for the others, even if this device is offline.
      polling = null;
      reconnecting = false;
      state.error = '';
      leave();
      draw();
      return;
    }
  }
  const controller = new AbortController();
  polling = controller;
  const sync = type === 'sync' || type === 'shown';
  const recovering = reconnecting;
  const previous = lastView;
  const error = state.error;
  savingAvatar = type === 'avatar' && !value.ready;
  if (!sync && !savingAvatar) {
    state.busy = true;
    state.error = '';
    draw();
  }
  let result;
  const timeout = setTimeout(() => controller.abort('timeout'), 8000);
  try {
    result = await request(type, value, controller.signal);
    return result?.error;
  } catch (reason) {
    if (controller !== polling) return;
    reconnecting = Boolean(session);
    state.error = reconnecting
      ? 'Legătura s-a întrerupt. Încercăm din nou…'
      : 'Nu putem contacta jocul. Verifică internetul și încearcă din nou.';
    console.warn(state.error, reason);
  } finally {
    clearTimeout(timeout);
    if (controller === polling) {
      state.busy = false;
      savingAvatar = false;
      if (queuedAction) {
        const next = queuedAction;
        queuedAction = null;
        if (state.game?.phase === 'lobby') return send(next.type, next.value);
      }
      if (!sync || previous !== lastView || error !== state.error || !state.game) draw(recovering);
      if (result?.needsDisplay) acknowledgeProjection(controller);
      else if (session) timer = setTimeout(() => send('sync'), 750);
    }
  }
}

try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved?.ticket && (!invite || saved.code === invite)) session = saved;
} catch {
  state.error = 'Nu am putut recupera locul. Intră din nou în joc.';
}
if (session) send('sync');
else draw();
