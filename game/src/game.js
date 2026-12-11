// Lumen Depths — an original roguelike deckbuilder.
// You are the last lantern-keeper of a drowned lighthouse, descending a glowing
// trench one branching route at a time. Build a deck of light-and-tide cards,
// gather relics and potions, read enemy intents, and put out the Hollow
// Leviathan's stolen light at the bottom. Mouse + keyboard, fully offline.
const $ = (s) => document.querySelector(s);
const app = $('#app');
const params = new URLSearchParams(location.search);
let seed = Number(params.get('seed')) || (Date.now() % 2147483647);
function rng() { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
const ri = (a, b) => a + Math.floor(rng() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// ---------------- sound (WebAudio oscillators, no assets) ----------------
let AC = null;
function tone(f, d = 0.12, type = 'sine', g = 0.05, when = 0) {
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)();
    const o = AC.createOscillator(), v = AC.createGain(), t = AC.currentTime + when;
    o.type = type; o.frequency.setValueAtTime(f, t);
    v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(v).connect(AC.destination); o.start(t); o.stop(t + d + 0.02);
  } catch (e) { /* silent */ }
}
const sfx = {
  card: () => tone(660, 0.09, 'triangle', 0.04),
  hit: () => { tone(180, 0.14, 'sawtooth', 0.05); tone(90, 0.18, 'square', 0.03, 0.02); },
  block: () => tone(320, 0.12, 'sine', 0.05),
  hurt: () => tone(140, 0.2, 'sawtooth', 0.06),
  coin: () => { tone(990, 0.08, 'square', 0.03); tone(1320, 0.12, 'square', 0.03, 0.07); },
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.22, 'triangle', 0.05, i * 0.13)),
  lose: () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.3, 'triangle', 0.05, i * 0.17)),
};

// ---------------- cards ----------------
// fx fields: dmg, hits, aoe, block, draw, energy, vuln (Exposed), weak (Dimmed),
// venom (damage each enemy turn), str (Surge), heal, exhaust, power (id)
const CARDS = {
  jab:      { name: 'Lantern Jab', cost: 1, type: 'attack', rarity: 'starter', art: '🏮', hue: 'linear-gradient(150deg,#f5a623,#b84a12)', fx: { dmg: 6 }, up: { dmg: 9 } },
  guard:    { name: 'Tide Guard', cost: 1, type: 'skill', rarity: 'starter', art: '🌊', hue: 'linear-gradient(150deg,#2e9fd8,#0b4a73)', fx: { block: 5 }, up: { block: 8 } },
  harpoon:  { name: 'Brass Harpoon', cost: 2, type: 'attack', rarity: 'common', art: '🔱', hue: 'linear-gradient(150deg,#c98a2d,#6e4410)', fx: { dmg: 13 }, up: { dmg: 17 } },
  twin:     { name: 'Twin Currents', cost: 1, type: 'attack', rarity: 'common', art: '🌀', hue: 'linear-gradient(150deg,#2ee6c8,#0b6b7a)', fx: { dmg: 4, hits: 2 }, up: { dmg: 6, hits: 2 } },
  eel:      { name: 'Glass Eel', cost: 0, type: 'attack', rarity: 'common', art: '🐍', hue: 'linear-gradient(150deg,#9be8ff,#2c7fb8)', fx: { dmg: 3, draw: 1 }, up: { dmg: 5, draw: 1 } },
  barb:     { name: 'Venom Barb', cost: 1, type: 'attack', rarity: 'common', art: '🦂', hue: 'linear-gradient(150deg,#7ee06b,#2c6b1e)', fx: { dmg: 4, venom: 3 }, up: { dmg: 6, venom: 5 } },
  riptide:  { name: 'Riptide', cost: 2, type: 'attack', rarity: 'uncommon', art: '🌪️', hue: 'linear-gradient(150deg,#4a7de0,#1b2f73)', fx: { dmg: 9, aoe: 1 }, up: { dmg: 12, aoe: 1 } },
  bite:     { name: 'Abyssal Bite', cost: 2, type: 'attack', rarity: 'uncommon', art: '🦈', hue: 'linear-gradient(150deg,#5a6b8a,#141e33)', fx: { dmg: 15, heal: 3 }, up: { dmg: 19, heal: 5 } },
  spear:    { name: 'Moon Spear', cost: 3, type: 'attack', rarity: 'rare', art: '🌙', hue: 'linear-gradient(150deg,#e8e4ff,#5e4a99)', fx: { dmg: 25 }, up: { dmg: 32 } },
  song:     { name: "Leviathan's Song", cost: 3, type: 'attack', rarity: 'rare', art: '🐋', hue: 'linear-gradient(150deg,#2c5f8a,#0a1e3d)', fx: { dmg: 16, aoe: 1, vuln: 2 }, up: { dmg: 20, aoe: 1, vuln: 3 } },
  veil:     { name: 'Bubble Veil', cost: 1, type: 'skill', rarity: 'common', art: '🫧', hue: 'linear-gradient(150deg,#b8f1ff,#4a9ec9)', fx: { block: 8 }, up: { block: 11 } },
  coral:    { name: 'Coral Wall', cost: 2, type: 'skill', rarity: 'common', art: '🪸', hue: 'linear-gradient(150deg,#ff9e9e,#b83a5e)', fx: { block: 14 }, up: { block: 18 } },
  expose:   { name: 'Flare Signal', cost: 1, type: 'skill', rarity: 'common', art: '✨', hue: 'linear-gradient(150deg,#ffd166,#c96a12)', fx: { vuln: 2, draw: 1 }, up: { vuln: 3, draw: 1 } },
  mist:     { name: 'Dimming Mist', cost: 1, type: 'skill', rarity: 'common', art: '🌫️', hue: 'linear-gradient(150deg,#a8bfd0,#41586b)', fx: { weak: 2, draw: 1 }, up: { weak: 3, draw: 1 } },
  brighten: { name: 'Brighten', cost: 0, type: 'skill', rarity: 'common', art: '💡', hue: 'linear-gradient(150deg,#fff3b0,#e0a81e)', fx: { draw: 2, exhaust: 1 }, up: { draw: 3, exhaust: 1 } },
  oil:      { name: 'Lantern Oil', cost: 1, type: 'skill', rarity: 'uncommon', art: '🛢️', hue: 'linear-gradient(150deg,#e0a81e,#7a4a06)', fx: { energy: 2, exhaust: 1 }, up: { energy: 2, draw: 1, exhaust: 1 } },
  still:    { name: 'Still Water', cost: 1, type: 'skill', rarity: 'uncommon', art: '🪷', hue: 'linear-gradient(150deg,#8fe8c8,#1e7a5e)', fx: { block: 6, heal: 3 }, up: { block: 8, heal: 5 } },
  mirror:   { name: 'Mirror Current', cost: 1, type: 'skill', rarity: 'uncommon', art: '🪞', hue: 'linear-gradient(150deg,#d8f3ff,#6ba8c9)', fx: { block: 7, draw: 1 }, up: { block: 10, draw: 1 } },
  second:   { name: 'Second Wind', cost: 2, type: 'skill', rarity: 'uncommon', art: '🍃', hue: 'linear-gradient(150deg,#b8f0a8,#3d8a2c)', fx: { heal: 9, exhaust: 1 }, up: { heal: 13, exhaust: 1 } },
  undertow: { name: 'Undertow', cost: 1, type: 'skill', rarity: 'uncommon', art: '⚓', hue: 'linear-gradient(150deg,#3d6b8a,#10283d)', fx: { weak: 2, vuln: 1 }, up: { weak: 3, vuln: 2 } },
  glow:     { name: 'Bioluminescence', cost: 1, type: 'power', rarity: 'uncommon', art: '🪼', hue: 'linear-gradient(150deg,#ff9ed8,#7a2c8a)', fx: { power: 'glow' }, up: { power: 'glow2' } },
  current:  { name: 'Deep Current', cost: 2, type: 'power', rarity: 'uncommon', art: '🌊', hue: 'linear-gradient(150deg,#2ee6c8,#0b3d5c)', fx: { power: 'str' }, up: { power: 'str2' } },
  pearl:    { name: 'Pearl Heart', cost: 2, type: 'power', rarity: 'rare', art: '🦪', hue: 'linear-gradient(150deg,#ffe9f3,#c98ab8)', fx: { power: 'pearl' }, up: { power: 'pearl2' } },
  storm:    { name: 'Storm Lantern', cost: 3, type: 'power', rarity: 'rare', art: '⛈️', hue: 'linear-gradient(150deg,#8a7de0,#241447)', fx: { power: 'storm' }, up: { power: 'storm2' } },
  crown:    { name: 'Sunken Crown', cost: 2, type: 'power', rarity: 'rare', art: '👑', hue: 'linear-gradient(150deg,#ffd166,#8a5b06)', fx: { power: 'crown' }, up: { power: 'crown2' } },
};
const POWERS = {
  glow:  { name: 'Bioluminescence', text: 'Gain <b>3 Ward</b> at the start of your turn.' },
  glow2: { name: 'Bioluminescence+', text: 'Gain <b>5 Ward</b> at the start of your turn.' },
  str:   { name: 'Deep Current', text: 'Gain <b>2 Surge</b> (attacks deal +2).' },
  str2:  { name: 'Deep Current+', text: 'Gain <b>3 Surge</b> (attacks deal +3).' },
  pearl: { name: 'Pearl Heart', text: 'Heal <b>2 HP</b> at the start of your turn.' },
  pearl2:{ name: 'Pearl Heart+', text: 'Heal <b>3 HP</b> at the start of your turn.' },
  storm: { name: 'Storm Lantern', text: 'Deal <b>4 damage</b> to ALL enemies each turn.' },
  storm2:{ name: 'Storm Lantern+', text: 'Deal <b>6 damage</b> to ALL enemies each turn.' },
  crown: { name: 'Sunken Crown', text: 'Gain <b>1 Energy</b> each turn.' },
  crown2:{ name: 'Sunken Crown+', text: 'Gain <b>1 Energy</b> and draw <b>1</b> each turn.' },
};
function cardDef(c) { const d = CARDS[c.id]; return { ...d, fx: c.up ? { ...d.fx, ...d.up } : d.fx, name: d.name + (c.up ? '+' : '') }; }
function cardText(c) {
  const f = cardDef(c).fx, p = [];
  if (f.power) return POWERS[f.power].text;
  if (f.dmg) p.push(`Deal <b>${f.dmg}</b> damage${f.hits ? ` <b>${f.hits}</b> times` : ''}${f.aoe ? ' to <b>ALL</b> enemies' : ''}.`);
  if (f.block) p.push(`Gain <b>${f.block} Ward</b>.`);
  if (f.vuln) p.push(`Apply <b>${f.vuln} Exposed</b>.`);
  if (f.weak) p.push(`Apply <b>${f.weak} Dimmed</b>.`);
  if (f.venom) p.push(`Apply <b>${f.venom} Venom</b>.`);
  if (f.draw) p.push(`Draw <b>${f.draw}</b>.`);
  if (f.energy) p.push(`Gain <b>${f.energy} Energy</b>.`);
  if (f.heal) p.push(`Heal <b>${f.heal} HP</b>.`);
  if (f.exhaust) p.push('<i>Exhaust.</i>');
  return p.join(' ');
}
const POOL = Object.keys(CARDS).filter((id) => CARDS[id].rarity !== 'starter');
function rewardCards(n = 3) {
  const out = new Set();
  while (out.size < n) {
    const r = rng();
    const tier = r < 0.62 ? 'common' : r < 0.9 ? 'uncommon' : 'rare';
    out.add(pick(POOL.filter((id) => CARDS[id].rarity === tier)));
  }
  return [...out].map((id) => ({ id, up: false }));
}

// ---------------- relics & potions ----------------
const RELICS = {
  compass: { name: 'Brass Compass', icon: '🧭', text: 'Earn 40% more gold from fights.' },
  pearl:   { name: 'Giant Pearl', icon: '🔮', text: '+12 Max HP, heal 12 now.' },
  cloak:   { name: 'Kelp Cloak', icon: '🌿', text: 'Start each fight with 6 Ward.' },
  ember:   { name: 'Ember Lantern', icon: '🔥', text: 'Your first attack each fight deals +5.' },
  bell:    { name: 'Tide Bell', icon: '🔔', text: 'Draw 2 extra cards on turn 1.' },
  purse:   { name: 'Shell Purse', icon: '🐚', text: 'Shop prices are 25% lower.' },
  worm:    { name: 'Glow Worm', icon: '🐛', text: 'Heal 4 HP after each fight.' },
  anchor:  { name: 'Sunken Anchor', icon: '⚓', text: '+1 Energy every turn.' },
};
const POTIONS = {
  ember: { name: 'Ember Flask', icon: '🧪', text: 'Deal 14 damage to ALL enemies.' },
  brine: { name: 'Brine Flask', icon: '🍶', text: 'Gain 14 Ward.' },
  glow:  { name: 'Glow Flask', icon: '✨', text: 'Heal 14 HP.' },
  surge: { name: 'Surge Flask', icon: '⚡', text: 'Gain 2 Energy, draw 2.' },
};

// ---------------- enemies ----------------
// intent kinds: atk, multi, guard, buff (+Surge), hex (Exposed on you), venom
const ENEMIES = {
  jelly:  { name: 'Drift Jelly', kind: 'jelly', hp: [24, 30], c1: '#ff9ed8', c2: '#8a2c7a', moves: [{ k: 'atk', v: 7 }, { k: 'hex', v: 1 }, { k: 'atk', v: 9 }] },
  crab:   { name: 'Lantern Crab', kind: 'crab', hp: [34, 42], c1: '#ff9e6b', c2: '#b83a12', moves: [{ k: 'guard', v: 9 }, { k: 'atk', v: 10 }, { k: 'atk', v: 8 }] },
  eel:    { name: 'Static Eel', kind: 'eel', hp: [26, 33], c1: '#7ef0d4', c2: '#0b6b7a', moves: [{ k: 'multi', v: 4, h: 2 }, { k: 'atk', v: 8 }, { k: 'buff', v: 2 }] },
  urchin: { name: 'Glass Urchin', kind: 'urchin', hp: [30, 38], c1: '#b388ff', c2: '#3d1e73', moves: [{ k: 'atk', v: 8 }, { k: 'guard', v: 12 }, { k: 'venom', v: 2 }] },
  angler: { name: 'Gloom Angler', kind: 'angler', hp: [44, 54], c1: '#5a7db8', c2: '#14264d', moves: [{ k: 'atk', v: 12 }, { k: 'hex', v: 2 }, { k: 'multi', v: 5, h: 2 }] },
  squid:  { name: 'Ink Squid', kind: 'squid', hp: [40, 50], c1: '#ff7ab8', c2: '#731e4d', moves: [{ k: 'venom', v: 3 }, { k: 'atk', v: 11 }, { k: 'guard', v: 10 }] },
  turtle: { name: 'Reefback Turtle', kind: 'turtle', hp: [58, 70], c1: '#6bd88a', c2: '#1e5e33', moves: [{ k: 'guard', v: 14 }, { k: 'atk', v: 13 }, { k: 'buff', v: 3 }] },
  warden: { name: 'Drowned Warden', kind: 'warden', hp: [78, 92], c1: '#ffd166', c2: '#6e4410', moves: [{ k: 'atk', v: 14 }, { k: 'guard', v: 16 }, { k: 'multi', v: 6, h: 3 }, { k: 'buff', v: 2 }] },
  leviathan: { name: 'The Hollow Leviathan', kind: 'leviathan', hp: [138, 138], c1: '#4a9ec9', c2: '#0a1e3d', moves: [{ k: 'atk', v: 16 }, { k: 'hex', v: 2 }, { k: 'multi', v: 7, h: 3 }, { k: 'guard', v: 20 }, { k: 'atk', v: 22 }, { k: 'buff', v: 3 }] },
};
const ENCOUNTERS = {
  early: [['jelly'], ['crab'], ['jelly', 'jelly'], ['eel'], ['urchin']],
  mid: [['angler'], ['squid', 'jelly'], ['crab', 'eel'], ['turtle'], ['urchin', 'jelly']],
  late: [['angler', 'eel'], ['squid', 'urchin'], ['turtle', 'jelly'], ['angler', 'crab']],
  elite: [['warden'], ['turtle', 'squid'], ['angler', 'angler']],
};

// ---------------- creature art (inline SVG, drawn in code) ----------------
function creatureSVG(kind, c1, c2) {
  const eye = (x, y, r = 7) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff"/><circle cx="${x}" cy="${y}" r="${r * 0.55}" fill="#0a1420"/><circle cx="${x + 2}" cy="${y - 2}" r="${r * 0.22}" fill="#fff"/>`;
  const glow = (x, y, r, col) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" opacity=".28"/><circle cx="${x}" cy="${y}" r="${r * 0.45}" fill="${col}"/>`;
  const A = {
    diver: `<circle cx="100" cy="52" r="40" fill="#f2c94c" opacity=".25"/><circle cx="100" cy="56" r="30" fill="#ffe9c9"/><path d="M70 56a30 30 0 0 1 60 0z" fill="#b8862d"/><circle cx="100" cy="58" r="21" fill="#9be8ff" opacity=".85"/>${eye(92, 58, 5)}${eye(108, 58, 5)}<path d="M92 70q8 6 16 0" stroke="#7a4a12" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M74 86q26-12 52 0l8 62q-34 14-68 0z" fill="#0e6b7a"/><path d="M74 86q26-12 52 0l2 16q-28-11-56 0z" fill="#f2c94c"/>
      <path d="M76 96q-34 14-38 48" stroke="#0e6b7a" stroke-width="17" fill="none" stroke-linecap="round"/>
      <path d="M124 96q36 8 44 36" stroke="#0e6b7a" stroke-width="17" fill="none" stroke-linecap="round"/>
      <path d="M82 148l-8 44M118 148l10 44" stroke="#084a63" stroke-width="18" stroke-linecap="round"/>
      <path d="M60 196h30M112 196h32" stroke="#f2c94c" stroke-width="11" stroke-linecap="round"/>
      ${glow(172, 140, 30, '#ffd166')}<rect x="160" y="124" width="24" height="32" rx="6" fill="#8a5b06"/><rect x="165" y="129" width="14" height="22" rx="4" fill="#ffe9a8"/><path d="M164 124q8-12 16 0" stroke="#8a5b06" stroke-width="4" fill="none"/>`,
    jelly: `<path d="M35 105a65 62 0 0 1 130 0q-16 14-32 0q-16 14-33 0q-16 14-32 0q-17 14-33 0z" fill="${c1}" opacity=".92"/><path d="M55 92a48 44 0 0 1 90 0q-45 16-90 0z" fill="#fff" opacity=".28"/>
      ${[52, 78, 104, 130, 152].map((x, i) => `<path d="M${x} 112q${i % 2 ? 16 : -16} 34 0 66q${i % 2 ? -12 : 12} 22 2 34" stroke="${c2}" stroke-width="9" fill="none" stroke-linecap="round" opacity=".85"/>`).join('')}
      ${eye(82, 82)}${eye(118, 82)}<ellipse cx="100" cy="98" rx="9" ry="6" fill="${c2}"/>${glow(66, 52, 10, '#ffe9a8')}${glow(136, 44, 8, '#bffbff')}`,
    crab: `<ellipse cx="100" cy="122" rx="66" ry="46" fill="${c1}"/><path d="M42 106q58-34 116 0q-58 20-116 0z" fill="#fff" opacity=".25"/>
      <circle cx="30" cy="74" r="27" fill="${c2}"/><circle cx="170" cy="74" r="27" fill="${c2}"/><path d="M30 74l22-18M170 74l-22-18" stroke="${c2}" stroke-width="13" stroke-linecap="round"/>
      ${[0, 1, 2].map((i) => `<path d="M48 ${140 + i * 14}q-34 6-42 30M152 ${140 + i * 14}q34 6 42 30" stroke="${c2}" stroke-width="10" fill="none" stroke-linecap="round"/>`).join('')}
      <path d="M84 84v-24M116 84v-24" stroke="${c2}" stroke-width="8" stroke-linecap="round"/>${eye(84, 54)}${eye(116, 54)}
      <path d="M82 128q18 12 36 0" stroke="#5e1e06" stroke-width="5" fill="none" stroke-linecap="round"/>${glow(100, 104, 13, '#ffd166')}`,
    eel: `<path d="M28 168q60-90 118-84q44 5 34 40q-9 32-52 26" stroke="${c1}" stroke-width="34" fill="none" stroke-linecap="round"/>
      <path d="M28 168q60-90 118-84" stroke="#fff" stroke-width="9" fill="none" stroke-linecap="round" opacity=".35"/>
      <circle cx="152" cy="86" r="27" fill="${c1}"/>${eye(160, 78)}<path d="M168 98q14 4 12 14q-12 4-22-4z" fill="#fff"/>
      ${[70, 104, 132].map((x, i) => glow(x, 128 - i * 26, 9, '#ffe9a8')).join('')}
      <path d="M44 150l-26 26M52 132l-34 8" stroke="${c2}" stroke-width="10" stroke-linecap="round"/>`,
    urchin: `${Array.from({ length: 16 }, (_, i) => { const a = (i / 16) * Math.PI * 2; return `<path d="M100 112L${100 + Math.cos(a) * 92} ${112 + Math.sin(a) * 92}" stroke="${c2}" stroke-width="8" stroke-linecap="round"/>`; }).join('')}
      <circle cx="100" cy="112" r="56" fill="${c1}"/><circle cx="80" cy="92" r="20" fill="#fff" opacity=".25"/>
      ${eye(84, 106)}${eye(116, 106)}<path d="M86 130q14-9 28 0" stroke="#241447" stroke-width="5" fill="none" stroke-linecap="round"/>${glow(100, 76, 11, '#ffe9a8')}`,
    angler: `<ellipse cx="104" cy="122" rx="72" ry="54" fill="${c1}"/><path d="M168 122l34-34v68z" fill="${c2}"/>
      <path d="M86 74q-6-44 34-52" stroke="${c2}" stroke-width="8" fill="none" stroke-linecap="round"/>${glow(126, 20, 20, '#ffd166')}
      <path d="M38 132q34 26 74 8q-30 30-66 16z" fill="#0a1420"/>
      ${[52, 72, 92].map((x) => `<path d="M${x} 140l7 16 7-16z" fill="#fff"/>`).join('')}
      ${eye(70, 104, 9)}<path d="M96 168q-8 26-34 30M140 168q6 24 30 28" stroke="${c2}" stroke-width="12" fill="none" stroke-linecap="round"/>`,
    squid: `<path d="M100 18q52 44 44 104q-44 20-88 0q-8-60 44-104z" fill="${c1}"/><path d="M100 18q20 40 14 96q-14 6-28 0q-6-56 14-96z" fill="#fff" opacity=".22"/>
      ${[58, 80, 102, 124, 144].map((x, i) => `<path d="M${x} 126q${i % 2 ? 18 : -18} 36 0 62" stroke="${c2}" stroke-width="11" fill="none" stroke-linecap="round"/>`).join('')}
      ${eye(80, 96, 10)}${eye(120, 96, 10)}<ellipse cx="100" cy="118" rx="8" ry="6" fill="${c2}"/>
      ${glow(74, 52, 8, '#bffbff')}${glow(128, 66, 7, '#ffe9a8')}`,
    turtle: `<ellipse cx="100" cy="120" rx="74" ry="56" fill="${c2}"/><ellipse cx="100" cy="116" rx="60" ry="44" fill="${c1}"/>
      <path d="M100 76v80M58 92q42 22 84 0M58 142q42-22 84 0" stroke="${c2}" stroke-width="6" fill="none" opacity=".7"/>
      <circle cx="178" cy="104" r="22" fill="${c1}"/>${eye(184, 98, 6)}<path d="M188 114q8 4 14 0" stroke="#123d22" stroke-width="4" fill="none" stroke-linecap="round"/>
      <path d="M48 162q-30 16-44 8M140 168q26 18 44 10" stroke="${c1}" stroke-width="16" fill="none" stroke-linecap="round"/>${glow(100, 96, 12, '#ffe9a8')}`,
    warden: `<path d="M62 200V96q0-40 38-40t38 40v104q-19-14-38 0q-19-14-38 0z" fill="${c2}"/><path d="M62 200V96q0-40 38-40v158q-19-14-38 0z" fill="${c1}" opacity=".55"/>
      <circle cx="100" cy="52" r="34" fill="#2c3e57"/><path d="M66 52a34 34 0 0 1 68 0l-8-30H74z" fill="${c1}"/>
      ${glow(86, 56, 9, '#ffd166')}${glow(114, 56, 9, '#ffd166')}<path d="M84 76h32" stroke="#ffd166" stroke-width="4" stroke-linecap="round"/>
      <path d="M64 108q-38 22-34 62M136 108q38 22 34 62" stroke="${c2}" stroke-width="17" fill="none" stroke-linecap="round"/>
      <path d="M170 168V66" stroke="#c9d6e3" stroke-width="7" stroke-linecap="round"/><path d="M170 40l10 28h-20z" fill="#e8f3ff"/><path d="M152 96h36" stroke="${c1}" stroke-width="8" stroke-linecap="round"/>`,
    leviathan: `<path d="M14 150q70-96 150-70q44 14 30 54q-12 36-64 34q-72 4-116-18z" fill="${c1}"/>
      <path d="M14 150q70-96 150-70q-84 8-128 66z" fill="#fff" opacity=".18"/>
      <path d="M30 138l-24-44M44 118l-38-22" stroke="${c2}" stroke-width="13" stroke-linecap="round"/>
      <path d="M96 176q44 30 96 16q-34 26-78 14z" fill="#0a1420"/>
      ${[112, 136, 160].map((x) => `<path d="M${x} 184l8 18 8-18z" fill="#fff"/>`).join('')}
      ${glow(150, 108, 17, '#ff7a7a')}<circle cx="150" cy="108" r="6" fill="#2a0a12"/>
      ${glow(104, 92, 12, '#ffd166')}${glow(70, 118, 9, '#7ef0d4')}
      <path d="M84 66q10-34 44-40M118 60q20-28 48-26" stroke="${c2}" stroke-width="10" fill="none" stroke-linecap="round"/>`,
  };
  return `<svg viewBox="0 0 200 215" role="img" aria-label="${kind}">${A[kind] || A.jelly}</svg>`;
}

// ---------------- run state ----------------
let S = null;
const NODE_META = {
  combat: { icon: '⚔️', label: 'Fight' }, elite: { icon: '👹', label: 'Elite' },
  rest: { icon: '🕯️', label: 'Rest' }, shop: { icon: '🐚', label: 'Shop' },
  event: { icon: '❓', label: 'Mystery' }, boss: { icon: '🐋', label: 'Leviathan' },
};
function genMap() {
  const plan = [
    ['combat', 'combat', 'combat'],
    ['combat', 'event', 'combat'],
    ['elite', 'combat', 'shop'],
    ['combat', 'rest', 'event'],
    ['shop', 'elite', 'combat'],
    ['event', 'combat', 'elite'],
    ['rest', 'shop', 'rest'],
    ['boss'],
  ];
  const rows = plan.map((types, r) => types.map((type, i) => ({
    type, r, i,
    x: types.length === 1 ? 50 : 22 + i * 28 + ri(-4, 4),
    y: 95 - r * 13,
    next: [],
  })));
  for (let r = 0; r < rows.length - 1; r++) {
    rows[r].forEach((n) => {
      const targets = rows[r + 1].filter((m) => rows[r + 1].length === 1 || Math.abs(m.i - n.i) <= 1);
      n.next = targets.map((m) => m.i);
    });
    // guarantee every node above is reachable from somewhere
    rows[r + 1].forEach((m) => {
      if (!rows[r].some((n) => n.next.includes(m.i))) {
        const near = rows[r].reduce((a, b) => (Math.abs(b.i - m.i) < Math.abs(a.i - m.i) ? b : a));
        near.next.push(m.i);
      }
    });
  }
  return rows;
}
function newRun() {
  S = {
    screen: 'map', hp: 78, maxhp: 78, gold: 60,
    deck: [...Array(5)].map(() => ({ id: 'jab', up: false }))
      .concat([...Array(4)].map(() => ({ id: 'guard', up: false })), [{ id: 'expose', up: false }]),
    relics: [], potions: ['glow'], map: genMap(), pos: null, visited: new Set(),
    combat: null, reward: null, shop: null, event: null, overlay: null, toast: '',
    stats: { fights: 0, elites: 0, cards: 0, goldEarned: 0, turns: 0, depth: 0 },
    log: 'Choose your first descent.',
  };
}
function hasRelic(id) { return S.relics.includes(id); }
function gainRelic(id) {
  if (hasRelic(id)) { S.gold += 40; return; }
  S.relics.push(id);
  if (id === 'pearl') { S.maxhp += 12; heal(12); }
}
function heal(n) { S.hp = Math.min(S.maxhp, S.hp + n); }
function toast(msg) { S.toast = msg; render(); setTimeout(() => { if (S && S.toast === msg) { S.toast = ''; render(); } }, 2600); }

// ---------------- combat ----------------
function makeEnemy(id, depth) {
  const d = ENEMIES[id];
  const hp = Math.round(ri(d.hp[0], d.hp[1]) * (1 + depth * 0.035));
  return { id, name: d.name, kind: d.kind, c1: d.c1, c2: d.c2, hp, maxhp: hp, block: 0,
    vuln: 0, weak: 0, venom: 0, str: 0, moves: d.moves, moveIdx: ri(0, d.moves.length - 1), hitFlash: 0 };
}
function startCombat(kind) {
  const depth = S.pos ? S.pos.r : 0;
  let ids;
  if (kind === 'boss') ids = ['leviathan'];
  else if (kind === 'elite') ids = pick(ENCOUNTERS.elite);
  else ids = pick(depth <= 1 ? ENCOUNTERS.early : depth <= 4 ? ENCOUNTERS.mid : ENCOUNTERS.late);
  S.combat = {
    kind, enemies: ids.map((id) => makeEnemy(id, depth)),
    draw: shuffle(S.deck.map((c) => ({ ...c }))), hand: [], discard: [], exhaust: [],
    energy: 3, maxEnergy: 3 + (hasRelic('anchor') ? 1 : 0), block: hasRelic('cloak') ? 6 : 0,
    str: 0, vuln: 0, weak: 0, powers: [], turn: 0, selected: -1, busy: false,
    firstAttack: true, floats: [],
  };
  S.screen = 'combat';
  S.log = kind === 'boss' ? 'The Hollow Leviathan opens one burning eye…' :
    kind === 'elite' ? 'Something old and armoured blocks the trench!' : 'The dark stirs. Read their intents!';
  beginPlayerTurn(true);
}
function drawCards(n) {
  const C = S.combat;
  for (let i = 0; i < n; i++) {
    if (!C.draw.length) { C.draw = shuffle(C.discard); C.discard = []; }
    if (!C.draw.length || C.hand.length >= 10) break;
    C.hand.push(C.draw.pop());
  }
}
function beginPlayerTurn(first = false) {
  const C = S.combat;
  C.turn++; S.stats.turns++;
  C.block = first ? C.block : 0;
  C.energy = C.maxEnergy;
  let extra = 0;
  for (const p of C.powers) {
    if (p === 'glow') C.block += 3; if (p === 'glow2') C.block += 5;
    if (p === 'pearl') heal(2); if (p === 'pearl2') heal(3);
    if (p === 'crown' || p === 'crown2') C.energy += 1;
    if (p === 'crown2') extra += 1;
    if (p === 'storm' || p === 'storm2') C.enemies.forEach((e) => damageEnemy(e, p === 'storm' ? 4 : 6, true));
  }
  drawCards(5 + extra + (first && hasRelic('bell') ? 2 : 0));
  if (checkCombatEnd()) return;
  render();
}
function damageEnemy(e, raw, pure = false) {
  let dmg = raw;
  if (!pure) {
    dmg += S.combat.str;
    if (S.combat.weak > 0) dmg = Math.floor(dmg * 0.75);
    if (e.vuln > 0) dmg = Math.floor(dmg * 1.5);
  }
  const blocked = Math.min(e.block, dmg);
  e.block -= blocked; dmg -= blocked;
  e.hp -= dmg; e.hitFlash = Date.now();
  S.combat.floats.push({ who: e.name, txt: dmg > 0 ? `-${dmg}` : 'blocked', t: Date.now() });
  return dmg;
}
function damagePlayer(raw, src) {
  const C = S.combat;
  let dmg = raw;
  if (src && src.weak > 0) dmg = Math.floor(dmg * 0.75);
  if (C.vuln > 0) dmg = Math.floor(dmg * 1.5);
  const blocked = Math.min(C.block, dmg);
  C.block -= blocked; dmg -= blocked;
  S.hp -= dmg;
  C.floats.push({ who: 'you', txt: dmg > 0 ? `-${dmg}` : 'warded', t: Date.now() });
  if (dmg > 0) sfx.hurt(); else sfx.block();
  return dmg;
}
function playCard(idx, targetIdx = -1) {
  const C = S.combat;
  if (!C || C.busy) return;
  const card = C.hand[idx]; if (!card) return;
  const d = cardDef(card), f = d.fx;
  if (d.cost > C.energy) { toast('Not enough Energy — your lantern sputters.'); return; }
  const alive = C.enemies.filter((e) => e.hp > 0);
  const needsTarget = f.dmg && !f.aoe;
  if (needsTarget && alive.length > 1 && targetIdx < 0) { C.selected = idx; render(); return; }
  C.selected = -1;
  C.energy -= d.cost;
  C.hand.splice(idx, 1);
  S.stats.cards++;
  const target = targetIdx >= 0 ? C.enemies[targetIdx] : alive[0];
  const msgs = [];
  if (f.dmg) {
    sfx.hit();
    const hits = f.hits || 1;
    for (let h = 0; h < hits; h++) {
      const targets = f.aoe ? C.enemies.filter((e) => e.hp > 0) : [target];
      for (const e of targets) {
        if (!e || e.hp <= 0) continue;
        let bonus = 0;
        if (C.firstAttack && hasRelic('ember')) bonus = 5;
        damageEnemy(e, f.dmg + bonus);
      }
      C.firstAttack = false;
    }
    msgs.push(`${d.name} strikes!`);
  }
  if (f.block) { C.block += f.block; sfx.block(); msgs.push(`+${f.block} Ward.`); }
  if (f.vuln) { (f.aoe || !target ? alive : [target]).forEach((e) => { e.vuln += f.vuln; }); msgs.push('Exposed!'); }
  if (f.weak) { (target ? [target] : alive).forEach((e) => { e.weak += f.weak; }); msgs.push('Dimmed.'); }
  if (f.venom && target) { target.venom += f.venom; msgs.push(`Venom ${f.venom}.`); }
  if (f.draw) drawCards(f.draw);
  if (f.energy) C.energy += f.energy;
  if (f.heal) { heal(f.heal); msgs.push(`Healed ${f.heal}.`); }
  if (f.power) {
    C.powers.push(f.power);
    if (f.power === 'str') C.str += 2;
    if (f.power === 'str2') C.str += 3;
    tone(880, 0.2, 'triangle', 0.05); msgs.push(`${POWERS[f.power].name} kindled!`);
  }
  if (!f.dmg && !f.block) sfx.card();
  (f.exhaust || f.power ? C.exhaust : C.discard).push(card);
  S.log = msgs.join(' ') || d.name;
  if (!checkCombatEnd()) render();
}
function intentOf(e) { return e.moves[e.moveIdx % e.moves.length]; }
function intentText(e) {
  const m = intentOf(e);
  if (m.k === 'atk') return { txt: `⚔️ attacks for ${Math.floor((m.v + e.str) * (e.weak > 0 ? 0.75 : 1))}`, cls: '' };
  if (m.k === 'multi') return { txt: `⚔️ ${m.h}×${Math.floor((m.v + e.str) * (e.weak > 0 ? 0.75 : 1))}`, cls: '' };
  if (m.k === 'guard') return { txt: `🛡️ guards +${m.v}`, cls: 'guard' };
  if (m.k === 'buff') return { txt: `💪 surges +${m.v}`, cls: 'buff' };
  if (m.k === 'hex') return { txt: `👁️ exposes you ${m.v}`, cls: 'buff' };
  return { txt: `☠️ venoms you ${m.v}`, cls: 'buff' };
}
function endTurn() {
  const C = S.combat;
  if (!C || C.busy) return;
  C.busy = true; C.selected = -1;
  C.discard.push(...C.hand); C.hand = [];
  const notes = [];
  for (const e of C.enemies) {
    if (e.hp <= 0) continue;
    if (e.venom > 0) { e.hp -= e.venom; C.floats.push({ who: e.name, txt: `☠️-${e.venom}`, t: Date.now() }); notes.push(`${e.name} takes ${e.venom} venom.`); e.venom = Math.max(0, e.venom - 1); }
    if (e.hp <= 0) continue;
    e.block = 0;
    const m = intentOf(e); e.moveIdx++;
    if (m.k === 'atk') notes.push(`${e.name} hits you for ${damagePlayer(m.v + e.str, e)}.`);
    else if (m.k === 'multi') { let tot = 0; for (let h = 0; h < m.h; h++) tot += damagePlayer(m.v + e.str, e); notes.push(`${e.name} rakes you for ${tot}.`); }
    else if (m.k === 'guard') { e.block += m.v; notes.push(`${e.name} guards.`); }
    else if (m.k === 'buff') { e.str += m.v; notes.push(`${e.name} surges (+${m.v}).`); }
    else if (m.k === 'hex') { C.vuln += m.v; notes.push(`You are Exposed ${m.v}.`); }
    else if (m.k === 'venom') { const d = damagePlayer(m.v * 2, e); notes.push(`${e.name}'s venom burns for ${d}.`); }
    if (e.vuln > 0) e.vuln--;
    if (e.weak > 0) e.weak--;
    if (S.hp <= 0) break;
  }
  if (C.vuln > 0) C.vuln--;
  if (C.weak > 0) C.weak--;
  S.log = notes.join(' ') || 'The trench holds its breath.';
  C.busy = false;
  if (S.hp <= 0) { S.hp = 0; S.screen = 'lose'; sfx.lose(); render(); return; }
  if (!checkCombatEnd()) beginPlayerTurn();
}
function checkCombatEnd() {
  const C = S.combat;
  if (!C) return false;
  if (S.hp <= 0) { S.hp = 0; S.screen = 'lose'; sfx.lose(); render(); return true; }
  if (C.enemies.some((e) => e.hp > 0)) return false;
  // victory
  S.stats.fights++;
  if (C.kind === 'elite') S.stats.elites++;
  if (hasRelic('worm')) heal(4);
  if (C.kind === 'boss') { S.screen = 'win'; sfx.win(); render(); return true; }
  let gold = C.kind === 'elite' ? ri(45, 65) : ri(16, 30);
  if (hasRelic('compass')) gold = Math.round(gold * 1.4);
  S.gold += gold; S.stats.goldEarned += gold;
  let relic = null;
  if (C.kind === 'elite') {
    const unowned = Object.keys(RELICS).filter((id) => !hasRelic(id));
    if (unowned.length) { relic = pick(unowned); gainRelic(relic); }
  }
  let potion = null;
  if (rng() < 0.4 && S.potions.length < 3) { potion = pick(Object.keys(POTIONS)); S.potions.push(potion); }
  S.reward = { gold, relic, potion, cards: rewardCards(3) };
  S.screen = 'reward'; sfx.coin(); render();
  return true;
}
function usePotion(i) {
  const id = S.potions[i]; if (!id || S.screen !== 'combat') return;
  const C = S.combat;
  S.potions.splice(i, 1);
  if (id === 'ember') C.enemies.forEach((e) => { if (e.hp > 0) damageEnemy(e, 14, true); });
  if (id === 'brine') C.block += 14;
  if (id === 'glow') heal(14);
  if (id === 'surge') { C.energy += 2; drawCards(2); }
  S.log = `${POTIONS[id].name} used!`;
  tone(1046, 0.15, 'triangle', 0.05);
  if (!checkCombatEnd()) render();
}

// ---------------- map nodes ----------------
function availableNodes() {
  if (!S.pos) return S.map[0];
  const cur = S.map[S.pos.r][S.pos.i];
  return cur.next.map((i) => S.map[S.pos.r + 1][i]);
}
function enterNode(r, i) {
  const node = S.map[r][i];
  if (!availableNodes().includes(node)) return;
  S.pos = { r, i }; S.visited.add(`${r},${i}`); S.stats.depth = Math.max(S.stats.depth, r + 1);
  tone(523, 0.14, 'triangle', 0.04);
  if (node.type === 'combat' || node.type === 'elite' || node.type === 'boss') startCombat(node.type);
  else if (node.type === 'shop') openShop();
  else if (node.type === 'rest') { S.screen = 'rest'; render(); }
  else openEvent();
}
function backToMap(msg) { S.screen = 'map'; S.log = msg || 'The lantern sways. Choose the next descent.'; render(); }
function price(base) { return Math.round(base * (hasRelic('purse') ? 0.75 : 1)); }
function openShop() {
  S.shop = {
    cards: rewardCards(4).map((c) => ({ ...c, cost: price(CARDS[c.id].rarity === 'rare' ? 150 : CARDS[c.id].rarity === 'uncommon' ? 95 : 55), sold: false })),
    potion: pick(Object.keys(POTIONS)), potionCost: price(45), potionSold: false,
    removeCost: price(75), removed: false,
  };
  S.screen = 'shop'; render();
}
const EVENTS = [
  { title: 'The Sunken Chapel', icon: '⛪', text: 'A chapel bell tolls under the silt, though nothing moves it. On the altar: a pearl the size of a fist, and a book of drowned hymns.',
    choices: [
      { label: 'Take the pearl', sub: 'Gain a random relic — but the bell tolls for you: lose 7 HP.', fn: () => { S.hp -= 7; const u = Object.keys(RELICS).filter((x) => !hasRelic(x)); if (u.length) gainRelic(pick(u)); return 'The pearl is warm. The bell stops.'; } },
      { label: 'Read the hymns', sub: 'Upgrade a random card in your deck.', fn: () => { const c = pick(S.deck.filter((x) => !x.up)) || pick(S.deck); c.up = true; return `The hymn settles into ${cardDef(c).name}.`; } },
      { label: 'Swim on', sub: 'Nothing happens. The bell fades behind you.', fn: () => 'You leave the chapel to the silt.' },
    ] },
  { title: 'A Whale Fall', icon: '🦴', text: 'Ribs like cathedral arches. Crabs pick through the bones, and something glitters in the ribcage — coins from a ship that never arrived.',
    choices: [
      { label: 'Search the ribcage', sub: 'Gain 70 gold. The crabs object: lose 5 HP.', fn: () => { S.gold += 70; S.hp -= 5; return 'Coins, and a few pinches.'; } },
      { label: 'Rest among the ribs', sub: 'Heal 14 HP in the quiet dark.', fn: () => { heal(14); return 'You dream of surface rain.'; } },
      { label: 'Take a bone charm', sub: 'Add a random card to your deck.', fn: () => { const c = rewardCards(1)[0]; S.deck.push(c); return `${cardDef(c).name} joins your deck.`; } },
    ] },
  { title: 'The Mirror Trench', icon: '🪞', text: 'The water here is perfectly still and perfectly clear. Your reflection is holding a lantern that burns a different colour — and it is smiling first.',
    choices: [
      { label: 'Trade reflections', sub: 'Remove a random card, gain a rare card.', fn: () => { S.deck.splice(ri(0, S.deck.length - 1), 1); const rare = pick(POOL.filter((id) => CARDS[id].rarity === 'rare')); S.deck.push({ id: rare, up: false }); return `${CARDS[rare].name} surfaces in your deck.`; } },
      { label: 'Drink the still water', sub: 'Heal 10 HP, gain a potion if you have room.', fn: () => { heal(10); if (S.potions.length < 3) S.potions.push(pick(Object.keys(POTIONS))); return 'It tastes of moonlight.'; } },
      { label: 'Look away', sub: 'Gain 35 gold from the trench floor instead.', fn: () => { S.gold += 35; return 'Your reflection keeps smiling. You do not.'; } },
    ] },
];
function openEvent() { S.event = pick(EVENTS); S.screen = 'event'; render(); }

// ---------------- rendering ----------------
function topbar() {
  if (!S || S.screen === 'title') return '';
  return `<div class="topbar">
    <div class="logo">🏮 LUMEN DEPTHS</div>
    <div class="stat">❤️ <div class="hpbar"><i style="width:${Math.max(0, (S.hp / S.maxhp) * 100)}%"></i></div> <b>${S.hp}/${S.maxhp}</b></div>
    <div class="stat">🪙 <b>${S.gold}</b></div>
    <div class="stat">🃏 <b>${S.deck.length}</b> cards</div>
    <div class="stat">🌊 depth <b>${S.stats.depth}/8</b></div>
    <div class="relics">${S.relics.map((id) => `<div class="relic" title="${esc(RELICS[id].name)} — ${esc(RELICS[id].text)}">${RELICS[id].icon}</div>`).join('')}
      <div class="potions">${[0, 1, 2].map((i) => S.potions[i]
        ? `<button class="potion" title="${esc(POTIONS[S.potions[i]].name)} — ${esc(POTIONS[S.potions[i]].text)} (use in combat)" onclick="G.usePotion(${i})" ${S.screen !== 'combat' ? 'disabled' : ''}>${POTIONS[S.potions[i]].icon}</button>`
        : '<button class="potion" disabled>·</button>').join('')}</div>
      <button class="deckbtn" onclick="G.viewDeck()">View deck</button>
    </div></div>`;
}
function cardHTML(c, opts = {}) {
  const d = cardDef(c);
  const gem = d.rarity === 'rare' ? '💎' : d.rarity === 'uncommon' ? '🔹' : '▫️';
  return `<div class="card ${d.type} ${d.rarity} ${opts.cls || ''}" ${opts.attrs || ''} style="${opts.style || ''}" title="${esc(d.name)}">
    <div class="cost">${d.cost}</div>
    <div class="cname">${esc(d.name)}</div>
    <div class="cart" style="background:${d.hue}">${d.art}</div>
    <div class="ctype">${d.type} · ${d.rarity}</div>
    <div class="ctext">${cardText(c)}</div>
    <div class="gem">${gem}</div>${opts.key ? `<div class="key">${opts.key}</div>` : ''}
  </div>`;
}
function badges(list) {
  return `<div class="badges">${list.filter(([t]) => t).map(([t, c]) => `<span class="badge ${c}">${t}</span>`).join('')}</div>`;
}
function fighterHTML(e, idx) {
  const C = S.combat;
  const targeting = C.selected >= 0 && e.hp > 0;
  const intent = intentText(e);
  const floats = C.floats.filter((f) => f.who === e.name && Date.now() - f.t < 1100)
    .map((f) => `<div class="floatnum" style="left:38%;top:26%">${f.txt}</div>`).join('');
  return `<div class="fighter bob ${targeting ? 'targetable' : ''} ${Date.now() - e.hitFlash < 380 ? 'hit' : ''}" ${targeting ? `onclick="G.playCard(${C.selected},${idx})"` : ''} style="${e.hp <= 0 ? 'opacity:.18;filter:grayscale(1)' : ''}">
    ${e.hp > 0 ? `<div class="intent ${intent.cls}">${intent.txt}</div>` : ''}
    <div class="art">${creatureSVG(e.kind, e.c1, e.c2)}</div>${floats}
    <div class="nameplate"><div class="nm">${esc(e.name)}</div>
      <div class="hpbar"><i style="width:${Math.max(0, (e.hp / e.maxhp) * 100)}%"></i></div>
      <div class="hptxt">${Math.max(0, e.hp)} / ${e.maxhp} HP</div>
      ${badges([[e.block > 0 && `🛡️ Ward ${e.block}`, 'ward'], [e.vuln > 0 && `✨ Exposed ${e.vuln}`, 'bad'],
        [e.weak > 0 && `🌫️ Dimmed ${e.weak}`, 'bad'], [e.venom > 0 && `☠️ Venom ${e.venom}`, 'bad'],
        [e.str > 0 && `💪 Surge +${e.str}`, 'good']])}
    </div></div>`;
}
function combatHTML() {
  const C = S.combat;
  const n = C.hand.length;
  const hand = C.hand.map((c, i) => {
    const d = cardDef(c);
    const rot = n > 1 ? (i - (n - 1) / 2) * 4.2 : 0;
    const lift = Math.abs(i - (n - 1) / 2) * 7;
    return cardHTML(c, {
      cls: `${d.cost > C.energy ? 'unplayable' : ''} ${C.selected === i ? 'selected' : ''}`,
      attrs: `onclick="G.playCard(${i})"`,
      style: `transform:rotate(${rot}deg) translateY(${lift}px);z-index:${i + 1}`,
      key: i + 1,
    });
  }).join('');
  const floats = C.floats.filter((f) => f.who === 'you' && Date.now() - f.t < 1100)
    .map((f) => `<div class="floatnum" style="left:40%;top:20%">${f.txt}</div>`).join('');
  return `<div class="screen">
    <div class="log">${esc(S.log)}</div>
    <div class="arena"><div class="floor"></div>
      <div class="kelp" style="left:6px">🌿</div><div class="kelp" style="right:10px">🪸</div>
      <div class="fighter bob"><div class="art">${creatureSVG('diver')}</div>${floats}
        <div class="nameplate"><div class="nm">The Lantern-Keeper</div>
          <div class="hpbar"><i style="width:${Math.max(0, (S.hp / S.maxhp) * 100)}%"></i></div>
          <div class="hptxt">${S.hp} / ${S.maxhp} HP · turn ${C.turn}</div>
          ${badges([[C.block > 0 && `🛡️ Ward ${C.block}`, 'ward'], [C.str > 0 && `💪 Surge +${C.str}`, 'good'],
            [C.vuln > 0 && `✨ Exposed ${C.vuln}`, 'bad'], [C.weak > 0 && `🌫️ Dimmed ${C.weak}`, 'bad'],
            ...C.powers.map((p) => [`✦ ${POWERS[p].name}`, 'good'])])}
        </div></div>
      <div class="enemies">${C.enemies.map((e, i) => fighterHTML(e, i)).join('')}</div>
    </div>
    <div class="handbar">
      <div class="side"><div class="energy"><div><b>${C.energy}</b><br><small>ENERGY</small></div></div>
        <div class="pile">🂠 draw<b>${C.draw.length}</b></div></div>
      <div class="hand">${hand || '<div style="color:var(--dim);font-style:italic;padding-bottom:90px">Your hand is empty — end the turn.</div>'}</div>
      <div class="side"><button class="endturn" onclick="G.endTurn()">End Turn ⏭</button>
        <div class="pile">🗑️ discard<b>${C.discard.length}</b></div></div>
    </div></div>`;
}
function mapHTML() {
  const avail = new Set(availableNodes().map((n) => `${n.r},${n.i}`));
  let lines = '';
  S.map.forEach((row) => row.forEach((n) => n.next.forEach((j) => {
    const m = S.map[n.r + 1][j];
    const hot = S.pos && S.pos.r === n.r && S.pos.i === n.i;
    const walked = S.visited.has(`${n.r},${n.i}`) && S.visited.has(`${m.r},${m.i}`);
    lines += `<line x1="${n.x}" y1="${n.y}" x2="${m.x}" y2="${m.y}" stroke="${hot ? '#ffd166' : walked ? '#2ee6c8' : 'rgba(140,220,255,.34)'}" stroke-width="${hot ? 0.55 : 0.32}" stroke-dasharray="1.6 1.2"/>`;
  })));
  const nodes = S.map.flatMap((row) => row.map((n) => {
    const key = `${n.r},${n.i}`;
    const cls = S.visited.has(key) ? 'done' : avail.has(key) ? 'avail' : 'locked';
    return `<button class="node ${cls} ${n.type === 'boss' ? 'boss' : ''}" style="left:${n.x}%;top:${n.y}%"
      ${avail.has(key) ? `onclick="G.enterNode(${n.r},${n.i})"` : 'disabled'}
      title="${NODE_META[n.type].label}">${S.visited.has(key) ? '✓' : NODE_META[n.type].icon}<small>${NODE_META[n.type].label}</small></button>`;
  })).join('');
  return `<div class="screen">
    <div class="map-head"><h2>🌊 CHOOSE YOUR DESCENT</h2><p>${esc(S.log)}</p></div>
    <div class="map-board"><svg viewBox="0 0 100 100" preserveAspectRatio="none">${lines}</svg>${nodes}</div>
    <div class="legend">${Object.values(NODE_META).map((m) => `<span>${m.icon} ${m.label}</span>`).join('')}
      <span>· glowing nodes are reachable · the Leviathan waits at the bottom</span></div>
  </div>`;
}
function summaryHTML() {
  const s = S.stats;
  return `<div class="summary">
    <div><b>${s.depth}/8</b><span>depth reached</span></div>
    <div><b>${s.fights}</b><span>fights won</span></div>
    <div><b>${s.elites}</b><span>elites slain</span></div>
    <div><b>${S.deck.length}</b><span>cards in deck</span></div>
    <div><b>${S.relics.length}</b><span>relics</span></div>
    <div><b>${s.cards}</b><span>cards played</span></div>
    <div><b>${s.goldEarned}</b><span>gold earned</span></div>
    <div><b>${s.turns}</b><span>turns</span></div></div>`;
}
function screenHTML() {
  const sc = S.screen;
  if (sc === 'title') return `<div class="screen"><div class="title-wrap">
    <div class="lantern">🏮</div>
    <div class="game-title">LUMEN<br><span>DEPTHS</span></div>
    <p class="subtitle">The lighthouse drowned a hundred years ago, but its light still burns —
      stolen, at the bottom of the trench. Descend. Build your deck. Take it back.</p>
    <button class="bigbtn" onclick="G.start()">Begin the Descent 🌊</button>
    <div class="howto">
      <div><b>🗺️ Choose a route</b>Branching nodes: fights, elites, shops, rests and mysteries — ending at the Hollow Leviathan.</div>
      <div><b>🃏 Play your hand</b>3 Energy a turn. Attacks, Ward, Exposed, Dimmed, Venom and Powers. Enemies show their intent.</div>
      <div><b>✦ Grow stronger</b>Pick 1 of 3 cards after fights, upgrade at rests, buy relics and potions. Death ends the run.</div>
    </div>
    <p style="color:var(--dim);font-size:14px">Mouse or keys 1–9 to play cards · E to end turn · every run is different</p>
  </div></div>`;
  if (sc === 'map') return mapHTML();
  if (sc === 'combat') return combatHTML();
  if (sc === 'reward') {
    const r = S.reward;
    return `<div class="screen"><div class="panel-wrap">
      <h2>✦ VICTORY ✦</h2>
      <p class="sub">The trench exhales. You salvage <b style="color:var(--gold)">🪙 ${r.gold} gold</b>${r.potion ? ` and a <b>${POTIONS[r.potion].icon} ${POTIONS[r.potion].name}</b>` : ''}${r.relic ? ` — and the elite drops the <b style="color:var(--gold)">${RELICS[r.relic].icon} ${RELICS[r.relic].name}</b> (${esc(RELICS[r.relic].text)})` : ''}.<br>Choose a card for your deck:</p>
      <div class="choices">${r.cards.map((c, i) => cardHTML(c, { attrs: `onclick="G.takeReward(${i})"` })).join('')}</div>
      <button class="ghostbtn" onclick="G.skipReward()">Skip — keep the deck lean</button>
    </div></div>`;
  }
  if (sc === 'shop') {
    const sh = S.shop;
    return `<div class="screen"><div class="panel-wrap">
      <h2>🐚 THE SHELL MERCHANT</h2>
      <p class="sub">"Pretty light you carry, keeper. Trade you for it?" &nbsp;·&nbsp; You have <b style="color:var(--gold)">🪙 ${S.gold}</b></p>
      <div class="choices">${sh.cards.map((c, i) => `<div>${cardHTML(c, { cls: c.sold || S.gold < c.cost ? 'unplayable' : '', attrs: c.sold ? '' : `onclick="G.buyCard(${i})"` })}
        <div class="price">${c.sold ? 'sold' : `🪙 ${c.cost}`}</div></div>`).join('')}</div>
      <div class="choices">
        <button class="optbtn" ${sh.potionSold || S.gold < sh.potionCost || S.potions.length >= 3 ? 'disabled' : ''} onclick="G.buyPotion()"><b>${POTIONS[sh.potion].icon} ${POTIONS[sh.potion].name} — 🪙 ${sh.potionCost}</b><span>${esc(POTIONS[sh.potion].text)}</span></button>
        <button class="optbtn" ${sh.removed || S.gold < sh.removeCost ? 'disabled' : ''} onclick="G.removeCard()"><b>✂️ Card removal — 🪙 ${sh.removeCost}</b><span>The merchant eats one card from your deck. Thinner decks draw their best cards more often.</span></button>
      </div>
      <button class="bigbtn" onclick="G.leaveShop()">Leave the shop</button>
    </div></div>`;
  }
  if (sc === 'rest') return `<div class="screen"><div class="panel-wrap">
    <div style="font-size:64px">🕯️</div><h2>A QUIET LEDGE</h2>
    <p class="sub">Glow-worms drift like slow snow. For once, nothing here wants to eat you. (${S.hp}/${S.maxhp} HP)</p>
    <div class="choices">
      <button class="optbtn" onclick="G.restHeal()"><b>😴 Rest</b><span>Heal ${Math.round(S.maxhp * 0.3)} HP (30% of max).</span></button>
      <button class="optbtn" onclick="G.restUpgrade()"><b>🔨 Tend the lantern</b><span>Upgrade a card in your deck — stronger numbers, forever.</span></button>
    </div></div></div>`;
  if (sc === 'event') {
    const ev = S.event;
    return `<div class="screen"><div class="panel-wrap">
      <div style="font-size:64px">${ev.icon}</div><h2>${esc(ev.title).toUpperCase()}</h2>
      <p class="sub">${esc(ev.text)}</p>
      <div class="choices" style="flex-direction:column;align-items:center;gap:12px">
        ${ev.choices.map((c, i) => `<button class="optbtn" style="width:520px" onclick="G.eventChoice(${i})"><b>${esc(c.label)}</b><span>${esc(c.sub)}</span></button>`).join('')}
      </div></div></div>`;
  }
  if (sc === 'win') return `<div class="screen"><div class="panel-wrap">
    <div style="font-size:72px">🏮✨</div><h2>THE LIGHT RETURNS</h2>
    <p class="sub">The Hollow Leviathan sinks into the silt, and the stolen light rises past you —
      up, up, until the whole trench glows like dawn. The lighthouse burns again. <b>You win.</b></p>
    ${summaryHTML()}
    <button class="bigbtn" onclick="G.start()">Descend again</button>
  </div></div>`;
  if (sc === 'lose') return `<div class="screen"><div class="panel-wrap">
    <div style="font-size:72px">🌑</div><h2>THE LIGHT GOES OUT</h2>
    <p class="sub">Your lantern gutters, dims… and the trench keeps what it catches.
      Somewhere above, another keeper is already trimming a wick.</p>
    ${summaryHTML()}
    <button class="bigbtn" onclick="G.start()">Try another descent</button>
  </div></div>`;
  return '';
}
function overlayHTML() {
  if (!S.overlay) return '';
  const o = S.overlay;
  const title = o.kind === 'deck' ? `🃏 YOUR DECK (${S.deck.length})`
    : o.kind === 'upgrade' ? '🔨 CHOOSE A CARD TO UPGRADE' : '✂️ CHOOSE A CARD TO REMOVE';
  return `<div class="overlay"><h2>${title}</h2>
    <div class="deckgrid">${S.deck.map((c, i) => cardHTML(c, {
      cls: o.kind === 'upgrade' && c.up ? 'unplayable' : '',
      attrs: o.kind === 'deck' ? '' : `onclick="G.overlayPick(${i})"`,
    })).join('')}</div>
    <button class="ghostbtn" onclick="G.closeOverlay()">${o.kind === 'deck' ? 'Close' : 'Cancel'}</button></div>`;
}
function render() {
  app.innerHTML = topbar() + screenHTML() + overlayHTML() +
    (S.toast ? `<div class="toast">${esc(S.toast)}</div>` : '');
  $('#status').textContent = S.log || '';
}

// ---------------- actions ----------------
window.G = {
  start() { newRun(); tone(659, 0.18, 'triangle', 0.05); render(); },
  enterNode, playCard, endTurn, usePotion,
  takeReward(i) { const c = S.reward.cards[i]; S.deck.push(c); sfx.coin(); backToMap(`${cardDef(c).name} joins your deck. Choose the next descent.`); },
  skipReward() { backToMap('You leave the salvage and swim on.'); },
  buyCard(i) {
    const c = S.shop.cards[i];
    if (c.sold || S.gold < c.cost) return;
    S.gold -= c.cost; c.sold = true; S.deck.push({ id: c.id, up: false }); sfx.coin(); render();
  },
  buyPotion() {
    const sh = S.shop;
    if (sh.potionSold || S.gold < sh.potionCost || S.potions.length >= 3) return;
    S.gold -= sh.potionCost; sh.potionSold = true; S.potions.push(sh.potion); sfx.coin(); render();
  },
  removeCard() { S.overlay = { kind: 'remove' }; render(); },
  leaveShop() { backToMap('"Come back with more light, keeper."'); },
  restHeal() { const n = Math.round(S.maxhp * 0.3); heal(n); backToMap(`You rest and recover ${n} HP.`); },
  restUpgrade() { S.overlay = { kind: 'upgrade' }; render(); },
  eventChoice(i) {
    const msg = S.event.choices[i].fn();
    if (S.hp <= 0) { S.hp = 0; S.screen = 'lose'; sfx.lose(); render(); return; }
    backToMap(msg);
  },
  viewDeck() { S.overlay = { kind: 'deck' }; render(); },
  closeOverlay() { S.overlay = null; render(); },
  overlayPick(i) {
    const kind = S.overlay.kind; S.overlay = null;
    if (kind === 'upgrade') {
      if (S.deck[i].up) { S.overlay = { kind }; render(); return; }
      S.deck[i].up = true;
      backToMap(`${cardDef(S.deck[i]).name} gleams brighter now.`);
    } else if (kind === 'remove') {
      const [gone] = S.deck.splice(i, 1);
      S.gold -= S.shop.removeCost; S.shop.removed = true;
      toast(`The merchant eats ${cardDef(gone).name}. Crunch.`);
    }
  },
};
document.addEventListener('keydown', (e) => {
  if (!S) return;
  if (e.key === 'Escape') {
    if (S.overlay) { S.overlay = null; render(); }
    else if (S.combat && S.combat.selected >= 0) { S.combat.selected = -1; render(); }
    return;
  }
  if (S.screen === 'title' && (e.key === 'Enter' || e.key === ' ')) { window.G.start(); return; }
  if (S.screen !== 'combat' || S.overlay) return;
  if (e.key >= '1' && e.key <= '9') playCard(Number(e.key) - 1);
  if (e.key === 'e' || e.key === 'E' || e.key === 'Enter') endTurn();
});

// ---------------- deterministic screenshot states (?shot=…) ----------------
function shotSetup(shot) {
  newRun();
  S.hp = 54; S.gold = 137;
  S.deck.push({ id: 'harpoon', up: true }, { id: 'veil', up: false }, { id: 'twin', up: false },
    { id: 'glow', up: false }, { id: 'expose', up: true }, { id: 'barb', up: false }, { id: 'mirror', up: false });
  S.relics = ['ember', 'cloak', 'compass'];
  S.potions = ['ember', 'glow'];
  S.stats = { fights: 4, elites: 1, cards: 31, goldEarned: 210, turns: 14, depth: 5 };
  if (shot === 'map') {
    S.pos = { r: 3, i: 1 };
    S.visited = new Set(['0,1', '1,1', '2,1', '3,1']);
    S.log = 'Four depths down. An elite guards the left fork; a shop glimmers right.';
    S.screen = 'map';
  } else if (shot === 'reward') {
    S.pos = { r: 4, i: 1 }; S.visited = new Set(['0,1', '1,1', '2,1', '3,1', '4,1']);
    S.reward = { gold: 58, relic: 'bell', potion: 'surge',
      cards: [{ id: 'song', up: false }, { id: 'pearl', up: false }, { id: 'riptide', up: false }] };
    S.relics.push('bell');
    S.screen = 'reward';
  } else { // combat (cover)
    S.pos = { r: 4, i: 1 }; S.visited = new Set(['0,1', '1,1', '2,1', '3,1', '4,1']);
    startCombat('elite');
    const C = S.combat;
    C.enemies = [makeEnemy('angler', 4), makeEnemy('jelly', 4)];
    C.enemies[0].hp = 31; C.enemies[0].vuln = 2; C.enemies[0].moveIdx = 0;
    C.enemies[1].hp = 18; C.enemies[1].weak = 1; C.enemies[1].venom = 3; C.enemies[1].moveIdx = 2;
    C.hand = [{ id: 'harpoon', up: true }, { id: 'veil', up: false }, { id: 'twin', up: false },
      { id: 'expose', up: true }, { id: 'glow', up: false }];
    C.draw = S.deck.slice(0, 8).map((c) => ({ ...c }));
    C.discard = [{ id: 'jab', up: false }, { id: 'guard', up: false }, { id: 'jab', up: false }];
    C.energy = 3; C.block = 11; C.turn = 3; C.str = 0;
    S.log = 'The Gloom Angler rears back — 12 damage incoming. Your move, keeper.';
    S.screen = 'combat';
  }
  render();
}
const shot = params.get('shot');
if (shot) shotSetup(shot);
else { newRun(); S.screen = 'title'; render(); }
