// SITO-E eye studies — animation engine.
// One shared "host" (blink, gaze, attention, talking, happiness) drives every
// study; each study only changes how the eyes are rendered (the uniform).

export type StudyId =
  | "orange-solid"
  | "orange-balloon"
  | "lux-matrix"
  | "lux-geometric"
  | "conf-talking-dots"
  | "joj-teranga";

export type Brand = "orange" | "luxury" | "conference" | "joj";

export interface Study {
  id: StudyId;
  brand: Brand;
  title: string;
  note: string;
  /** >1 slows every timing down (luxury feels slower). */
  tempo: number;
}

export const STUDIES: Study[] = [
  { id: "orange-solid", brand: "orange", title: "Orange · Solid eyes", note: "Black screen, the logo's eyes lit in Orange's colour.", tempo: 1 },
  { id: "orange-balloon", brand: "orange", title: "Orange · Balloon eyes", note: "The logo's eyes, inflated: they float, squash on a blink and jiggle when someone comes close.", tempo: 1 },
  { id: "lux-matrix", brand: "luxury", title: "Luxury · Dot-matrix eyes", note: "Two columns of LED holes filling the logo's bar. Slower and warmer.", tempo: 1.45 },
  { id: "lux-geometric", brand: "luxury", title: "Luxury · Faceted dots", note: "The logo's bar cut into facets of light, like a stone turning.", tempo: 1.45 },
  { id: "conf-talking-dots", brand: "conference", title: "CICAD conference · Talking dots", note: "Dense dots filling the logo's bars. When SITO-E speaks, colour ripples through them.", tempo: 1 },
  { id: "joj-teranga", brand: "joj", title: "JOJ Dakar 2026 · Teranga", note: "The JOJ portal's colours: gold eyes on deep green. When SITO-E speaks, the portal's stripe colours flow through the eyes.", tempo: 1 },
];

// ---------- small maths ----------
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const smooth = (a: number, b: number, v: number) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const rand = (a: number, b: number) => a + Math.random() * (b - a);

/** Damped spring. Interruptible, so every motion stays physical. */
class Spring {
  x: number; v = 0; target: number;
  constructor(x: number, public k: number, public c: number) { this.x = x; this.target = x; }
  step(dt: number) {
    const a = -this.k * (this.x - this.target) - this.c * this.v;
    this.v += a * dt; this.x += this.v * dt;
  }
}

// value noise for organic signals
function noise1(x: number) {
  const i = Math.floor(x), f = x - i;
  const h = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
  const u = f * f * (3 - 2 * f);
  return lerp(h(i), h(i + 1), u);
}

type RGB = [number, number, number];
const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
const rgba = (c: RGB, a = 1) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
const mix = (a: RGB, b: RGB, t: number): RGB => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

export const hexToRgb = hex;
export const rgbToHex = (c: RGB) => "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/** Everything you can tune live from the panel. Colours are RGB triples. */
export interface Settings {
  eye: RGB;          // main eye colour
  bg: RGB;           // screen colour behind the eyes
  palette: RGB[];    // event colours (conference)
  speed: number;     // overall animation speed (1 = default)
  blinkEvery: number;// average seconds between blinks
  gaze: number;      // how far the eyes travel when they look around
  gazeSpeed: number; // how quickly they move to a new point
  glow: number;      // glow and light on the screen
  bob: number;       // balloon float
  sweep: number;     // luxury light sweep speed
  ripple: number;    // speaking ripple / colour flow speed
  happy: number;     // strength of the greeting hop
  attract: boolean;  // play the visitor scene when nobody touches it
  morph: number;     // seconds for the eyes ↔ O transition
  light: boolean;    // light screen (paper) instead of dark
}

export const DEFAULTS: Record<Brand, Settings> = {
  orange: { eye: hex("#FF7900"), bg: hex("#000000"), palette: [hex("#FF3D7F"), hex("#FF8A00"), hex("#00C2FF"), hex("#7A5CFF")], speed: 1, blinkEvery: 3.8, gaze: 1, gazeSpeed: 1, glow: 0, bob: 1, sweep: 1, ripple: 1, happy: 1, attract: true, morph: 0.56, light: false },
  luxury: { eye: hex("#F2E7D3"), bg: hex("#0B0A09"), palette: [hex("#F2E7D3"), hex("#D8C3A0"), hex("#FFFFFF"), hex("#B9A27E")], speed: 1, blinkEvery: 4.6, gaze: 0.8, gazeSpeed: 0.8, glow: 0, bob: 1, sweep: 1, ripple: 1, happy: 0.8, attract: true, morph: 0.8, light: false },
  joj: { eye: hex("#F2B705"), bg: hex("#062F27"), palette: [hex("#16A37F"), hex("#F2B705"), hex("#FF7900"), hex("#3D7BD9")], speed: 1, blinkEvery: 3.6, gaze: 1, gazeSpeed: 1, glow: 0, bob: 1, sweep: 1, ripple: 1, happy: 1, attract: true, morph: 0.56, light: false },
  conference: { eye: hex("#FFFFFF"), bg: hex("#000000"), palette: [hex("#FF3D7F"), hex("#FF8A00"), hex("#00C2FF"), hex("#7A5CFF")], speed: 1, blinkEvery: 3.8, gaze: 1, gazeSpeed: 1, glow: 0, bob: 1, sweep: 1, ripple: 1, happy: 1, attract: true, morph: 0.56, light: false },
};

/** Light-mode colours per brand (eyes + screen). */
export const LIGHT: Record<Brand, { eye: RGB; bg: RGB }> = {
  orange: { eye: hex("#FF7900"), bg: hex("#FFFFFF") },
  luxury: { eye: hex("#2B2520"), bg: hex("#F4EFE6") },
  conference: { eye: hex("#16171A"), bg: hex("#F7F7F5") },
  joj: { eye: hex("#0B6B55"), bg: hex("#FBF8F1") },
};

export const P: Settings = { ...DEFAULTS.orange, palette: [...DEFAULTS.orange.palette] };
export function setSettings(s: Settings) { Object.assign(P, s, { palette: [...s.palette] }); }

const hi = (): RGB => mix(P.eye, [255, 255, 255], 0.38);
const lo = (): RGB => mix(P.eye, [0, 0, 0], 0.32);
const WHITE: RGB = [255, 255, 255];

function eventColour(p: number): RGB {
  const n = P.palette.length;
  const x = ((p % 1) + 1) % 1 * n;
  const i = Math.floor(x);
  return mix(P.palette[i % n], P.palette[(i + 1) % n], smooth(0, 1, x - i));
}

// ---------- the host: behaviour shared by every study ----------
export interface HostState {
  open: number;      // eyelid, 0 closed → 1 open
  gx: number; gy: number; // gaze, -1..1
  presence: number;  // someone is close
  amp: number;       // speaking loudness 0..1
  talking: boolean;
  happy: number;     // smile-squint 0..1
  wobble: number;    // springy extra scale (reaction)
  t: number;
  caption: number;   // 0..1 how much of the caption is revealed
  voice: number;     // 0..1 eased "is speaking", for colour that follows speech
  hop: number;       // px, greeting bounce
  stretch: number;   // squash (−) and stretch (+) during the hop
}

export class Host {
  private openS = new Spring(1, 900, 48);
  private gx = new Spring(0, 220, 26);
  private gy = new Spring(0, 220, 26);
  private pres = new Spring(0, 40, 12);
  private ampS = new Spring(0, 400, 30);
  private happyS = new Spring(0, 42, 13);
  private voiceS = new Spring(0, 22, 9.4);
  private hopStart = -99; hop = 0; stretch = 0;
  private wob = new Spring(0, 160, 7);
  private nextBlink = 2;
  private blinkPhase = -1; // <0 none, else time in blink
  private doubleBlink = false;
  private nextSaccade = 1;
  private t = 0;
  private talkUntil = 0;
  private talkStart = 0;
  private captionS = new Spring(0, 30, 11);
  forcedClosed = false;

  visitor: { x: number; y: number } | null = null; // -1..1 screen coords
  tempo = 1;

  /** Scripted attract story when nobody is interacting. */
  private story = 0; private storyPhase: "idle" | "notice" | "greet" | "hold" | "leave" = "idle";
  private storyVisitor = { x: 0, y: 0 };
  manual = false; // true while a real pointer drives the visitor
  private lastManual = -99;

  say(seconds = 3) {
    this.talkStart = this.t;
    this.talkUntil = this.t + seconds;
    this.captionS.x = 0; this.captionS.v = 0;
  }

  setPointer(p: { x: number; y: number } | null) {
    if (p) { this.visitor = p; this.manual = true; this.lastManual = this.t; }
    else { this.manual = false; }
  }

  step(dt: number): HostState {
    const tp = this.tempo;
    this.t += dt;
    const t = this.t;

    // ----- story (only when nobody is driving) -----
    const idleLong = P.attract && t - this.lastManual > 4;
    if (!this.manual && idleLong) {
      this.story += dt;
      const P = this.storyPhase;
      if (P === "idle" && this.story > 5.5 * tp) {
        this.storyPhase = "notice"; this.story = 0;
        this.storyVisitor = { x: Math.random() < 0.5 ? rand(-0.9, -0.5) : rand(0.5, 0.9), y: rand(0.1, 0.45) };
      } else if (P === "notice") {
        // visitor walks toward the centre
        this.storyVisitor.x *= Math.pow(0.55, dt);
        if (this.story > 1.4 * tp) { this.storyPhase = "greet"; this.story = 0; this.say(3.2 * tp); }
      } else if (P === "greet" && this.story > 3.4 * tp) {
        this.storyPhase = "hold"; this.story = 0;
      } else if (P === "hold" && this.story > 2.2 * tp) {
        this.storyPhase = "leave"; this.story = 0;
      } else if (P === "leave") {
        this.storyVisitor.x += (this.storyVisitor.x >= 0 ? 1 : -1) * dt * 0.9;
        if (this.story > 1.6 * tp) { this.storyPhase = "idle"; this.story = 0; }
      }
      const present = P === "notice" || P === "greet" || P === "hold";
      this.visitor = present || P === "leave" ? this.storyVisitor : null;
      this.pres.target = present ? 1 : 0;
    } else {
      if (!P.attract && !this.manual) this.visitor = null;
      this.pres.target = this.visitor && this.manual ? 1 - clamp(Math.hypot(this.visitor.x, this.visitor.y) - 0.35, 0, 0.6) : 0;
    }

    // ----- talking -----
    this.talking = t < this.talkUntil;
    let raw = 0;
    if (this.talking) {
      const k = t - this.talkStart;
      const syll = Math.max(0, Math.sin(k * Math.PI * 2 * (3.6 + noise1(k * 0.7) * 1.6)));
      const word = smooth(0.25, 0.6, noise1(k * 1.3 + 7));
      raw = clamp(syll * (0.45 + 0.75 * word) * smooth(0, 0.15, k) * smooth(0, 0.25, this.talkUntil - t));
    }
    this.ampS.target = raw; this.ampS.step(dt);
    this.captionS.target = this.talking ? clamp((t - this.talkStart) / ((this.talkUntil - this.talkStart) * 0.85)) : this.captionS.target;
    this.captionS.step(dt);

    const endingGreet = this.talkUntil > 0 && t > this.talkUntil - 0.6 * tp && t < this.talkUntil + 1.6 * tp;
    this.happyS.target = 0; // the logo's silhouette never changes; happiness is shown by motion
    // greeting hop: two small bounces as SITO-E finishes speaking
    if (this.talkUntil > 0 && t >= this.talkUntil - 0.35 && this.hopStart < this.talkStart) this.hopStart = t;
    const hk = (t - this.hopStart) / (0.62 * tp);
    let hop = 0, stretch = 0;
    if (hk >= 0 && hk < 1) {
      const first = hk < 0.55, q = first ? hk / 0.55 : (hk - 0.55) / 0.45, amp = (first ? 1 : 0.45) * P.happy;
      hop = -Math.sin(Math.PI * q) * 30 * amp;
      stretch = (Math.sin(Math.PI * q) * 0.09 - (q < 0.12 || q > 0.88 ? 0.07 : 0)) * amp; // stretch in the air, squash on landing
    }
    this.hop = hop; this.stretch = stretch;
    this.happyS.step(dt);
    this.voiceS.target = this.talking ? 1 : 0; this.voiceS.step(dt);

    // ----- gaze -----
    if (this.visitor) {
      this.gx.k = (120 * P.gazeSpeed ** 2) / tp; this.gy.k = this.gx.k;
      this.gx.target = clamp(this.visitor.x * 0.9, -1, 1);
      this.gy.target = clamp(this.visitor.y * 0.8, -1, 1);
    } else {
      this.gx.k = (260 * P.gazeSpeed ** 2) / tp; this.gy.k = this.gx.k;
      if (t > this.nextSaccade) {
        // idle: look around the hall, with small fixations
        const big = Math.random() < 0.28;
        this.gx.target = big ? rand(-0.9, 0.9) : clamp(this.gx.target + rand(-0.25, 0.25), -0.8, 0.8);
        this.gy.target = big ? rand(-0.5, 0.6) : clamp(this.gy.target + rand(-0.15, 0.15), -0.5, 0.6);
        this.nextSaccade = t + rand(1.2, 3.8) * tp;
      }
    }
    this.gx.c = 2 * Math.sqrt(this.gx.k) * 0.92; this.gy.c = this.gx.c;
    this.gx.step(dt); this.gy.step(dt);

    // ----- presence reaction (springy) -----
    const prevP = this.pres.x;
    this.pres.step(dt);
    if (this.pres.x - prevP > 0.004) this.wob.v += 0.9; // a little jump of attention
    this.wob.step(dt);

    // ----- blink -----
    if (this.blinkPhase === -1 && t > this.nextBlink) { this.blinkPhase = 0; this.doubleBlink = Math.random() < 0.18; }
    let lid = 1;
    if (this.blinkPhase < 0 && this.blinkPhase > -1) {
      // short pause between the two blinks of a double blink
      this.blinkPhase += dt;
      if (this.blinkPhase >= 0) this.blinkPhase = 0;
    } else if (this.blinkPhase >= 0) {
      this.blinkPhase += dt / tp;
      const close = 0.07, hold = 0.035, openT = 0.13;
      const b = this.blinkPhase;
      if (b < close) lid = 1 - smooth(0, 1, b / close);
      else if (b < close + hold) lid = 0;
      else if (b < close + hold + openT) lid = smooth(0, 1, (b - close - hold) / openT);
      else if (this.doubleBlink) { this.doubleBlink = false; this.blinkPhase = -0.07; }
      else { this.blinkPhase = -1; this.nextBlink = t + rand(0.55, 1.45) * P.blinkEvery; }
    }
    // a blink also happens when attention snaps to someone new
    if (this.pres.x - prevP > 0.02 && this.blinkPhase === -1) { this.blinkPhase = 0; this.doubleBlink = false; }
    this.openS.target = this.forcedClosed ? 0 : lid;
    this.openS.step(dt);

    return {
      open: clamp(this.openS.x, 0, 1.08),
      gx: this.gx.x, gy: this.gy.x,
      presence: clamp(this.pres.x),
      amp: clamp(this.ampS.x),
      talking: this.talking,
      happy: clamp(this.happyS.x),
      voice: clamp(this.voiceS.x),
      hop: this.hop, stretch: this.stretch,
      wobble: this.wob.x,
      t,
      caption: this.talking || this.captionS.x > 0.01 ? clamp(this.captionS.x) : 0,
    };
  }
  talking = false;
}

// ---------- rendering ----------
// Every study keeps the logo's eye geometry: two tall, slim, round-capped bars.
// From the wordmark: bar width 210, height 710, centres 410 apart (in its units).
export const W = 1920, H = 1080;
const EYE_Y = 440;
const K = 124 / 210;                 // logo units → screen px
export const EYE_W = 210 * K;        // 124
export const EYE_H = 710 * K;        // 419
export const EYE_OFF = 205 * K;      // centre of each eye from the middle (121)
// the logo's "O": its eyes close into this ring
const O_RX = 273.5 * K, O_RY = 306 * K, O_SW = 130 * K;

const sprites = new Map<string, HTMLCanvasElement>();
/** Soft glow sprite tinted to a colour (cached, colours quantised). */
function sprite(col: RGB) {
  const q = col.map((v) => Math.round(v / 24) * 24) as RGB;
  const key = q.join(",");
  let c = sprites.get(key);
  if (c) return c;
  c = document.createElement("canvas"); c.width = c.height = 96;
  const g = c.getContext("2d")!;
  const r = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  r.addColorStop(0, rgba(q, 1)); r.addColorStop(0.25, rgba(q, 0.5));
  r.addColorStop(0.6, rgba(q, 0.1)); r.addColorStop(1, rgba(q, 0));
  g.fillStyle = r; g.fillRect(0, 0, 96, 96);
  sprites.set(key, c); return c;
}

// ---------- the spine: every eye is drawn along it ----------
// Straight, it is the logo's bar. Happy, it bends into a soft arch (∩), the same
// stroke language as the logo's eyes → O move. The two eyes bend symmetrically.
type Pt = { x: number; y: number };
interface Spine { S: Pt; C: Pt; E: Pt }
const ease = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

function makeSpine(cx: number, cy: number, w: number, hh: number, side: number, happy: number, open: number): Spine {
  const L = Math.max(0.0001, hh - w / 2); // centre line, without the round caps
  const k = ease(clamp(happy));
  // happy arch: ends low and apart, crown lifted
  const A = L * 0.55, endY = cy + L * 0.2, crown = cy - L * 0.5;
  cx += side * 22 * k; // the eyes part a little as they smile
  const S0 = { x: cx, y: cy + L }, E0 = { x: cx, y: cy - L }, C0 = { x: cx, y: cy };
  const S1 = { x: cx - side * A, y: endY }, E1 = { x: cx + side * A, y: endY };
  const C1 = { x: cx, y: (4 * crown - S1.y - E1.y) / 2 };
  const mix2 = (a: Pt, b: Pt): Pt => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });
  // blink: flatten toward the centre line
  const o = Math.max(0.06, open);
  const fl = (p: Pt): Pt => ({ x: p.x, y: cy + (p.y - cy) * o });
  return { S: fl(mix2(S0, S1)), C: fl(mix2(C0, C1)), E: fl(mix2(E0, E1)) };
}

/** Point at u (0 = S, 1 = E, extrapolated past the ends) plus offset `n` along the normal. */
function along(sp: Spine, u: number, n: number): Pt {
  const uu = clamp(u);
  const a = 1 - uu;
  let x = a * a * sp.S.x + 2 * a * uu * sp.C.x + uu * uu * sp.E.x;
  let y = a * a * sp.S.y + 2 * a * uu * sp.C.y + uu * uu * sp.E.y;
  let tx = 2 * a * (sp.C.x - sp.S.x) + 2 * uu * (sp.E.x - sp.C.x);
  let ty = 2 * a * (sp.C.y - sp.S.y) + 2 * uu * (sp.E.y - sp.C.y);
  const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
  const over = u - uu; // beyond the ends: continue straight
  const len = Math.hypot(sp.E.x - sp.S.x, sp.E.y - sp.S.y) + 0.0001;
  x += tx * over * len; y += ty * over * len;
  // normal points to screen-right when the bar is upright
  return { x: x - ty * n, y: y + tx * n };
}

function strokeSpine(ctx: CanvasRenderingContext2D, sp: Spine) {
  ctx.beginPath(); ctx.moveTo(sp.S.x, sp.S.y); ctx.quadraticCurveTo(sp.C.x, sp.C.y, sp.E.x, sp.E.y);
}

/** Where each eye sits this frame. The whole face drifts toward the gaze. */
function place(side: number, h: HostState, att: number, reach = 1) {
  const w = EYE_W * att * (1 - h.stretch * 0.6), hh = ((EYE_H * att) / 2) * (1 + h.stretch);
  const cx = W / 2 + side * EYE_OFF * att + h.gx * 64 * reach * P.gaze;
  const cy = EYE_Y + h.gy * 40 * reach * P.gaze + h.hop;
  return { cx, cy, w, hh };
}

function background(ctx: CanvasRenderingContext2D, s: Study, h: HostState) {
  ctx.fillStyle = rgba(P.bg); ctx.fillRect(0, 0, W, H);
  let a = s.brand === "luxury" ? 0.05 : s.brand === "conference" ? 0.06 + h.amp * 0.08 : 0.1;
  if (P.light) a *= 0.5;
  a *= (0.7 + 0.6 * h.presence) * P.glow;
  const col = s.brand === "conference" ? eventColour(h.t * 0.05) : s.brand === "joj" ? mix(P.eye, eventColour(h.t * 0.2), h.voice * 0.6) : P.eye;
  const g = ctx.createRadialGradient(W / 2, EYE_Y, 0, W / 2, EYE_Y, 900);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

/** The logo move: the two eyes bend into the "O" (m = 1) and back out. */
function drawMorph(ctx: CanvasRenderingContext2D, col: RGB, m: number, alpha: number) {
  const k = ease(m);
  const CX = W / 2, CY = EYE_Y, C = 0.5523;
  const OL = [CX, CY - O_RY, CX - C * O_RX, CY - O_RY, CX - O_RX, CY - C * O_RY, CX - O_RX, CY, CX - O_RX, CY + C * O_RY, CX - C * O_RX, CY + O_RY, CX, CY + O_RY];
  const OR = OL.map((v, i) => (i % 2 ? v : 2 * CX - v));
  const top = CY - EYE_H / 2 + EYE_W / 2, bot = CY + EYE_H / 2 - EYE_W / 2;
  const eye = (x: number) => [x, top, x, top, x, CY - 1, x, CY, x, CY + 1, x, bot, x, bot];
  const EL = eye(CX - EYE_OFF), ER = eye(CX + EYE_OFF);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = rgba(col); ctx.lineCap = "round";
  ctx.lineWidth = lerp(EYE_W, O_SW, k);
  ctx.shadowColor = rgba(col, 0.5); ctx.shadowBlur = 50 * P.glow;
  for (const [E, O] of [[EL, OL], [ER, OR]] as const) {
    const p = E.map((v, i) => lerp(v, O[i], k));
    ctx.beginPath(); ctx.moveTo(p[0], p[1]);
    ctx.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7]);
    ctx.bezierCurveTo(p[8], p[9], p[10], p[11], p[12], p[13]);
    ctx.stroke();
  }
  ctx.restore();
}

/** m: 0 = eyes, 1 = the logo's O (used between studies). */
export function render(ctx: CanvasRenderingContext2D, s: Study, h: HostState, m = 0) {
  background(ctx, s, h);
  const breathe = 1 + Math.sin(h.t * 1.5) * 0.008;
  const att = (1 + 0.05 * h.presence + h.wobble * 0.05) * breathe;
  const eyesA = 1 - smooth(0, 0.3, m);
  if (eyesA > 0.01) {
    ctx.save(); ctx.globalAlpha = eyesA;
    for (const side of [-1, 1]) {
      ctx.save();
      switch (s.id) {
        case "orange-solid": solidEye(ctx, side, h, att, false); break;
        case "joj-teranga": solidEye(ctx, side, h, att, true); break;
        case "orange-balloon": balloonEye(ctx, side, h, att); break;
        case "lux-matrix": matrixEye(ctx, side, h, att); break;
        case "lux-geometric": gemEye(ctx, side, h, att); break;
        case "conf-talking-dots": talkingDotsEye(ctx, side, h, att); break;
      }
      ctx.restore();
    }
    ctx.restore();
  }
  if (m > 0.01) drawMorph(ctx, P.eye, m, smooth(0, 0.3, m));
}

// 1 ─ Solid stroke (Orange), and JOJ: the same with the portal's stripe colours flowing when it speaks
function solidEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number, stripes: boolean) {
  const { cx, cy, w, hh } = place(side, h, att);
  const persp = 1 + side * h.gx * 0.05; // the eye on the gaze side reads slightly closer
  const sp = makeSpine(cx, cy, w * persp, hh * persp * (1 + h.amp * 0.035), side, h.happy, 1);
  // blink: the whole stroke flattens, like the logo's own blink
  ctx.translate(0, cy); ctx.scale(1, Math.max(0.07, h.open)); ctx.translate(0, -cy);
  ctx.lineCap = "round"; ctx.lineWidth = w * persp * (1 - ease(h.happy) * 0.42);
  ctx.shadowColor = rgba(P.eye, (0.45 + 0.3 * h.presence) * clamp(P.glow, 0, 1.5)); ctx.shadowBlur = 64 * P.glow;
  const top = cy - hh, bot = cy + hh;
  const g = ctx.createLinearGradient(0, top, 0, bot);
  g.addColorStop(0, rgba(hi())); g.addColorStop(0.42, rgba(P.eye)); g.addColorStop(1, rgba(mix(P.eye, lo(), 0.5)));
  ctx.strokeStyle = g; strokeSpine(ctx, sp); ctx.stroke();
  if (stripes && h.voice > 0.01) {
    // the portal's stripe: bands of colour travelling up through the eye while it speaks
    ctx.shadowBlur = 0;
    const n = P.palette.length, flow = h.t * 0.55 * P.ripple;
    const fg = ctx.createLinearGradient(0, bot + w, 0, top - w);
    for (let i = 0; i <= 8; i++) {
      const u = i / 8;
      const c = P.palette[Math.floor((((u * 2 - flow) % 1) + 1) % 1 * n) % n];
      fg.addColorStop(u, rgba(c, h.voice));
    }
    ctx.strokeStyle = fg; ctx.globalAlpha *= 1; strokeSpine(ctx, sp); ctx.stroke();
  }
}

// 2 ─ Balloon: the same stroke, inflated (layers clipped to the body)
let balloonBuf: HTMLCanvasElement | null = null;
function balloonEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const t = h.t;
  const bob = (Math.sin(t * 1.25 + side * 0.9) * 12 + Math.sin(t * 0.5 + side) * 6) * P.bob;
  const p = place(side, h, att * (1 + Math.sin(t * 0.9 + side) * 0.012));
  const cx = p.cx, cy = p.cy + bob, w = p.w * 1.08 * (1 + (1 - Math.max(0.05, h.open)) * 0.25 + h.amp * 0.04), hh = p.hh;
  const rot = (Math.sin(t * 0.8 + side * 2) * 0.04 + h.gx * 0.06) * P.bob;
  const sp = makeSpine(0, 0, w, hh, side, h.happy, 1);
  const thin = 1 - ease(h.happy) * 0.42;

  const fl = ctx.createRadialGradient(cx, EYE_Y + 330, 0, cx, EYE_Y + 330, 180);
  fl.addColorStop(0, rgba(P.eye, 0.13 * P.glow)); fl.addColorStop(1, rgba(P.eye, 0));
  ctx.fillStyle = fl; ctx.fillRect(cx - 180, EYE_Y + 150, 360, 360);

  const B = 560;
  if (!balloonBuf) { balloonBuf = document.createElement("canvas"); balloonBuf.width = B; balloonBuf.height = B; }
  const b = balloonBuf.getContext("2d")!;
  b.setTransform(1, 0, 0, 1, 0, 0); b.clearRect(0, 0, B, B);
  b.translate(B / 2, B / 2); b.rotate(rot);
  b.lineCap = "round";
  b.lineWidth = w * thin; b.strokeStyle = rgba(lo()); strokeSpine(b, sp); b.stroke();
  b.globalCompositeOperation = "source-atop";
  // body lit from the top left, then the rubber highlight following the curve
  b.save(); b.translate(-w * 0.07, -w * 0.05); b.lineWidth = w * 0.8 * thin; b.strokeStyle = rgba(P.eye); strokeSpine(b, sp); b.stroke(); b.restore();
  b.save(); b.translate(-w * 0.14, -w * 0.08); b.lineWidth = w * 0.48 * thin; b.strokeStyle = rgba(mix(P.eye, hi(), 0.7)); strokeSpine(b, sp); b.stroke(); b.restore();
  b.save(); b.translate(-w * 0.22, -w * 0.1); b.lineWidth = w * 0.13 * thin; b.strokeStyle = "rgba(255,255,255,0.65)";
  const hl = makeSpine(0, -hh * 0.18, w, hh * 0.62, side, h.happy, 1); strokeSpine(b, hl); b.stroke(); b.restore();
  b.globalCompositeOperation = "source-over";
  const gl = along(sp, 0.93, -w * 0.18);
  b.fillStyle = "rgba(255,255,255,0.95)"; b.beginPath(); b.arc(gl.x, gl.y, w * 0.055, 0, Math.PI * 2); b.fill();

  ctx.shadowColor = rgba(P.eye, 0.25 * P.glow); ctx.shadowBlur = 40 * P.glow;
  // blink squashes the balloon (and it bulges sideways a little, above)
  const sq = Math.max(0.08, h.open);
  ctx.drawImage(balloonBuf, cx - B / 2, cy - (B / 2) * sq, B, B * sq);
  ctx.shadowBlur = 0;
}

// shared dot drawing
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: RGB, a: number, bloom = 2.6) {
  if (a <= 0.003) return;
  if (P.glow > 0.01) {
    ctx.globalAlpha = clamp(a * 0.45 * P.glow); ctx.globalCompositeOperation = P.light ? "source-over" : "lighter";
    const R = r * bloom; ctx.drawImage(sprite(col), x - R, y - R, R * 2, R * 2);
    ctx.globalCompositeOperation = "source-over";
  }
  ctx.globalAlpha = a;
  ctx.fillStyle = rgba(col); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

/** Map a dot from the upright bar (x across, y along) onto the bent spine. */
function onSpine(sp: Spine, hh: number, w: number, x: number, y: number, happy = 0): Pt {
  const L = Math.max(1, hh - w / 2);
  x *= 1 - ease(happy) * 0.42;
  const u = 0.5 - y / (2 * L); // top of the bar (y < 0) → E
  return along(sp, u, x);
}

// dots packed inside the bar (upright coordinates)
function packed(spacing: number) {
  const pts: { x: number; y: number }[] = [];
  const w = EYE_W, hh = EYE_H / 2, rowH = spacing * 0.866;
  for (let j = -Math.floor(hh / rowH); j <= Math.floor(hh / rowH); j++) {
    for (let i = -4; i <= 4; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * spacing, y = j * rowH;
      const yc = clamp(y, -hh + w / 2, hh - w / 2);
      if (Math.hypot(x, y - yc) <= w / 2 - spacing * 0.32) pts.push({ x, y });
    }
  }
  return pts;
}
const GEM = packed(25);
const DENSE = packed(21);

// blink for dots: they fade from the ends inward as the bar flattens
const dotVis = (yn: number, open: number, happy = 0) =>
  smooth(Math.abs(yn) * 0.8, Math.abs(yn) * 0.8 + 0.22, open) * (1 - ease(happy) * smooth(0.55, 0.85, Math.abs(yn)));

// 3 ─ Luxury dot-matrix: two columns of LED holes along the bar
function matrixEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const { cx, cy, w, hh } = place(side, h, att, 0.6);
  const sp = makeSpine(cx, cy, w, hh, side, h.happy, 1);
  const rows = 7, colGap = w * 0.5, r = w * 0.2, open = clamp(h.open);
  const span = hh * 2 - w * 0.5, rowGap = span / (rows - 1);
  const sweep = (h.t * 0.16 * P.sweep) % 1.6 - 0.3; // slow light passing over, like a jewellery display
  for (let i = 0; i < rows; i++) {
    const row = i - (rows - 1) / 2, rn = row / ((rows - 1) / 2);
    for (const col of [-0.5, 0.5]) {
      const q = onSpine(sp, hh, w, col * colGap, row * rowGap, h.happy);
      const y = cy + (q.y - cy) * (0.12 + 0.88 * open);
      const lean = 0.78 + 0.22 * clamp((col * h.gx * 2 + rn * h.gy) * 0.7 + 0.5); // light leans where it looks
      const pos = (q.x - (W / 2 - 300)) / 600 + rn * 0.1;
      const sweepB = 0.3 * Math.exp(-Math.pow((pos - sweep) * 5, 2));
      const breath = 0.94 + 0.06 * Math.sin(h.t * 1.1 + row * 0.6 + col * 2);
      const a = clamp(dotVis(rn, open, h.happy) * (lean * breath + sweepB)) * (0.88 + 0.12 * h.presence);
      dot(ctx, q.x, y, r * (1 + h.amp * 0.16 * (0.5 + 0.5 * Math.sin(h.t * 16 + i))), P.eye, a, 2.4);
    }
  }
}

// 4 ─ Luxury faceted dots: the bar cut into facets of light, like a stone turning
function gemEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const { cx, cy, w, hh } = place(side, h, att, 0.6);
  const sp = makeSpine(cx, cy, w, hh, side, h.happy, 1);
  const open = clamp(h.open), ang = h.t * 0.35 * P.sweep;
  for (const p of GEM) {
    const yn = p.y / (EYE_H / 2);
    const q = onSpine(sp, hh, w, p.x * att, p.y * att, h.happy);
    const facet = Math.sin(p.x * 0.07 + p.y * 0.053) * Math.PI;
    const glint = Math.pow(clamp(Math.cos(facet - ang * 2 + side * 0.4) * 0.5 + 0.5), 7);
    const lean = 0.7 + 0.3 * clamp((p.x / 60) * h.gx * 0.5 + yn * h.gy * 0.5 + 0.5);
    const a = clamp((0.35 + 0.65 * glint) * lean * dotVis(yn, open, h.happy)) * (0.85 + 0.15 * h.presence);
    dot(ctx, q.x, cy + (q.y - cy) * (0.12 + 0.88 * open), 8.5 * att * (1 + glint * 0.4 + h.amp * 0.15), mix(P.eye, WHITE, glint * 0.6), a, 3.2);
  }
}

// 5 ─ Conference: dense dots along the bar; speech ripples colour through them
function talkingDotsEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const { cx, cy, w, hh } = place(side, h, att, 0.6);
  const sp = makeSpine(cx, cy, w, hh, side, h.happy, 1);
  const open = clamp(h.open), t = h.t;
  const glowCol = h.amp > 0.02 ? eventColour(t * 0.25 + side * 0.15) : P.eye;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 2.6 * (1 - h.happy * 0.5));
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 1.4);
  g.addColorStop(0, rgba(glowCol, (0.1 + h.amp * 0.25) * P.glow)); g.addColorStop(1, rgba(glowCol, 0));
  ctx.fillStyle = g; ctx.fillRect(-w * 2, -w * 2, w * 4, w * 4);
  ctx.restore();
  for (const p of DENSE) {
    const yn = p.y / (EYE_H / 2);
    const vis = dotVis(yn, open, h.happy);
    if (vis < 0.01) continue;
    const q = onSpine(sp, hh, w, p.x * att, p.y * att, h.happy);
    const d = Math.abs(yn) * 0.8 + Math.abs(p.x) / w * 0.4; // speech travels out from the middle
    const wave = Math.sin((d * 2.6 - t * 3.4 * P.ripple) * Math.PI) * 0.5 + 0.5;
    const talk = h.amp * smooth(0.2, 0.9, wave + h.amp * 0.3);
    const col = mix(P.eye, eventColour(d * 0.7 - t * 0.35 * P.ripple + side * 0.1), clamp(talk * 1.4));
    const lens = 1 + 0.25 * clamp(1 - Math.hypot(p.x / w - h.gx * 0.3, yn - h.gy * 0.6) * 1.6); // gaze bulges the dots
    const idle = 0.62 + 0.15 * (Math.sin(t * 0.9 - d * 3 + side) * 0.5 + 0.5);
    const a = vis * clamp(idle + talk * 0.5) * (0.85 + 0.15 * h.presence);
    dot(ctx, q.x, cy + (q.y - cy) * (0.12 + 0.88 * open), 6.2 * att * lens * (1 + talk * 0.55), col, a, 2.2);
  }
}
