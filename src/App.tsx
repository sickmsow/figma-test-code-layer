import { useEffect, useRef, useState } from "react";
import { Host, STUDIES, W, H, render, type Study } from "./engine";

const COPY: Record<Study["brand"], { logo: string; caption: string; cta: string; venue?: string }> = {
  orange: { logo: "Client logo", caption: "Bonjour ! Je suis SITO-E. Je peux vous aider ?", cta: "Touchez l'écran pour commencer" },
  luxury: { logo: "Client logo", caption: "Welcome. Shall I show you the collection?", cta: "Tap to begin" },
  conference: { logo: "Event logo", caption: "Bienvenue. Je vous guide jusqu'à votre salle ?", cta: "Touchez pour commencer · Tap to start", venue: "at CICAD" },
};

const AUTO_ADVANCE = 16; // seconds per study when nobody touches the controls

export default function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLDivElement>(null);
  const host = useRef(new Host());
  const [idx, setIdx] = useState(0);
  const [auto, setAuto] = useState(true);
  const [scale, setScale] = useState(1);
  const pending = useRef<number | null>(null);
  const morph = useRef<{ phase: "none" | "in" | "hold" | "out"; t: number }>({ phase: "hold", t: 0.6 });
  const idxRef = useRef(0);
  const shown = useRef(0); // study currently drawn (changes mid-blink)
  const [shownIdx, setShownIdx] = useState(0);

  // fit 1920×1080 into whatever size the layer is
  useEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / W, window.innerHeight / H));
    fit(); window.addEventListener("resize", fit);
    return () => window.removeEventListener("resize", fit);
  }, []);

  const go = (n: number, manual = true) => {
    const next = (n + STUDIES.length) % STUDIES.length;
    idxRef.current = next; setIdx(next);
    pending.current = next; // the eyes fold into the logo's O, then open as the next study
    if (morph.current.phase === "none" || morph.current.phase === "out") morph.current = { phase: "in", t: 0 };
    if (manual) setAuto(false);
  };

  // auto-advance
  useEffect(() => {
    if (!auto) return;
    const id = setInterval(() => go(idxRef.current + 1, false), AUTO_ADVANCE * 1000);
    return () => clearInterval(id);
  }, [auto]);

  // keyboard
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go(idxRef.current + 1);
      else if (e.key === "ArrowLeft") go(idxRef.current - 1);
      else if (e.key === " ") { e.preventDefault(); host.current.say(3); }
      else if (/^[1-7]$/.test(e.key)) go(Number(e.key) - 1);
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  // render loop
  useEffect(() => {
    const c = canvas.current!;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    c.width = W * dpr; c.height = H * dpr;
    const ctx = c.getContext("2d")!;
    let last = performance.now(), raf = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const h = host.current;
      h.tempo = STUDIES[shown.current].tempo;
      const s = h.step(dt);
      // logo transition: eyes → O → next study's eyes
      const mo = morph.current; let m = 0;
      mo.t += dt;
      if (mo.phase === "in") { m = Math.min(1, mo.t / 0.56); if (m >= 1) { mo.phase = "hold"; mo.t = 0; } }
      if (mo.phase === "hold") {
        m = 1;
        if (pending.current !== null) { shown.current = pending.current; pending.current = null; setShownIdx(shown.current); }
        if (mo.t > 0.45) { mo.phase = "out"; mo.t = 0; }
      }
      if (mo.phase === "out") { m = 1 - Math.min(1, mo.t / 0.7); if (m <= 0) { mo.phase = "none"; mo.t = 0; } }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      render(ctx, STUDIES[shown.current], s, m);
      // captions follow the voice word by word (captions are always on)
      const el = captionRef.current;
      if (el) {
        const words = el.querySelectorAll<HTMLSpanElement>("span");
        const shownWords = s.caption > 0 ? Math.ceil(s.caption * words.length) : words.length;
        words.forEach((w, i) => { w.style.opacity = s.caption > 0 ? (i < shownWords ? "1" : "0.18") : "0.92"; });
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

  const study = STUDIES[shownIdx];
  const copy = COPY[study.brand];

  return (
    <div className="viewport">
      <div
        ref={stage}
        className={`stage brand-${study.brand}`}
        style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }}
        onPointerMove={(e) => host.current.setPointer(toStage(e))}
        onPointerLeave={() => host.current.setPointer(null)}
        onPointerDown={(e) => { host.current.setPointer(toStage(e)); host.current.say(3); }}
      >
        <canvas ref={canvas} style={{ width: W, height: H }} />

        <div className="logo-slot">{copy.logo}</div>
        {copy.venue && <div className="venue">{copy.venue}</div>}

        <div className="bottom">
          <div className="caption" ref={captionRef} key={study.brand}>
            {copy.caption.split(" ").map((w, i) => <span key={i}>{w} </span>)}
          </div>
          <div className="cta">{copy.cta}</div>
        </div>

        <div className="study-label">
          <div className="study-n">Study {shownIdx + 1}/{STUDIES.length}</div>
          <div className="study-title">{study.title}</div>
          <div className="study-note">{study.note}</div>
        </div>
      </div>

      <nav className="controls" onPointerDown={(e) => e.stopPropagation()}>
        <button onClick={() => go(idx - 1)} aria-label="Previous study">‹</button>
        {STUDIES.map((s, i) => (
          <button key={s.id} className={i === idx ? "on" : ""} onClick={() => go(i)} title={s.title}>{i + 1}</button>
        ))}
        <button onClick={() => go(idx + 1)} aria-label="Next study">›</button>
        <span className="sep" />
        <button onClick={() => host.current.say(3)}>Talk</button>
        <button className={auto ? "on" : ""} onClick={() => setAuto(!auto)}>Auto</button>
      </nav>
    </div>
  );
}
