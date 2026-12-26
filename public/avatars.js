// All the paper cutouts share eye and brim positions so any pair of accessories fits.
const ink = '#102954';
const cream = '#fff9e6';
const gold = '#ffca35';
const red = '#f06043';
const blue = '#2453a1';
const pink = '#ff9c96';

function cut(d, fill = 'none', width = 4) {
  return `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${width}"/>`;
}

function oval(x, y, rx, ry, fill, width = 0) {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${ink}" stroke-width="${width}"/>`;
}

function pair(shape) {
  return `${shape}<g transform="translate(120 0) scale(-1 1)">${shape}</g>`;
}

const eyes = pair(oval(41, 64, 5, 7, ink) + oval(42, 61, 1.7, 2, cream));
const smile = cut('M60 87q-5 9-13 3m13-3q5 9 13 3', 'none', 3);
const nose = cut('M52 80q8-4 16 0-2 7-8 8-6-1-8-8Z', ink, 2);
const cheeks = pair(oval(30, 81, 8, 4, pink));
const beak = cut('M46 79Q60 67 74 79L60 93Z', gold, 3);

export const animals = {
  fox: {
    name: 'Vulpe',
    art: cut('M22 57 13 16Q32 19 43 36Q60 30 77 36Q94 19 107 16L98 57 112 77 67 107Q60 111 53 107L8 77Z', red)
      + pair(cut('M22 28 27 49 36 40Z', ink, 0) + cut('M13 76Q44 64 60 92V107Z', cream, 0))
      + nose + smile,
  },
  rabbit: {
    name: 'Iepure',
    art: cut('M26 53C6 14 27-15 44 37Q60 32 76 37C93-15 114 14 94 53Q122 106 60 109Q-2 106 26 53Z', cream)
      + pair(cut('M32 42Q16 5 29 19L38 39Z', pink, 0))
      + cheeks + cut('M54 90v9h12v-9', 'white', 2.5) + smile + cut('M54 81h12l-6 6Z', pink, 3),
  },
  cat: {
    name: 'Pisică',
    art: cut('M17 68 19 19 44 36Q60 31 76 36L102 19 103 68Q111 106 60 108Q9 106 17 68Z', gold)
      + pair(cut('M26 31 37 41 25 47Z', red, 0) + cut('M7 78 30 80M9 92 31 86', 'none', 3))
      + cut('M43 38 51 49 50 36 59 51 63 36 69 48 76 38', '#ce5527', 0) + nose + smile,
  },
  dog: {
    name: 'Cățel',
    art: cut('M19 70Q18 28 60 30Q102 28 101 70L96 94Q60 119 24 94Z', cream)
      + pair(cut('M37 34Q12 24 5 71Q4 98 23 82L31 52Z', '#ae633e'))
      + oval(79, 63, 16, 17, '#de9255')
      + cut('M59 88Q56 109 69 104Q78 102 73 90Z', pink, 3) + nose + smile,
  },
  bear: {
    name: 'Urs',
    art: pair(oval(28, 37, 18, 18, '#b96b40', 4) + oval(28, 37, 10, 10, ink))
      + cut('M16 78Q15 31 60 31Q105 31 104 78Q103 109 60 109Q17 109 16 78Z', '#cd8153')
      + oval(60, 87, 23, 18, '#ffe4a0') + nose + smile,
  },
  sheep: {
    name: 'Oaie',
    art: pair(cut('M32 51Q-1 39 6 67Q10 80 29 70Z', '#909cb4'))
      + cut('M28 46Q60 33 92 46L91 76Q88 110 60 110Q32 110 29 76Z', '#b9c4da')
      + cut('M17 47Q7 32 26 27Q27 12 46 18Q60 3 74 18Q93 12 94 27Q113 32 103 47Q95 56 83 48Q70 57 60 48Q50 57 37 48Q25 56 17 47Z', cream)
      + oval(60, 87, 21, 14, cream) + nose + smile,
  },
  cow: {
    name: 'Văcuță',
    art: pair(cut('M36 40Q18 41 15 15Q26 26 42 24Z', gold) + cut('M31 45Q3 34 4 54Q7 71 31 62Z', ink))
      + cut('M25 67Q18 29 60 30Q102 29 95 67L92 88H28Z', cream)
      + cut('M29 50Q43 24 55 40Q62 58 43 56Q30 60 29 50Z', ink, 0)
      + oval(60, 91, 38, 19, pink, 4) + pair(oval(44, 87, 4, 5, ink))
      + cut('M52 97q8 6 16-1', 'none', 3),
  },
  pig: {
    name: 'Purcel',
    art: pair(cut('M42 35Q26 11 7 29L20 59Z', '#ed6968'))
      + oval(60, 70, 46, 39, '#ffb0a6', 4) + cheeks
      + oval(60, 86, 21, 14, '#ee7076', 3) + pair(oval(52, 86, 3, 5, ink)),
  },
  rooster: {
    name: 'Cocoș',
    art: cut('M44 43C9 21 35 6 47 22C47-1 74-1 73 23C96 10 99 36 78 42Z', red)
      + cut('M23 64Q24 30 60 32Q96 30 97 64L108 89 95 86 97 97Q60 114 23 97L25 86 12 89Z', cream)
      + cut('M60 80Q34 105 55 111L60 107Q80 116 74 94Z', red, 3) + cheeks + beak,
  },
  owl: {
    name: 'Bufniță',
    art: cut('M18 52 11 22 43 35Q60 30 77 35L109 22 102 52Q118 98 60 112Q2 98 18 52Z', '#996597')
      + pair(oval(40, 63, 21, 22, cream, 3) + cut('M33 89l7 6 7-4', 'none', 3)) + beak,
  },
  frog: {
    name: 'Broscuță flămândă',
    art: cut('M14 61C10 32 36 21 60 41C81 20 109 32 105 61C133 114-17 118 14 61Z', '#78be69')
      + pair(oval(21, 76, 6, 4, pink))
      + cut('M27 79Q58 89 91 78Q59 119 27 79Z', ink, 3)
      + cut('M45 91C76 71 73 115 99 94C107 85 119 98 106 107C75 127 67 99 45 91Z', '#ff6382', 3.5)
      + cut('M58 91Q67 92 74 101', 'none', 2.5)
      + cut('M105 94C79 87 99 71 105 94C109 70 126 85 105 94Z', '#bde8f4', 2.5)
      + oval(105, 94, 7, 4.5, ink),
    eyes: pair(oval(41, 59, 18, 18, cream, 3) + oval(49, 65, 7, 8, ink) + oval(47, 62, 2, 2, cream)),
  },
  hedgehog: {
    name: 'Arici',
    art: cut('M12 79 3 57 15 55 8 31 29 36 30 16 49 25 60 8 71 25 90 16 91 36 112 31 105 55 117 57 108 79 114 91 60 110 6 91Z', '#884a33')
      + cut('M60 58C27 18 1 81 33 96L60 109 87 96C119 81 93 18 60 58Z', '#ffe4a0', 3)
      + cheeks + nose + smile,
  },
};

export const hats = {
  none: { name: 'Fără pălărie', art: '' },
  straw: {
    name: 'Pălărie de paie',
    art: cut('M32 37 38 13Q59 6 82 13L88 37Z', gold)
      + cut('M35 26Q63 31 85 26L86 36H34Z', red, 2) + oval(60, 39, 48, 7, gold, 4),
  },
  cap: {
    name: 'Șapcă',
    art: cut('M24 41Q27 7 60 9Q94 10 95 42Z', red)
      + cut('M47 39Q50 15 60 10Q72 15 75 39', 'none', 3)
      + cut('M24 41Q70 34 102 40Q117 55 60 45Z', gold) + oval(60, 9, 6, 4, gold, 3),
  },
  wool: {
    name: 'Căciulă',
    art: cut('M26 37Q33 11 66 14Q98 13 94 39Z', blue)
      + oval(72, 12, 10, 9, gold, 4)
      + cut('M24 32 96 35 95 47 23 44Z', '#61d2c9')
      + cut('M35 34v8m13-8v8m13-7v8m13-7v8m12-7v7', 'none', 3),
  },
  beret: {
    name: 'Hamburger',
    art: cut('M29 31H91Q92 44 82 44H38Q27 44 29 31Z', '#f6a544')
      + cut('M32 23H88C100 23 100 36 88 36H32C20 36 20 23 32 23Z', '#884a33', 3)
      + cut('M30 21H90L73 40 60 29 42 32Z', gold, 2.5)
      + cut('M31 16H90Q107 24 90 28Q81 23 74 28Q65 32 56 26Q46 22 39 28Q32 32 22 26Z', '#78be69', 3)
      + cut('M28 20C31-3 88-5 92 20Z', '#f6a544')
      + cut('M40 14l5-3m8 2 3-4m10 0 4 3m7 0 4 2', 'none', 2.5),
  },
  top: {
    name: 'Joben',
    art: cut('M38 40 30 6 90 6 82 40Z', blue)
      + cut('M35 24H85L83 36H37Z', gold, 2) + cut('M18 36H102L98 44H22Z', blue),
  },
};

export const glasses = {
  none: { name: 'Fără ochelari', art: '' },
  round: { name: 'Rotunzi', art: pair(oval(41, 64, 15, 15, 'none', 5)) },
  square: {
    name: 'Ouă ochiuri',
    art: pair(cut('M19 58Q20 46 34 49C47 39 58 51 54 62C61 77 45 85 34 79C18 83 11 69 19 58Z', 'white')
      + oval(42, 64, 11, 11, '#ff9b18', 2.5) + oval(40, 62, 8, 8, gold)
      + oval(37, 60, 3.5, 2.5, 'white')),
  },
  sun: {
    name: 'De soare',
    art: pair(cut('M20 54H56Q57 77 41 78Q23 80 20 54Z', ink)
      + cut('M26 57H42L31 69Z', '#71bfed', 0)),
  },
  heart: {
    name: 'Inimi',
    art: pair(cut('M40 80C8 59 27 43 40 56C52 41 67 61 40 80Z', '#ef4554', 3)
      + cut('M31 56 36 56 30 63Z', cream, 0)),
  },
  star: {
    name: 'Stele',
    art: pair(cut('M40 46 46 56 58 58 50 67 52 80 40 74 28 80 30 67 22 58 34 56Z', gold, 3)
      + oval(40, 64, 6, 6, ink)),
  },
};

const bridge = cut('M54 61Q60 56 66 61', 'none', 5);
const none = oval(60, 60, 32, 32, 'none', 7) + cut('M38 38 82 82', 'none', 7);

function svg(art, viewBox) {
  const node = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  node.setAttribute('viewBox', viewBox);
  node.setAttribute('aria-hidden', 'true');
  // Only the fixed artwork above is inserted as markup, never player input.
  node.innerHTML = `<g stroke-linejoin="round" stroke-linecap="round">${art}</g>`;
  return node;
}

export function portrait({ character, hat = 'none', glasses: frames = 'none' }) {
  const animal = animals[character];
  const face = animal.art + (frames === 'none' ? animal.eyes ?? eyes : eyes) + hats[hat].art;
  return svg(face + (frames === 'none' ? '' : bridge + glasses[frames].art), '0 0 120 120');
}

export function thumbnail(choices, id) {
  if (choices === animals) return portrait({ character: id });
  if (id === 'none') return svg(none, '0 0 120 120');
  if (choices === hats) return svg(hats[id].art, '5 -2 110 58');
  return svg(bridge + glasses[id].art, '12 40 96 46');
}
