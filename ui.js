// 2D overlay (drawn in 1920×1080 units, scaled to the 1280×720 canvas): chapter cards, dialogue boxes, subtitles, title, cuts
import { VO, SHOTS, T, CARDS, DUR, bar, B } from './story.js?v=1797350020';

const cv = document.getElementById('ov'), g = cv.getContext('2d');
const W = 1920, H = 1080, S = cv.width / W;
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const seg = (t, a, b) => clamp((t - a) / (b - a));
const ss = x => { x = clamp(x); return x * x * (3 - 2 * x); };
const CAPS = '"Cormorant SC"', SERIF = '"Cormorant Garamond"';
const CARD_LEN = 3.1, TYPE_CPS = 34;   // chapter card length; dialogue typing speed (characters per second)

export async function overlayReady() {
  await Promise.all([`500 40px ${CAPS}`, `700 40px ${CAPS}`, `italic 500 40px ${SERIF}`, `600 40px ${SERIF}`, `500 40px ${SERIF}`].map(f => document.fonts.load(f, 'ĐổƠơÓóạ')));
}

function ornament(cx, y, w, a) {
  g.save(); g.globalAlpha = a; g.fillStyle = '#e2c989'; g.lineWidth = 1.5;
  for (const s of [-1, 1]) {
    const gr = g.createLinearGradient(cx, 0, cx + s * w, 0); gr.addColorStop(0, 'rgba(226,201,137,1)'); gr.addColorStop(1, 'rgba(226,201,137,0)');
    g.strokeStyle = gr; g.beginPath(); g.moveTo(cx + s * 16, y); g.lineTo(cx + s * w, y); g.stroke();
    g.beginPath(); g.arc(cx + s * 26, y, 2.5, 0, 7); g.fill();
  }
  g.strokeStyle = '#c9a863'; g.beginPath(); g.moveTo(cx, y - 8); g.lineTo(cx + 8, y); g.lineTo(cx, y + 8); g.lineTo(cx - 8, y); g.closePath(); g.stroke();
  g.beginPath(); g.moveTo(cx, y - 3.5); g.lineTo(cx + 3.5, y); g.lineTo(cx, y + 3.5); g.lineTo(cx - 3.5, y); g.closePath(); g.fill();
  g.restore();
}
function spaced(text, x, y, sp) {
  const ws = [...text].map(c => g.measureText(c).width), tot = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
  let cx = x - tot / 2; [...text].forEach((c, i) => { g.fillText(c, cx + ws[i] / 2, y); cx += ws[i] + sp; });
  return tot;
}
function glowText(fn, col, blur) { g.save(); g.shadowColor = col; g.shadowBlur = blur; fn(); g.restore(); fn(); }
const box = [];   // texts visible this frame (for readcheck)

// —— chapter card: over the picture, a soft dark band, CHAPTER n + name ——
function card(t, c) {
  const lt = t - c.t; if (lt < 0 || lt > CARD_LEN) return;
  const a = ss(seg(lt, 0, .45)) * (1 - ss(seg(lt, CARD_LEN - .45, CARD_LEN)));
  g.save(); g.globalAlpha = a * .55;
  const bg = g.createLinearGradient(0, 330, 0, 690); bg.addColorStop(0, 'rgba(6,6,14,0)'); bg.addColorStop(.5, 'rgba(6,6,14,1)'); bg.addColorStop(1, 'rgba(6,6,14,0)');
  g.fillStyle = bg; g.fillRect(0, 330, W, 360);
  g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillStyle = '#d8c28e'; g.font = `500 40px ${CAPS}`; spaced('CHAPTER  ' + c.n, W / 2, 456, 10);
  ornament(W / 2, 506, 240 * (.4 + .6 * ss(seg(lt, 0, .8))), a);
  g.fillStyle = '#f3ead6'; g.font = `italic 500 76px ${SERIF}`;
  glowText(() => g.fillText(c.name, W / 2, 574 - (1 - ss(seg(lt, .1, .7))) * 10), 'rgba(255,190,110,.35)', 24);
  g.restore();
  if (a > .5) box.push({ id: 'card' + c.n, text: c.name, x0: 660 * S, y0: 430 * S, x1: 1260 * S, y1: 620 * S });
}

// —— dialogue box (dark plate, thin bronze frame, name plate, typewriter) ——
function wrap(text, maxW) { const words = text.split(' '), lines = []; let cur = ''; for (const w of words) { const n = cur ? cur + ' ' + w : w; if (g.measureText(n).width > maxW && cur) { lines.push(cur); cur = w; } else cur = n; } if (cur) lines.push(cur); return lines; }
function dialog(t, v) {
  const a = ss(seg(t, v.t, v.t + .3)) * (1 - ss(seg(t, v.t + v.d - .3, v.t + v.d)));
  if (a <= 0) return;
  const bw = 1180, bh = 200, x = (W - bw) / 2, y = H - bh - 56 + (1 - a) * 14;
  g.save(); g.globalAlpha = a;
  const bgr = g.createLinearGradient(0, y, 0, y + bh); bgr.addColorStop(0, 'rgba(22,14,12,.86)'); bgr.addColorStop(1, 'rgba(10,6,6,.9)');
  g.fillStyle = bgr; g.fillRect(x, y, bw, bh);
  g.strokeStyle = 'rgba(206,160,98,.9)'; g.lineWidth = 2; g.strokeRect(x + .5, y + .5, bw - 1, bh - 1);
  g.strokeStyle = 'rgba(206,160,98,.35)'; g.lineWidth = 1; g.strokeRect(x + 7.5, y + 7.5, bw - 15, bh - 15);
  for (const [cx, cy] of [[x, y], [x + bw, y], [x, y + bh], [x + bw, y + bh]]) { g.fillStyle = '#e0b678'; g.beginPath(); g.moveTo(cx, cy - 7); g.lineTo(cx + 7, cy); g.lineTo(cx, cy + 7); g.lineTo(cx - 7, cy); g.fill(); }
  g.font = `600 34px ${SERIF}`; const nw = g.measureText(v.who).width + 56;
  g.fillStyle = 'rgba(18,10,10,.96)'; g.fillRect(x + 36, y - 26, nw, 50); g.strokeStyle = 'rgba(206,160,98,.9)'; g.lineWidth = 1.5; g.strokeRect(x + 36.5, y - 25.5, nw - 1, 49);
  g.fillStyle = '#ecc98e'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText(v.who, x + 64, y - 1);
  g.font = `500 46px ${SERIF}`; g.fillStyle = '#f6efe2';
  const n = v.sub.length, shown = Math.floor(clamp((t - v.t - .15) * TYPE_CPS / n) * n);
  const lines = wrap(v.sub, bw - 150); let k = shown;
  lines.forEach((Ln, i) => { const s = Ln.slice(0, Math.max(0, k)); k -= Ln.length + 1; g.fillText(s, x + 72, y + 78 + i * 58); });
  if (shown >= n && Math.floor(t * 2.5) % 2 === 0) { g.fillStyle = '#e0b678'; const tx = x + bw - 56, ty = y + bh - 36; g.beginPath(); g.moveTo(tx - 9, ty - 5); g.lineTo(tx + 9, ty - 5); g.lineTo(tx, ty + 6); g.fill(); }
  g.restore();
  if (a > .5 && shown >= n) box.push({ id: 'dlg' + v.t.toFixed(2), text: v.sub, x0: x * S, y0: y * S, x1: (x + bw) * S, y1: (y + bh) * S });   // timed once fully typed
}

// —— narration subtitle ——
function subtitle(t, v) {
  const a = ss(seg(t, v.t - .15, v.t + .2)) * (1 - ss(seg(t, v.t + v.d - .35, v.t + v.d)));
  if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.font = `italic 500 52px ${SERIF}`;
  const y = H - 84, tw = g.measureText(v.sub).width;
  const sh = g.createLinearGradient(0, y - 74, 0, y + 40); sh.addColorStop(0, 'rgba(0,0,0,0)'); sh.addColorStop(.5, 'rgba(0,0,0,.42)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = sh; g.fillRect(W / 2 - tw / 2 - 160, y - 74, tw + 320, 114);
  g.shadowColor = 'rgba(0,0,0,.9)'; g.shadowBlur = 10; g.shadowOffsetY = 2; g.fillStyle = '#f6f0e2'; g.fillText(v.sub, W / 2, y);
  g.restore();
  if (a > .5) box.push({ id: 'sub' + v.t.toFixed(2), text: v.sub, x0: (W / 2 - tw / 2) * S, y0: (y - 50) * S, x1: (W / 2 + tw / 2) * S, y1: (y + 14) * S });
}

// —— title ——
function title(t) {
  const a = ss(seg(t, T.title, T.title + 1.4)), out = 1 - ss(seg(t, DUR - 1.1, DUR - .1));
  if (a <= 0) return;
  g.save(); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.globalAlpha = a * out * .45; g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  g.globalAlpha = a * out; g.font = `700 124px ${CAPS}`;
  const gr = g.createLinearGradient(0, 360, 0, 480); gr.addColorStop(0, '#fff3cf'); gr.addColorStop(.55, '#e2c27c'); gr.addColorStop(1, '#a8803e');
  g.fillStyle = gr; glowText(() => spaced('THÁNH GIÓNG', W / 2, 424, 16), 'rgba(255,200,120,.55)', 40);
  ornament(W / 2, 510, 330 * (.3 + .7 * a), a * out);
  const b = ss(seg(t, T.title + 1.6, T.title + 2.4));
  g.globalAlpha = b * out; g.font = `italic 500 52px ${SERIF}`; g.fillStyle = '#f3ead6'; g.fillText('Saint Gióng · a legend of Việt Nam', W / 2, 580);
  g.restore();
  if (a * out > .5) box.push({ id: 'title', text: 'THÁNH GIÓNG', x0: 520 * S, y0: 350 * S, x1: 1400 * S, y1: 500 * S });
  if (b * out > .5) box.push({ id: 'tag', text: 'Saint Gióng · a legend of Việt Nam', x0: 600 * S, y0: 550 * S, x1: 1320 * S, y1: 610 * S });
}

// —— dips to black between sets (short, no blank frames held) ——
const FADES = [[SHOTS[1].a, .35, .45], [SHOTS[3].a, .3, .4], [SHOTS[5].a, .2, .25], [SHOTS[7].a, .4, .5], [SHOTS[8].a, .3, .4]];
function blackout(t) {
  let a = 0;
  for (const [c, o, i] of FADES) { if (t < c && t > c - o) a = Math.max(a, ss((t - (c - o)) / o)); if (t >= c && t < c + i) a = Math.max(a, 1 - ss((t - c) / i)); }
  a = Math.max(a, ss(seg(t, DUR - .9, DUR)), 1 - ss(seg(t, 0, .5)));
  if (a > 0) { g.fillStyle = `rgba(0,0,0,${Math.min(a, .985)})`; g.fillRect(0, 0, W, H); }
}

export function drawOverlay(t) {
  box.length = 0;
  g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(S, 0, 0, S, 0, 0);
  for (const c of CARDS) card(t, c);
  for (const v of VO) (v.dlg ? dialog : subtitle)(t, v);
  title(t);
  blackout(t);
}
export const TEXTS = t => { drawOverlay(t); return box.slice(); };

// —— sound / cue events for the mixer (seconds) ——
export const EV = [
  { t: T.step, type: 'splash' },
  { t: T.gong, type: 'gong' },
  ...VO.filter(v => v.dlg).map(v => ({ t: v.t, type: 'chime' })),
  ...[...Array(T.nFires)].map((_, i) => ({ t: T.fire0 + i * B, type: 'fire', i })),
  ...T.grow.map((t, i) => ({ t, type: 'grow', i })),
  { t: T.mount, type: 'mount' }, { t: T.boom, type: 'boom' },
  { t: T.snap, type: 'snap' }, { t: T.rip, type: 'rip' },
  ...T.swing.map(t => ({ t, type: 'swing' })),
  { t: T.armour, type: 'clink' }, { t: T.rise, type: 'rise' }, { t: T.title, type: 'title' },
  ...SHOTS.map(s => ({ t: s.a, type: 'shot', id: s.id })),
];
