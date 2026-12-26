// "Pe uliță" — a two-step in D, with a raised fourth on the way to A.
// Four swung eighths per bar. Lowercase goes up an octave; - holds, . rests.
// X is G# over E7, H is A# leading into B minor.
const pitch = {
  A: 57, B: 59, C: 61, D: 62, E: 64, F: 66, G: 67, X: 68,
  a: 69, H: 70, b: 71, c: 73, d: 74,
};
// Bass and three close strings, voiced to keep the accompaniment below the tune.
const chords = {
  D:  [38, 54, 57, 62], Bm: [35, 54, 59, 62], G:  [43, 55, 59, 62],
  A7: [45, 55, 57, 61], E7: [40, 56, 59, 62], Em: [40, 55, 59, 64],
  'F#7': [42, 52, 58, 61], A: [45, 52, 57, 61], 'F#m': [42, 54, 57, 61],
};
const verse = [
  ['D', 'F-aF'], ['E7', 'X-ab'], ['A7', 'a-GE'], ['D', 'F--A'],
  ['G', 'B-DE'], ['D', 'F-ED'], ['E7', 'B-EX'], ['A', 'a-..'],
  ['D', 'F-aF'], ['E7', 'X-ab'], ['A7', 'caGE'], ['Bm', 'F--D'],
  ['G', 'G-FD'], ['A7', 'E-DC'], ['D', 'D---'], ['D', '.AFa'],
];
const turn = [
  ['Bm', 'b-Fb'], ['F#7', 'H-cH'], ['Bm', 'b-dc'], ['Bm', 'b--F'],
  ['Em', 'G-bG'], ['Bm', 'F-DB'], ['F#7', 'C-EF'], ['Bm', 'D-..'],
  ['G', '.Bab'], ['D', 'a-FD'], ['Em', 'E-GB'], ['F#m', 'C--A'],
  ['G', 'B-DG'], ['D', 'F-aF'], ['E7', 'EXba'], ['A7', 'G-EC'],
];
const refrain = [
  ['D', 'd--c'], ['G', 'b-Gb'], ['D', 'a-FD'], ['A7', 'E-..'],
  ['D', '.Fad'], ['G', 'b-aG'], ['E7', 'X-ab'], ['A', 'c--a'],
  ['Bm', 'b-dF'], ['Em', 'G-bG'], ['D', 'F-aD'], ['G', 'B--D'],
  ['Em', 'EGFE'], ['A7', 'C-EA'], ['D', 'D---'], ['A7', '.CEG'],
];
const bridge = [
  ['G', 'B--D'], ['G', '.GbG'], ['F#m', 'a--F'], ['Bm', '.DFD'],
  ['Em', 'E-GB'], ['D', 'A-DF'], ['E7', 'E--X'], ['A7', 'a-GE'],
];
const score = [...verse, ...turn, ...refrain, ...bridge, ...refrain.slice(8)];
const beat = 60 / 106;
const steps = [0, .56, 1, 1.56, 2];

// The same band can play into an OfflineAudioContext for a listening preview.
export function createBand(context, output) {
  const wave = partials => context.createPeriodicWave(new Float32Array(partials.length), partials);
  const bass = wave([0, 1, .58, .26, .12]);
  const string = wave([0, 1, .48, .26, .11, .09, .05]);
  const pipe = wave([0, 1, .18, .28, .04, .07]);
  const mix = context.createGain();
  const reflection = context.createDelay();
  const wet = context.createGain();
  reflection.delayTime.value = .083;
  wet.gain.value = .14;
  mix.connect(output);
  mix.connect(reflection).connect(wet).connect(output);

  function note(voice, key, at, length, level) {
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.setPeriodicWave(voice);
    tone.frequency.value = 440 * 2 ** ((key - 69) / 12);
    const end = at + length;
    const gain = volume.gain;
    gain.setValueAtTime(0, at);
    if (voice === pipe) {
      // A small scoop and a breath at the end, not a continuous organ tone.
      tone.detune.setValueAtTime(-18, at);
      tone.detune.linearRampToValueAtTime(3, at + .055);
      tone.detune.linearRampToValueAtTime(-6, end);
      gain.linearRampToValueAtTime(level, at + .038);
      gain.exponentialRampToValueAtTime(level * .55, end - .07);
    } else {
      gain.linearRampToValueAtTime(level, at + .009);
      gain.exponentialRampToValueAtTime(level * .03, end - .025);
    }
    gain.linearRampToValueAtTime(0, end);
    tone.connect(volume).connect(mix);
    tone.start(at);
    tone.stop(end);
  }

  return function playBar(bar, at, scene) {
    const [chord, tune] = score[bar % score.length];
    const [root, low, mid, high] = chords[chord];
    const quiet = scene === 'bluff' || scene === 'review';
    const lift = ['bluffs', 'truth', 'scores', 'finished'].includes(scene);
    const plucked = quiet || scene === 'vote' || Math.floor(bar / 8) % 3 === 2;
    const time = i => at + steps[i] * beat;

    note(bass, root, at, .82, quiet ? .026 : .038);
    if (!quiet || bar % 2) note(bass, root + 7, time(2), .55, lift ? .03 : .021);
    if ((scene === 'vote' || lift) && bar % 4 === 3) {
      const [nextChord] = score[(bar + 1) % score.length];
      note(bass, chords[nextChord][0] - 1, time(3), .27, .022);
    }
    if (quiet || bar % 4 === 3) {
      note(string, bar % 2 ? high : mid, time(1), .68, .019);
      note(string, bar % 2 ? mid : high, time(2), .53, .017);
      if (!quiet || bar % 4 !== 1) note(string, low, time(3), .45, .016);
    } else {
      // Two lightly brushed upstrokes, with a travelling top string.
      for (const i of [1, 3]) {
        note(string, low, time(i), .42, .017);
        note(string, i === 1 ? mid : high, time(i) + .014, .48, .019);
        if (lift) note(string, i === 1 ? high : mid, time(i) + .025, .38, .014);
      }
    }
    for (let i = 0; i < 4; i++) {
      const key = pitch[tune[i]];
      if (!key) continue;
      let next = i + 1;
      while (tune[next] === '-') next++;
      const length = time(next) - time(i);
      const level = (quiet ? .024 : lift ? .04 : .034) * (i % 2 ? .82 : 1);
      if (plucked) {
        note(string, key, time(i), length + (scene === 'vote' ? .09 : .36), level * 1.4);
      } else {
        const grace = length > .5 && bar % 4 === 0 ? .074 : 0;
        if (grace) note(pipe, key + 2, time(i), .12, level * .55);
        note(pipe, key, time(i) + grace, length * .94 - grace, level);
      }
    }
    return time(4);
  };
}

export function createMusic(context) {
  let bar = 0;
  let next;
  let timer;
  let scene;
  let output;
  let playBar;

  function schedule() {
    const now = context.currentTime;
    // Web Audio owns the pulse. After a stalled tab, never rush through missed bars.
    if (next < now + .5) next = playBar(bar++, Math.max(next, now + .025), scene);
  }

  return {
    play(name) {
      scene = name;
      if (timer) return;
      output = context.createGain();
      output.connect(context.destination);
      playBar = createBand(context, output);
      next = context.currentTime;
      schedule();
      timer = setInterval(schedule, 120);
    },
    duck(duration) {
      const now = context.currentTime;
      output.gain.cancelScheduledValues(now);
      output.gain.setTargetAtTime(.45, now, .018);
      output.gain.setTargetAtTime(1, now + duration * .75, .15);
    },
    stop() {
      if (!timer) return;
      clearInterval(timer);
      timer = null;
      const fading = output;
      fading.gain.cancelScheduledValues(context.currentTime);
      fading.gain.setTargetAtTime(0, context.currentTime, .008);
      // Only this bar's finite notes remain. Never reconnect them on a quick unmute.
      setTimeout(() => fading.disconnect(), 60);
    },
  };
}
