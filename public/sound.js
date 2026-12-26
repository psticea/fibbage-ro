import { createMusic } from './music.js';

// Offset (ms), pitch (Hz), length (ms), optional landing pitch for the swallow.
const cues = {
  lobby:    [[0, 440, 240], [108, 587, 145, 740]],
  bluff:    [[0, 294, 250], [95, 370, 270]],
  review:   [[0, 330, 210], [80, 247, 200]],
  vote:     [[0, 370, 230], [110, 494, 310]],
  bluffs:   [[0, 294, 180]],
  truth:    [[0, 294, 400], [96, 440, 370], [195, 587, 420]],
  scores:   [[0, 440, 240], [115, 294, 320]],
  finished: [[0, 294, 320], [92, 370, 300], [184, 440, 340], [310, 587, 480], [345, 740, 360]],
};

// One short mono buffer per scene, so stopping it also cancels every later note.
function synthesize(name) {
  const notes = cues[name];
  const rate = context.sampleRate;
  const length = Math.max(...notes.map(([at, , duration]) => at + duration));
  const buffer = context.createBuffer(1, Math.ceil(length * rate / 1000), rate);
  const samples = buffer.getChannelData(0);
  for (const [at, pitch, duration, end] of notes) {
    const offset = Math.floor(at * rate / 1000);
    const count = Math.floor(duration * rate / 1000);
    for (let i = 0; i < count; i++) {
      const t = i / rate;
      const progress = i / count;
      const phase = 2 * Math.PI * t * pitch;
      if (end) {
        const glide = Math.PI * t * (end - pitch) * progress;
        samples[offset + i] += .034 * Math.sin(Math.PI * progress) ** 2 * Math.sin(phase + glide);
      } else {
        // A soft mallet attack and a quickly fading wooden overtone.
        const envelope = Math.min(1, t / .008) * (1 - progress) ** 3;
        const wood = Math.sin(phase) + .18 * Math.sin(4.02 * phase) * Math.exp(-65 * t);
        samples[offset + i] += .078 * envelope * wood;
      }
    }
  }
  if (name === 'bluffs') {
    // A little filtered rustle as the paper lands or opens.
    let rustle = 0;
    const count = Math.floor(rate * .12);
    for (let i = 0; i < count; i++) {
      rustle += .26 * (Math.random() * 2 - 1 - rustle);
      samples[i] += .017 * rustle * Math.sin(Math.PI * i / count) ** 2;
    }
  }
  return buffer;
}

const preference = 'vorba-vine.muted';
let muted = false;
let away = false;
let context;
let music;
let scene;
let pendingCue;
let source;
let frame;
try {
  muted = localStorage.getItem(preference) === 'true';
} catch (error) {
  console.warn('Nu putem citi preferința pentru sunet.', error);
}

function enabled() {
  return !muted && !away && !document.hidden;
}

function stopCue() {
  pendingCue = false;
  source?.stop();
  source = null;
}

function syncMusic() {
  if (!scene || !enabled() || context?.state !== 'running') {
    music?.stop();
    return;
  }
  try {
    music ??= createMusic(context);
    music.play(scene);
  } catch (error) {
    console.warn('Nu putem reda muzica.', error);
  }
}

function pause() {
  stopCue();
  music?.stop();
}

function restore() {
  if (context) unlockSound();
}

document.addEventListener('visibilitychange', () => document.hidden ? pause() : restore());
window.addEventListener('pagehide', () => { away = true; pause(); });
window.addEventListener('pageshow', () => { away = false; restore(); });

export function unlockSound() {
  if (!enabled() || !window.AudioContext) return;
  try {
    if (!context) {
      context = new AudioContext();
      context.onstatechange = syncMusic;
    }
    if (context.state !== 'running') {
      context.resume().catch(error => console.warn('Sunet blocat de browser.', error));
    }
    syncMusic();
  } catch (error) {
    console.warn('Sunet indisponibil.', error);
  }
}

export function bindSoundControl(check) {
  check.checked = !muted;
  check.onchange = () => {
    muted = !check.checked;
    if (muted) pause();
    else unlockSound();
    try {
      localStorage.setItem(preference, String(muted));
    } catch (error) {
      console.warn('Preferința pentru sunet se aplică doar acum.', error);
    }
  };
}

export function soundScene(name, target, announce) {
  cancelAnimationFrame(frame);
  stopCue();
  if (!target) {
    scene = null;
    syncMusic();
    return;
  }
  pendingCue = Boolean(announce && enabled() && context);
  // Follow the visible scene, including ties and reduced motion, not a second clock.
  function whenVisible() {
    if (!target.isConnected) return;
    const style = getComputedStyle(target);
    if (style.visibility !== 'visible' || Number(style.opacity) === 0) {
      if (target.getAnimations().length) frame = requestAnimationFrame(whenVisible);
      return;
    }
    scene = name;
    syncMusic();
    if (!pendingCue || !enabled() || context.state !== 'running') return;
    try {
      const sound = context.createBufferSource();
      sound.buffer = synthesize(name);
      sound.connect(context.destination);
      sound.start();
      source = sound;
      music?.duck(sound.buffer.duration);
    } catch (error) {
      console.warn('Nu putem reda sunetul.', error);
    }
  }
  frame = requestAnimationFrame(whenVisible);
}
