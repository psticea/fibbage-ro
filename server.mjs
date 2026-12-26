import { randomBytes, randomInt, randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { networkInterfaces } from 'node:os';
import { extname } from 'node:path';
import QRCode from 'qrcode';
import { act, createGame, join, shown, tick, view } from './game.mjs';
import { loadQuestionSets } from './questions/index.mjs';

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
};
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const idleLimit = 4 * 60 * 60 * 1000;

function createRoom(rooms, sets) {
  let code;
  do {
    code = Array.from({ length: 4 }, () => alphabet[randomInt(alphabet.length)]).join('');
  } while (rooms.has(code));
  const room = { code, game: createGame(sets), seats: new Map(), step: 0, shown: 0 };
  rooms.set(code, room);
  return room;
}

function fail(status, message) {
  throw Object.assign(new Error(message), { status });
}

async function readAction(req) {
  if (req.headers['content-type']?.split(';')[0] !== 'application/json') {
    fail(415, 'Cererea trebuie trimisă în format JSON.');
  }
  let raw = '';
  req.setEncoding('utf8');
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 2048) fail(413, 'Mesaj prea lung.');
  }
  let action;
  try {
    action = JSON.parse(raw);
  } catch {
    fail(400, 'Mesaj incomplet.');
  }
  if (typeof action?.type !== 'string') fail(400, 'Lipsește acțiunea.');
  return action;
}

function applyAction({ rooms, sets }, message, token, now) {
  const { type, value, step } = message;
  const code = String(message.code ?? '').trim().toUpperCase();
  const previous = rooms.get(code);
  const replace = type === 'create' && previous?.seats.get(token) === 'host';
  if (type === 'create' && !replace && rooms.size >= 100) fail(503, 'Prea multe camere. Încearcă mai târziu.');
  const room = type === 'create' ? createRoom(rooms, sets) : previous;
  if (replace) rooms.delete(code);
  if (!room) fail(404, 'Camera nu există sau a expirat. Verifică din nou codul.');
  const { game, seats } = room;
  let actor = seats.get(token);
  let ticket;
  if (type === 'create' || type === 'join') {
    actor = type === 'create' ? 'host' : randomUUID();
    if (type === 'join') {
      if (typeof value !== 'string') fail(400, 'Scrie un nume.');
      join(game, actor, value);
    }
    ticket = randomBytes(24).toString('base64url');
    seats.set(ticket, actor);
  }
  if (!actor) fail(401, 'Intră din nou în cameră.');
  room.lastSeen = now;
  if (tick(game, now)) room.step++;

  if (type === 'leave') {
    if (!['lobby', 'finished'].includes(game.phase)) fail(409, 'Jocul a început deja.');
    if (actor === 'host') rooms.delete(code);
    else {
      seats.delete(token);
      if (game.phase === 'lobby') game.players = game.players.filter(p => p.id !== actor);
    }
    return { left: true };
  } else if (type === 'shown') {
    if (actor !== 'host') fail(403, 'Doar gazda controlează proiecția.');
    if (step === room.step && room.shown !== step) {
      room.shown = step;
      shown(game, now);
    }
  } else if (!['create', 'join', 'sync'].includes(type)) {
    if (step !== room.step) fail(409, 'Etapa s-a schimbat. Urmează indicațiile de pe ecran.');
    if (type === 'replay' && actor === 'host' && game.phase === 'finished') {
      // Keep the final standings intact until the next game starts.
      const remaining = new Set(seats.values());
      const players = game.players.filter(p => remaining.has(p.id));
      if (players.length < 2) fail(409, 'Au rămas prea puțini jucători. Creează o cameră nouă.');
      game.players = players;
    }
    const before = game.phase;
    act(game, actor, { type, value }, now);
    if (game.phase !== before || type === 'next') room.step++;
  }

  // The last vote can trigger the reveal on a phone before the laptop has polled.
  const waiting = ['reveal', 'scores', 'finished'].includes(game.phase) && room.shown !== room.step;
  return {
    code: room.code, role: actor === 'host' ? 'host' : 'player', ticket, step: room.step, now,
    needsDisplay: waiting && actor === 'host',
    game: waiting && actor !== 'host' ? null : view(game, actor),
  };
}

export function createApp() {
  const rooms = new Map();
  const sets = loadQuestionSets();
  const server = createServer(async (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; frame-ancestors 'none'");
    const json = (status, data) => {
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url, 'http://localhost');
      if (req.method === 'POST' && url.pathname === '/api') {
        const message = await readAction(req);
        const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
        let result;
        try {
          result = applyAction({ rooms, sets }, message, token, Date.now());
        } catch (error) {
          if (error.constructor === Error && !error.status) fail(400, error.message);
          throw error;
        }
        return json(200, result);
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') fail(405, 'Metodă neacceptată.');
      if (url.pathname === '/health') return json(200, { status: 'ok' });
      if (url.pathname === '/api/qr') {
        const code = url.searchParams.get('code');
        if (!rooms.has(code)) fail(404, 'Camera nu există.');
        const https = process.env.WEBSITE_HOSTNAME || req.headers['x-forwarded-proto'] === 'https';
        const link = `${https ? 'https' : 'http'}://${req.headers.host}/?code=${code}`;
        const png = await QRCode.toBuffer(link, { width: 360, margin: 4 });
        res.writeHead(200, { 'Content-Type': 'image/png' });
        return res.end(png);
      }
      const path = url.pathname === '/' ? '/index.html' : url.pathname;
      const contentType = mime[extname(path)];
      if (!contentType || !/^\/[\w.-]+$/.test(path)) fail(404, 'Pagina nu există.');
      const data = await readFile(new URL(`./public${path}`, import.meta.url));
      res.writeHead(200, { 'Content-Type': contentType });
      res.end(data);
    } catch (error) {
      if (error.code === 'ENOENT') return json(404, { error: 'Pagina nu există.' });
      if (error.status) return json(error.status, { error: error.message });
      console.error(error);
      json(500, { error: 'Jocul a întâmpinat o problemă. Încearcă din nou.' });
    }
  });
  const cleanup = setInterval(() => {
    for (const [code, room] of rooms) {
      if (Date.now() - room.lastSeen > idleLimit) rooms.delete(code);
    }
  }, 60_000).unref();
  server.on('close', () => clearInterval(cleanup));
  return server;
}

if (import.meta.main) {
  const server = createApp();
  server.listen(Number(process.env.PORT ?? 3000), '0.0.0.0', () => {
    const { port } = server.address();
    console.log(`Vorba vine! http://localhost:${port}`);
    if (!process.env.WEBSITE_HOSTNAME) {
      for (const address of Object.values(networkInterfaces()).flat()) {
        if (address.family === 'IPv4' && !address.internal) {
          console.log(`Wi-Fi: http://${address.address}:${port}`);
        }
      }
    }
  });
}
