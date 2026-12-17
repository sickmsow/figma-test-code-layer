import { useEffect, useRef, useState } from "react";
import { Host, STUDIES, W, H, render, DEFAULTS, LIGHT, P, setSettings, hexToRgb, rgbToHex, type Settings, type Study } from "./engine";
import { BRAND } from "./brand";

const COPY: Record<Study["brand"], { name: string; logo: string; caption: string; cta: string; venue?: string }> = {
  orange: { name: "Orange", logo: "Client logo", caption: "Bonjour ! Je suis SITO-E. Je peux vous aider ?", cta: "Touchez l'écran pour commencer" },
  luxury: { name: "Luxury showroom", logo: "Client logo", caption: "Welcome. Shall I show you the collection?", cta: "Tap to begin" },
  joj: { name: "JOJ Dakar 2026", logo: "Event logo", caption: "Dalal ak jàmm ! Bienvenue aux JOJ Dakar 2026.", cta: "Touchez pour commencer · Tap to start" },
  conference: { name: "CICAD conference", logo: "Event logo", caption: "Bienvenue. Je vous guide jusqu'à votre salle ?", cta: "Touchez pour commencer · Tap to start", venue: "at CICAD" },
};

const MINE = STUDIES.filter((s) => s.brand === BRAND);
const KEY = `sitoe-eyes-${BRAND}`;

type Saved = { settings: Settings; study: number };
function load(): Saved {
  const d = DEFAULTS[BRAND];
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) { const v = JSON.parse(raw) as Saved; return { settings: { ...d, ...v.settings }, study: Math.min(v.study ?? 0, MINE.length - 1) }; }
  } catch { /* storage unavailable: use defaults */ }
  return { settings: { ...d, palette: [...d.palette] }, study: 0 };
}

export default function App() {
  const initial = useRef(load()).current;
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const host = useRef(new Host());
  const [settings, setS] = useState<Settings>(initial.settings);
  const [idx, setIdx] = useState(initial.study);
  const [shownIdx, setShownIdx] = useState(initial.study);
  const [panel, setPanel] = useState(true);
  const [scale, setScale] = useState(1);
  const [copied, setCopied] = useState(false);
  const pending = useRef<number | null>(null);
  const shown = useRef(initial.study);
  const morph = useRef<{ phase: "none" | "in" | "hold" | "out"; t: number }>({ phase: "hold", t: 0.2 });

  setSettings(settings); // the engine reads live values every frame

  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ settings, study: idx })); } catch { /* ignore */ }
  }, [settings, idx]);

  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit(); window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const replayO = () => { if (morph.current.phase === "none") morph.current = { phase: "in", t: 0 }; };
  const go = (n: number) => {
    const next = (n + MINE.length) % MINE.length;
    setIdx(next); pending.current = next; replayO();
  };
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => setS((s) => ({ ...s, [k]: v }));

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === "INPUT") return;
      if (e.key === " ") { e.preventDefault(); host.current.say(3); }
      else if (e.key.toLowerCase() === "t") setPanel((p) => !p);
      else if (e.key.toLowerCase() === "o") replayO();
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  useEffect(() => {
    const c = canvas.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr;
    const ctx = c.getContext("2d")!;
    let last = performance.now(), raf = 0;
    const loop = (now: number) => {
      const rdt = Math.min(0.05, (now - last) / 1000); last = now;
      const h = host.current;
      h.tempo = MINE[shown.current].tempo;
      const s = h.step(rdt * P.speed);
      // the logo move: eyes → O → eyes
      const mo = morph.current; let m = 0; mo.t += rdt;
      const inT = Math.max(0.15, P.morph), outT = inT * 1.25;
      if (mo.phase === "in") { m = Math.min(1, mo.t / inT); if (m >= 1) { mo.phase = "hold"; mo.t = 0; } }
      if (mo.phase === "hold") {
        m = 1;
        if (pending.current !== null) { shown.current = pending.current; pending.current = null; setShownIdx(shown.current); }
        if (mo.t > inT * 0.8) { mo.phase = "out"; mo.t = 0; }
      }
      if (mo.phase === "out") { m = 1 - Math.min(1, mo.t / outT); if (m <= 0) { mo.phase = "none"; mo.t = 0; } }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(ctx, MINE[shown.current], s, m);
      const el = captionRef.current;
      if (el) {
        const words = el.querySelectorAll<HTMLSpanElement>("span");
        const n = s.caption > 0 ? Math.ceil(s.caption * words.length) : words.length;
        words.forEach((w, i) => { w.style.opacity = s.caption > 0 ? (i < n ? "1" : "0.18") : "0.92"; });
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  const toStage = (e: React.PointerEvent) => {
    const r = stage.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 2 - 1, y: ((e.clientY - r.top) / r.height) * 2 - 1 };
  };

  const study = MINE[shownIdx];
  const copy = COPY[BRAND];
  const accent = BRAND === "conference" ? rgbToHex(settings.palette[0]) : rgbToHex(settings.eye);
  const short = (s: Study) => s.title.split("·")[1]?.trim() ?? s.title;

  const copySettings = async () => {
    const out = { brand: BRAND, study: MINE[idx].id, ...settings, eye: rgbToHex(settings.eye), bg: rgbToHex(settings.bg), palette: settings.palette.map(rgbToHex) };
    try { await navigator.clipboard.writeText(JSON.stringify(out, null, 2)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  };

  return (
    <div className="viewport">
      <div
        ref={stage}
        className={`stage brand-${BRAND}${settings.light ? " light" : ""}`}
        style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})`, ["--accent" as string]: accent }}
        onPointerMove={(e) => host.current.setPointer(toStage(e))}
        onPointerLeave={() => host.current.setPointer(null)}
        onPointerDown={(e) => { host.current.setPointer(toStage(e)); host.current.say(3); }}
      >
        <canvas ref={canvas} style={{ width: W, height: H }} />
        <div className="logo-slot">{copy.logo}</div>
        {copy.venue && <div className="venue">{copy.venue}</div>}
        <div className="bottom">
          <div className="caption" ref={captionRef}>{copy.caption.split(" ").map((w, i) => <span key={i}>{w} </span>)}</div>
          <div className="cta">{copy.cta}</div>
        </div>
      </div>

      {!panel && <button className="tune-open" onClick={() => setPanel(true)}>Tune</button>}

      {panel && (
        <aside className="panel" onPointerDown={(e) => e.stopPropagation()}>
          <header>
            <div><small>SITO-E · {copy.name}</small><b>{short(study)}</b></div>
            <button className="x" onClick={() => setPanel(false)} aria-label="Hide panel">×</button>
          </header>

          {MINE.length > 1 && <section>
            <h4>Material</h4>
            <div className="seg">
              {MINE.map((s, i) => <button key={s.id} className={i === idx ? "on" : ""} onClick={() => go(i)}>{short(s)}</button>)}
            </div>
            <p className="note">{study.note}</p>
          </section>}
          {MINE.length === 1 && <p className="note">{study.note}</p>}

          <section>
            <h4>Colour</h4>
            <div className="seg">
              <button className={!settings.light ? "on" : ""} onClick={() => setS((s) => ({ ...s, light: false, eye: DEFAULTS[BRAND].eye, bg: DEFAULTS[BRAND].bg }))}>Dark</button>
              <button className={settings.light ? "on" : ""} onClick={() => setS((s) => ({ ...s, light: true, eye: LIGHT[BRAND].eye, bg: LIGHT[BRAND].bg }))}>Light</button>
            </div>
            <Colour label="Eyes" value={settings.eye} onChange={(v) => set("eye", v)} />
            <Colour label="Screen" value={settings.bg} onChange={(v) => set("bg", v)} />
            {(BRAND === "conference" || BRAND === "joj") && (
              <div className="row"><span>{BRAND === "joj" ? "Stripe colours" : "Event colours"}</span>
                <div className="swatches">
                  {settings.palette.map((c, i) => (
                    <input key={i} type="color" value={rgbToHex(c)} onChange={(e) => set("palette", settings.palette.map((p, j) => (j === i ? hexToRgb(e.target.value) : p)))} />
                  ))}
                </div>
              </div>
            )}
          </section>

          <section>
            <h4>Animation</h4>
            <Slider label="Speed" min={0.25} max={2} step={0.05} value={settings.speed} onChange={(v) => set("speed", v)} fmt={(v) => `${v.toFixed(2)}×`} />
            <Slider label="Blink every" min={1} max={10} step={0.1} value={settings.blinkEvery} onChange={(v) => set("blinkEvery", v)} fmt={(v) => `${v.toFixed(1)} s`} />
            <Slider label="Look-around range" min={0} max={2} step={0.05} value={settings.gaze} onChange={(v) => set("gaze", v)} />
            <Slider label="Look-around speed" min={0.3} max={2} step={0.05} value={settings.gazeSpeed} onChange={(v) => set("gazeSpeed", v)} />
            <Slider label="Glow" min={0} max={2} step={0.05} value={settings.glow} onChange={(v) => set("glow", v)} />
            <Slider label="Greeting hop" min={0} max={2} step={0.05} value={settings.happy} onChange={(v) => set("happy", v)} />
            <Slider label="Eyes ↔ O transition" min={0.2} max={2} step={0.05} value={settings.morph} onChange={(v) => set("morph", v)} fmt={(v) => `${v.toFixed(2)} s`} />
            {study.id === "orange-balloon" && <Slider label="Balloon float" min={0} max={3} step={0.05} value={settings.bob} onChange={(v) => set("bob", v)} />}
            {BRAND === "luxury" && <Slider label="Light sweep" min={0} max={3} step={0.05} value={settings.sweep} onChange={(v) => set("sweep", v)} />}
            {(BRAND === "conference" || BRAND === "joj") && <Slider label="Colour flow" min={0} max={3} step={0.05} value={settings.ripple} onChange={(v) => set("ripple", v)} />}
            <label className="row check"><span>Play visitor scene when idle</span><input type="checkbox" checked={settings.attract} onChange={(e) => set("attract", e.target.checked)} /></label>
          </section>

          <section className="actions">
            <button onClick={() => host.current.say(3)}>Talk</button>
            <button onClick={replayO}>Play O</button>
            <button onClick={() => { const d = DEFAULTS[BRAND]; setS({ ...d, palette: [...d.palette] }); }}>Reset</button>
            <button className="primary" onClick={copySettings}>{copied ? "Copied" : "Copy settings"}</button>
          </section>
          <p className="keys">Pointer: visitor · Click or Space: talk · O: logo move · T: hide panel</p>
        </aside>
      )}
    </div>
  );
}

function Slider({ label, min, max, step, value, onChange, fmt }: { label: string; min: number; max: number; step: number; value: number; onChange: (v: number) => void; fmt?: (v: number) => string }) {
  return (
    <label className="row slider">
      <span>{label}</span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
      <output>{fmt ? fmt(value) : value.toFixed(2)}</output>
    </label>
  );
}

function Colour({ label, value, onChange }: { label: string; value: [number, number, number]; onChange: (v: [number, number, number]) => void }) {
  const hx = rgbToHex(value);
  return (
    <label className="row">
      <span>{label}</span>
      <span className="colour"><input type="color" value={hx} onChange={(e) => onChange(hexToRgb(e.target.value))} /><code>{hx.toUpperCase()}</code></span>
    </label>
  );
}
