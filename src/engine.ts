// SITO-E eye studies — animation engine.
// One shared "host" (blink, gaze, attention, talking, happiness) drives every
// study; each study only changes how the eyes are rendered (the uniform).

export type StudyId =
  | "orange-solid"
  | "orange-glass"
  | "orange-balloon"
  | "lux-matrix"
  | "lux-geometric"
  | "conf-talking-dots"
  | "conf-glass-gradient";

export type Brand = "orange" | "luxury" | "conference";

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
  { id: "orange-glass", brand: "orange", title: "Orange · Glass eyes", note: "The logo's eyes as glass rods: the light inside refracts as they look around.", tempo: 1 },
  { id: "orange-balloon", brand: "orange", title: "Orange · Balloon eyes", note: "The logo's eyes, inflated: they bob, squash on a blink and jiggle when someone comes close.", tempo: 1 },
  { id: "lux-matrix", brand: "luxury", title: "Luxury · Dot-matrix eyes", note: "Two columns of LED holes filling the logo's bar. Slower and warmer.", tempo: 1.45 },
  { id: "lux-geometric", brand: "luxury", title: "Luxury · Faceted dots", note: "The logo's bar cut into facets of light, like a stone turning.", tempo: 1.45 },
  { id: "conf-talking-dots", brand: "conference", title: "CICAD conference · Talking dots", note: "Dense dots filling the logo's bars. When SITO-E speaks, colour ripples through them.", tempo: 1 },
  { id: "conf-glass-gradient", brand: "conference", title: "CICAD conference · Gradient glass", note: "Glass rods holding the event's moving colours; the screen around them stays calm.", tempo: 1 },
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
  happy: number;     // how strong the smile-squint is
  attract: boolean;  // play the visitor scene when nobody touches it
  morph: number;     // seconds for the eyes ↔ O transition
}

export const DEFAULTS: Record<Brand, Settings> = {
  orange: { eye: hex("#FF7900"), bg: hex("#000000"), palette: [hex("#FF3D7F"), hex("#FF8A00"), hex("#00C2FF"), hex("#7A5CFF")], speed: 1, blinkEvery: 3.8, gaze: 1, gazeSpeed: 1, glow: 1, bob: 1, sweep: 1, ripple: 1, happy: 1, attract: true, morph: 0.56 },
  luxury: { eye: hex("#F2E7D3"), bg: hex("#0B0A09"), palette: [hex("#F2E7D3"), hex("#D8C3A0"), hex("#FFFFFF"), hex("#B9A27E")], speed: 1, blinkEvery: 4.6, gaze: 0.8, gazeSpeed: 0.8, glow: 0.9, bob: 1, sweep: 1, ripple: 1, happy: 0.8, attract: true, morph: 0.8 },
  conference: { eye: hex("#FFFFFF"), bg: hex("#000000"), palette: [hex("#FF3D7F"), hex("#FF8A00"), hex("#00C2FF"), hex("#7A5CFF")], speed: 1, blinkEvery: 3.8, gaze: 1, gazeSpeed: 1, glow: 1, bob: 1, sweep: 1, ripple: 1, happy: 1, attract: true, morph: 0.56 },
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
}

export class Host {
  private openS = new Spring(1, 900, 48);
  private gx = new Spring(0, 220, 26);
  private gy = new Spring(0, 220, 26);
  private pres = new Spring(0, 40, 12);
  private ampS = new Spring(0, 400, 30);
  private happyS = new Spring(0, 60, 13);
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

    // happy squint at the end of a greeting and while someone is close + talking finished
    const endingGreet = this.talkUntil > 0 && t > this.talkUntil - 0.6 * tp && t < this.talkUntil + 1.6 * tp;
    this.happyS.target = endingGreet ? 0.8 * P.happy : 0;
    this.happyS.step(dt);

    // ----- gaze -----
    if (this.visitor) {
      this.gx.k = (120 * P.gazeSpeed ** 2) / tp; this.gy.k = this.gx.k;
      this.gx.target = clamp(this.visitor.x * 0.9, -1, 1);
      this.gy.target = clamp(this.visitor.y * 0.8, -1, 1);
    } else {
      this.gx.k = (260 * P.gazeSpeed ** 2) / tp; this.gy.k = this.gx.k;
      if (t > this.nextSaccade) {
        // idle: look around the hall, with small fixations
        const big = Math.random() < 0.35;
        this.gx.target = big ? rand(-0.9, 0.9) : clamp(this.gx.target + rand(-0.25, 0.25), -0.8, 0.8);
        this.gy.target = big ? rand(-0.5, 0.6) : clamp(this.gy.target + rand(-0.15, 0.15), -0.5, 0.6);
        this.nextSaccade = t + rand(0.9, 3.2) * tp;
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

function capsule(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, h: number) {
  ctx.beginPath(); ctx.roundRect(cx - w / 2, cy - h / 2, w, h, w / 2);
}

/** Happy squint: an upward curve cuts the bottom of each bar (∩). */
function happyClip(ctx: CanvasRenderingContext2D, cx: number, cy: number, w: number, hh: number, happy: number) {
  if (happy < 0.01) return;
  ctx.beginPath();
  ctx.rect(cx - w * 4, cy - hh * 3, w * 8, hh * 6);
  ctx.ellipse(cx, cy + hh * (1.95 - 1.05 * happy), w * 0.95, hh * 0.9, 0, 0, Math.PI * 2);
  ctx.clip("evenodd");
}

/** Where each eye sits this frame. The whole face shifts toward the gaze. */
function place(side: number, h: HostState, att: number, reach = 1) {
  const w = EYE_W * att, hh = (EYE_H * att) / 2;
  const cx = W / 2 + side * EYE_OFF * att + h.gx * 64 * reach * P.gaze;
  const cy = EYE_Y + h.gy * 40 * reach * P.gaze - h.happy * 16;
  return { cx, cy, w, hh };
}

function accent(s: Study, t: number): RGB {
  if (s.brand === "conference") return eventColour(t * 0.05);
  return P.eye;
}

function background(ctx: CanvasRenderingContext2D, s: Study, h: HostState) {
  ctx.fillStyle = rgba(P.bg); ctx.fillRect(0, 0, W, H);
  let a = s.brand === "luxury" ? 0.05 : s.brand === "conference" ? 0.06 + h.amp * 0.08 : 0.1;
  a *= (0.7 + 0.6 * h.presence) * P.glow;
  const col = accent(s, h.t);
  const g = ctx.createRadialGradient(W / 2, EYE_Y, 0, W / 2, EYE_Y, 900);
  g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

/** The logo move: the two eyes bend into the "O" (m = 1) and back out. */
function drawMorph(ctx: CanvasRenderingContext2D, col: RGB, m: number, alpha: number) {
  const k = m < 0.5 ? 4 * m * m * m : 1 - Math.pow(-2 * m + 2, 3) / 2;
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
  const att = 1 + 0.05 * h.presence + h.wobble * 0.05;
  const eyesA = 1 - smooth(0, 0.3, m);
  if (eyesA > 0.01) {
    ctx.save(); ctx.globalAlpha = eyesA;
    for (const side of [-1, 1]) {
      ctx.save();
      switch (s.id) {
        case "orange-solid": solidEye(ctx, side, h, att); break;
        case "orange-glass": glassEye(ctx, side, h, att, "orange"); break;
        case "orange-balloon": balloonEye(ctx, side, h, att); break;
        case "lux-matrix": matrixEye(ctx, side, h, att); break;
        case "lux-geometric": gemEye(ctx, side, h, att); break;
        case "conf-talking-dots": talkingDotsEye(ctx, side, h, att); break;
        case "conf-glass-gradient": glassEye(ctx, side, h, att, "event"); break;
      }
      ctx.restore();
    }
    ctx.restore();
  }
  if (m > 0.01) drawMorph(ctx, P.eye, m, smooth(0, 0.3, m));
}

// 1 ─ Solid: the logo's eyes, lit in Orange
function solidEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const { cx, cy, w, hh } = place(side, h, att);
  const persp = 1 + side * h.gx * 0.06; // the eye on the gaze side reads slightly closer
  const sy = Math.max(0.03, h.open) * persp * (1 + h.amp * 0.04), sx = persp * (1 + (1 - h.open) * 0.12);
  ctx.save();
  happyClip(ctx, cx, cy, w, hh, h.happy);
  ctx.translate(cx, cy); ctx.scale(sx, sy);
  ctx.shadowColor = rgba(P.eye, 0.5 + 0.3 * h.presence); ctx.shadowBlur = 70 * P.glow * (1 - 0.6 * h.happy);
  const g = ctx.createLinearGradient(0, -hh, 0, hh);
  g.addColorStop(0, rgba(hi())); g.addColorStop(0.4, rgba(P.eye)); g.addColorStop(1, rgba(mix(P.eye, lo(), 0.45)));
  ctx.fillStyle = g; capsule(ctx, 0, 0, w, hh * 2); ctx.fill();
  ctx.restore();
}

// 2 & 7 ─ Glass rods: same silhouette, light refracting inside
function glassEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number, fill: "orange" | "event") {
  const { cx, cy, w, hh } = place(side, h, att, 0.6);
  const open = Math.max(0.03, h.open);
  const tint = fill === "orange" ? P.eye : eventColour(h.t * 0.07 + side * 0.2);

  // light pooled on the floor below
  const refl = ctx.createRadialGradient(cx, EYE_Y + 330, 0, cx, EYE_Y + 330, 200);
  refl.addColorStop(0, rgba(tint, 0.14 * open)); refl.addColorStop(1, rgba(tint, 0));
  ctx.fillStyle = refl; ctx.fillRect(cx - 200, EYE_Y + 130, 400, 400);

  ctx.save();
  happyClip(ctx, cx, cy, w, hh, h.happy);
  ctx.translate(cx, cy); ctx.scale(1, open); ctx.translate(-cx, -cy);
  capsule(ctx, cx, cy, w, hh * 2); ctx.clip();

  ctx.fillStyle = rgba(mix(fill === "orange" ? P.eye : P.palette[2], P.bg, 0.88));
  ctx.fillRect(cx - w, cy - hh, w * 2, hh * 2);

  // the light inside moves further than the rod does: refraction
  const ix = cx + h.gx * w * 0.35, iy = cy + h.gy * hh * 0.55;
  if (fill === "orange") {
    ctx.save(); ctx.translate(ix, iy); ctx.scale(1, 2.6);
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.95);
    core.addColorStop(0, rgba(mix(hi(), [255, 255, 255], 0.45))); core.addColorStop(0.3, rgba(hi(), 0.95));
    core.addColorStop(0.65, rgba(P.eye, 0.8)); core.addColorStop(1, rgba(lo(), 0));
    ctx.fillStyle = core; ctx.fillRect(-w * 2, -w * 2, w * 4, w * 4);
    ctx.restore();
  } else {
    ctx.globalCompositeOperation = "lighter";
    const speed = (0.35 + h.amp * 1.4) * P.ripple;
    for (let i = 0; i < 4; i++) {
      const a = h.t * speed * (0.6 + i * 0.17) + i * 1.7 + side;
      const bx = ix + Math.cos(a) * w * 0.35, by = iy + Math.sin(a * 1.3) * hh * 0.55;
      ctx.save(); ctx.translate(bx, by); ctx.scale(1, 1.8);
      const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.9);
      gg.addColorStop(0, rgba(P.palette[i % P.palette.length], 0.85 + h.amp * 0.15)); gg.addColorStop(1, rgba(P.palette[i % P.palette.length], 0));
      ctx.fillStyle = gg; ctx.fillRect(-w * 2, -w * 2, w * 4, w * 4);
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
  }
  // a glass rod is darker at its edges and bright down one side
  const edge = ctx.createLinearGradient(cx - w / 2, 0, cx + w / 2, 0);
  edge.addColorStop(0, "rgba(0,0,0,0.6)"); edge.addColorStop(0.22, "rgba(0,0,0,0)");
  edge.addColorStop(0.78, "rgba(0,0,0,0)"); edge.addColorStop(1, "rgba(0,0,0,0.7)");
  ctx.fillStyle = edge; ctx.fillRect(cx - w, cy - hh, w * 2, hh * 2);
  const streakX = cx - w * 0.2 - h.gx * w * 0.08;
  const st = ctx.createLinearGradient(streakX - w * 0.1, 0, streakX + w * 0.1, 0);
  st.addColorStop(0, "rgba(255,255,255,0)"); st.addColorStop(0.5, "rgba(255,255,255,0.55)"); st.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = st; ctx.fillRect(streakX - w * 0.1, cy - hh * 0.72, w * 0.2, hh * 1.05);
  ctx.fillStyle = "rgba(255,255,255,0.9)";
  ctx.beginPath(); ctx.arc(cx + w * 0.16 - h.gx * w * 0.05, cy - hh + w * 0.34, w * 0.05, 0, Math.PI * 2); ctx.fill();
  ctx.restore();

  ctx.save();
  happyClip(ctx, cx, cy, w, hh, h.happy);
  ctx.translate(cx, cy); ctx.scale(1, open); ctx.translate(-cx, -cy);
  capsule(ctx, cx, cy, w - 2, hh * 2 - 2);
  const rim = ctx.createLinearGradient(0, cy - hh, 0, cy + hh);
  rim.addColorStop(0, "rgba(255,255,255,0.6)"); rim.addColorStop(0.5, "rgba(255,255,255,0.06)"); rim.addColorStop(1, "rgba(255,255,255,0.3)");
  ctx.strokeStyle = rim; ctx.lineWidth = 2.5; ctx.stroke();
  ctx.restore();
}

// 3 ─ Balloon: the same bars, inflated
function balloonEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const t = h.t;
  const bob = (Math.sin(t * 1.25 + side * 0.9) * 12 + Math.sin(t * 0.5 + side) * 6) * P.bob;
  const breathe = 1 + Math.sin(t * 0.9 + side) * 0.015;
  const p = place(side, h, att * breathe);
  const cx = p.cx, cy = p.cy + bob, w = p.w * 1.08, hh = p.hh;
  const open = Math.max(0.05, h.open);
  const sy = open * (1 - h.amp * 0.04), sx = 1 + (1 - open) * 0.3 + h.amp * 0.05; // volume is kept
  const rot = Math.sin(t * 0.8 + side * 2) * 0.04 + h.gx * 0.06;

  const fl = ctx.createRadialGradient(cx, EYE_Y + 330, 0, cx, EYE_Y + 330, 180);
  fl.addColorStop(0, rgba(P.eye, 0.13)); fl.addColorStop(1, rgba(P.eye, 0));
  ctx.fillStyle = fl; ctx.fillRect(cx - 180, EYE_Y + 150, 360, 360);

  ctx.save();
  happyClip(ctx, cx, cy, w, hh, h.happy);
  ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(sx, sy);
  // round shading across the width, light from the top left
  const body = ctx.createLinearGradient(-w / 2, 0, w / 2, 0);
  body.addColorStop(0, rgba(lo())); body.addColorStop(0.3, rgba(hi()));
  body.addColorStop(0.55, rgba(P.eye)); body.addColorStop(1, rgba(mix(lo(), [0, 0, 0], 0.25)));
  ctx.fillStyle = body; capsule(ctx, 0, 0, w, hh * 2); ctx.fill();
  const shade = ctx.createLinearGradient(0, -hh, 0, hh);
  shade.addColorStop(0, "rgba(255,230,200,0.35)"); shade.addColorStop(0.35, "rgba(0,0,0,0)"); shade.addColorStop(1, "rgba(60,20,0,0.35)");
  ctx.fillStyle = shade; capsule(ctx, 0, 0, w, hh * 2); ctx.fill();
  // stretched highlight + glint, like rubber
  const hx = -w * 0.18 - h.gx * w * 0.05;
  const hl = ctx.createLinearGradient(hx - w * 0.1, 0, hx + w * 0.1, 0);
  hl.addColorStop(0, "rgba(255,255,255,0)"); hl.addColorStop(0.5, "rgba(255,255,255,0.7)"); hl.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = hl; capsule(ctx, hx, -hh * 0.3, w * 0.2, hh * 0.95); ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.95)";
  ctx.beginPath(); ctx.arc(hx + w * 0.02, -hh + w * 0.42, w * 0.06, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// shared dot drawing
function dot(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, col: RGB, a: number, bloom = 2.6) {
  if (a <= 0.003) return;
  ctx.globalAlpha = clamp(a * 0.55 * P.glow); ctx.globalCompositeOperation = "lighter";
  const R = r * bloom; ctx.drawImage(sprite(col), x - R, y - R, R * 2, R * 2);
  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = a;
  ctx.fillStyle = rgba(col); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.globalAlpha = 1;
}

// 4 ─ Luxury dot-matrix: two columns of LED holes filling the logo bar
function matrixEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const { cx, cy, w, hh } = place(side, h, att, 0.6);
  const rows = 7, colGap = w * 0.5, r = w * 0.2;
  const rowGap = (hh * 2 - w * 0.5) / (rows - 1);
  const open = clamp(h.open);
  const sweep = (h.t * 0.16 * P.sweep) % 1.6 - 0.3; // slow light passing over, like a jewellery display
  for (let i = 0; i < rows; i++) {
    const row = i - (rows - 1) / 2, rn = row / ((rows - 1) / 2); // -1..1
    for (const col of [-0.5, 0.5]) {
      // blink: rows go dark from the ends inward, and the bar closes up
      const vis = smooth(Math.abs(rn) * 0.85, Math.abs(rn) * 0.85 + 0.2, open);
      const happyCut = 1 - smooth(0.05, 0.4, h.happy * 1.2 - (1 - rn) * 0.45);
      const x = cx + col * colGap;
      const y = cy + row * rowGap * (0.15 + 0.85 * open);
      const lean = 0.78 + 0.22 * clamp((col * h.gx * 2 + rn * h.gy) * 0.7 + 0.5); // light leans where it looks
      const pos = (x - (W / 2 - 300)) / 600 + rn * 0.1;
      const sweepB = 0.3 * Math.exp(-Math.pow((pos - sweep) * 5, 2));
      const breath = 0.94 + 0.06 * Math.sin(h.t * 1.1 + row * 0.6 + col * 2);
      const a = clamp(vis * happyCut * (lean * breath + sweepB)) * (0.88 + 0.12 * h.presence);
      dot(ctx, x, y, r * (1 + h.amp * 0.18 * (0.5 + 0.5 * Math.sin(h.t * 18 + i))), P.eye, a, 2.4);
    }
  }
}

// dots packed inside the bar, reused by 5 and 6
function packed(spacing: number) {
  const pts: { x: number; y: number }[] = [];
  const w = EYE_W, hh = EYE_H / 2, rowH = spacing * 0.866;
  for (let j = -Math.floor(hh / rowH); j <= Math.floor(hh / rowH); j++) {
    for (let i = -4; i <= 4; i++) {
      const x = (i + (j % 2 ? 0.5 : 0)) * spacing, y = j * rowH;
      // inside the capsule, with a margin
      const yc = clamp(y, -hh + w / 2, hh - w / 2);
      if (Math.hypot(x, y - yc) <= w / 2 - spacing * 0.32) pts.push({ x, y });
    }
  }
  return pts;
}
const GEM = packed(25);
const DENSE = packed(21);

// 5 ─ Luxury geometric: the bar cut into facets of light, like a stone
function gemEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const { cx, cy, hh } = place(side, h, att, 0.6);
  const open = clamp(h.open), ang = h.t * 0.35 * P.sweep;
  for (const p of GEM) {
    const yn = p.y / (EYE_H / 2);
    const vis = smooth(Math.abs(yn) * 0.85, Math.abs(yn) * 0.85 + 0.2, open) * (1 - smooth(0.05, 0.4, h.happy * 1.2 - (1 - yn) * 0.45));
    const facet = Math.sin(p.x * 0.07 + p.y * 0.053) * Math.PI;
    const glint = Math.pow(clamp(Math.cos(facet - ang * 2 + side * 0.4) * 0.5 + 0.5), 7);
    const lean = 0.7 + 0.3 * clamp((p.x / 60) * h.gx * 0.5 + yn * h.gy * 0.5 + 0.5);
    const a = clamp((0.35 + 0.65 * glint) * lean * vis) * (0.85 + 0.15 * h.presence);
    dot(ctx, cx + p.x * att, cy + p.y * att * (0.12 + 0.88 * open), 8.5 * att * (1 + glint * 0.4 + h.amp * 0.15), mix(P.eye, WHITE, glint * 0.6), a, 3.2);
  }
  void hh;
}

// 6 ─ Conference: dense dots in the bar; speech ripples colour through them
function talkingDotsEye(ctx: CanvasRenderingContext2D, side: number, h: HostState, att: number) {
  const { cx, cy, w, hh } = place(side, h, att, 0.6);
  const open = clamp(h.open), t = h.t;
  const glowCol = h.amp > 0.02 ? eventColour(t * 0.25 + side * 0.15) : P.eye;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 2.6);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 1.4);
  g.addColorStop(0, rgba(glowCol, 0.1 + h.amp * 0.25)); g.addColorStop(1, rgba(glowCol, 0));
  ctx.fillStyle = g; ctx.fillRect(-w * 2, -w * 2, w * 4, w * 4);
  ctx.restore();
  for (const p of DENSE) {
    const yn = p.y / (EYE_H / 2);
    const vis = smooth(Math.abs(yn) * 0.85, Math.abs(yn) * 0.85 + 0.2, open) * (1 - smooth(0.05, 0.4, h.happy * 1.2 - (1 - yn) * 0.45));
    if (vis < 0.01) continue;
    // speech travels out from the middle of the bar, up and down
    const d = Math.abs(yn) * 0.8 + Math.abs(p.x) / w * 0.4;
    const wave = Math.sin((d * 2.6 - t * 3.4 * P.ripple) * Math.PI) * 0.5 + 0.5;
    const talk = h.amp * smooth(0.2, 0.9, wave + h.amp * 0.3);
    const col = mix(P.eye, eventColour(d * 0.7 - t * 0.35 + side * 0.1), clamp(talk * 1.4));
    const lens = 1 + 0.25 * clamp(1 - Math.hypot(p.x / w - h.gx * 0.3, yn - h.gy * 0.6) * 1.6); // gaze bulges the dots
    const idle = 0.62 + 0.15 * (Math.sin(t * 0.9 - d * 3 + side) * 0.5 + 0.5);
    const a = vis * clamp(idle + talk * 0.5) * (0.85 + 0.15 * h.presence);
    dot(ctx, cx + p.x * att, cy + p.y * att * (0.12 + 0.88 * open), 6.2 * att * lens * (1 + talk * 0.55), col, a, 2.2);
  }
  void hh;
}
