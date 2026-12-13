'use client';

import { useEffect, useRef, useState } from 'react';
import styles from './LaserEngraving.module.scss';

/* ─────────────────────────────────────────────────────────────────────────
   Laser Engraving — names etched into brushed titanium.
   A golden laser traces the outline of every letter (leaving glowing sparks),
   then the engraved groove fills with gold.
   ───────────────────────────────────────────────────────────────────────── */

interface EdgePoint {
  x: number;
  y: number;
  jump: boolean; // true when the laser lifts off to start a new contour
}

interface Glyph {
  char: string;
  x: number;
  y: number; // baseline
  points: EdgePoint[];
  fill: number; // 0 → 1 gold fill progress
  outlineDone: boolean;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
}

interface Layout {
  glyphs: Glyph[];
  font: string;
  fontSize: number;
  step: number;
}

const OUTLINE_SECONDS = 0.55; // laser time per letter
const FILL_SECONDS = 0.9; // gold fill fade per letter
const MAX_SPARKS = 240;
const TRAIL_LENGTH = 18;

function fontString(size: number, family: string) {
  return `italic 700 ${size}px ${family}`;
}

/** Extract ordered outline points of a single glyph (laser path). */
function extractGlyphPath(
  char: string,
  glyphX: number,
  baseline: number,
  font: string,
  fontSize: number,
  step: number,
): EdgePoint[] {
  const pad = Math.ceil(fontSize * 0.45);
  const c = document.createElement('canvas');
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) return [];

  g.font = font;
  const advance = g.measureText(char).width;
  c.width = Math.ceil(advance + pad * 2);
  c.height = Math.ceil(fontSize * 1.6);
  const localBaseline = Math.ceil(fontSize * 1.15);

  g.font = font;
  g.textBaseline = 'alphabetic';
  g.fillStyle = '#fff';
  g.fillText(char, pad, localBaseline);

  const { data, width: w, height: h } = g.getImageData(0, 0, c.width, c.height);
  const alpha = (x: number, y: number) =>
    x < 0 || y < 0 || x >= w || y >= h ? 0 : data[(y * w + x) * 4 + 3];

  const raw: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (alpha(x, y) <= 128) continue;
      const isEdge =
        alpha(x - step, y) <= 128 ||
        alpha(x + step, y) <= 128 ||
        alpha(x, y - step) <= 128 ||
        alpha(x, y + step) <= 128;
      if (isEdge) {
        raw.push({ x: glyphX - pad + x, y: baseline - localBaseline + y });
      }
    }
  }
  if (raw.length === 0) return [];

  // Greedy nearest-neighbour ordering → continuous contour tracing
  const used = new Uint8Array(raw.length);
  let currentIdx = 0;
  let best = Infinity;
  for (let i = 0; i < raw.length; i++) {
    const score = raw[i].x + raw[i].y;
    if (score < best) {
      best = score;
      currentIdx = i;
    }
  }

  const ordered: EdgePoint[] = [];
  const jumpThresholdSq = (step * 2.6) * (step * 2.6);
  for (let n = 0; n < raw.length; n++) {
    used[currentIdx] = 1;
    const p = raw[currentIdx];
    const prev = ordered[ordered.length - 1];
    const jump = !prev || (p.x - prev.x) ** 2 + (p.y - prev.y) ** 2 > jumpThresholdSq;
    ordered.push({ x: p.x, y: p.y, jump });

    let nextIdx = -1;
    let nextDist = Infinity;
    for (let i = 0; i < raw.length; i++) {
      if (used[i]) continue;
      const d = (raw[i].x - p.x) ** 2 + (raw[i].y - p.y) ** 2;
      if (d < nextDist) {
        nextDist = d;
        nextIdx = i;
      }
    }
    if (nextIdx === -1) break;
    currentIdx = nextIdx;
  }
  return ordered;
}

function buildLayout(width: number, height: number, family: string): Layout {
  // Inside the ATM card, keep names on one clean line if it fits, or 2 lines on narrow mobile
  const stacked = width < 380;
  const lines = stacked ? ['Santhosh &', 'Ambika'] : ['Santhosh & Ambika'];

  const measureCanvas = document.createElement('canvas');
  const m = measureCanvas.getContext('2d')!;
  m.font = fontString(100, family);
  const widest = Math.max(...lines.map((l) => m.measureText(l).width));

  const lineHeightFactor = stacked ? 1.12 : 1.15;
  const fontSize = Math.floor(
    Math.min(
      ((width * 0.84) / widest) * 100,
      (height * 0.68) / (lines.length * lineHeightFactor),
    ),
  );
  const font = fontString(fontSize, family);
  m.font = font;

  const step = Math.max(2, Math.round(fontSize / 55));
  const lineHeight = fontSize * lineHeightFactor;
  const ascent = fontSize * 0.72;
  const descent = fontSize * 0.22;
  const blockHeight = (lines.length - 1) * lineHeight + ascent + descent;
  const firstBaseline = (height - blockHeight) / 2 + ascent;

  const glyphs: Glyph[] = [];
  lines.forEach((line, li) => {
    const lineWidth = m.measureText(line).width;
    const startX = (width - lineWidth) / 2;
    const baseline = firstBaseline + li * lineHeight;
    for (let i = 0; i < line.length; i++) {
      const char = line[i];
      if (char === ' ') continue;
      const x = startX + m.measureText(line.slice(0, i)).width;
      glyphs.push({
        char,
        x,
        y: baseline,
        points: extractGlyphPath(char, x, baseline, font, fontSize, step),
        fill: 0,
        outlineDone: false,
      });
    }
  });

  return { glyphs, font, fontSize, step };
}

type DeckSlot = 'left' | 'center' | 'right';

interface PersonalCardData {
  id: 'bride' | 'groom';
  edition: string;
  name: string;
  phone: string;
  dob: string;
}

const PERSONAL_CARDS: Record<'bride' | 'groom', PersonalCardData> = {
  bride: {
    id: 'bride',
    edition: 'BRIDE · TITANIUM',
    name: 'Ambikam M D',
    phone: '9741948553',
    dob: '21 / 04 / 2004',
  },
  groom: {
    id: 'groom',
    edition: 'GROOM · TITANIUM',
    name: 'Santhosh',
    phone: '7411258101',
    dob: '11 / 08 / 1997',
  },
};

function PersonalMetalCard({
  card,
  slot,
  fanned,
  done,
  onSelect,
}: {
  card: PersonalCardData;
  slot: DeckSlot;
  fanned: boolean;
  done: boolean;
  onSelect: () => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== 'mouse' || !cardRef.current || slot !== 'center') return;
    const rect = cardRef.current.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    cardRef.current.style.setProperty('--ry', `${(px - 0.5) * 8}deg`);
    cardRef.current.style.setProperty('--rx', `${-(py - 0.5) * 6}deg`);
    cardRef.current.style.setProperty('--lx', `${px * 100}%`);
    cardRef.current.style.setProperty('--ly', `${py * 100}%`);
  };

  const onPointerLeave = () => {
    if (!cardRef.current) return;
    cardRef.current.style.setProperty('--ry', '0deg');
    cardRef.current.style.setProperty('--rx', '0deg');
    cardRef.current.style.setProperty('--lx', '50%');
    cardRef.current.style.setProperty('--ly', '25%');
  };

  const slotClass =
    !fanned
      ? styles.slotStacked
      : slot === 'center'
        ? styles.slotCenter
        : slot === 'left'
          ? styles.slotLeft
          : styles.slotRight;

  return (
    <div
      className={`${styles.deckItem} ${slotClass}`}
      onClick={onSelect}
      role="button"
      tabIndex={0}
      aria-label={`View ${card.name} card`}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect();
        }
      }}
    >
      <div
        ref={cardRef}
        className={`${styles.plate} ${styles.personalPlate} ${done && slot === 'center' ? styles.plateDone : ''}`}
        onPointerMove={onPointerMove}
        onPointerLeave={onPointerLeave}
      >
        <svg className={styles.noiseTexture} aria-hidden="true">
          <rect width="100%" height="100%" filter="url(#matteMetalBump)" />
        </svg>

        <div className={styles.cardTop}>
          <div className={styles.chipGroup} aria-hidden="true">
            <div className={styles.emvChip}>
              <span className={styles.chipLineH} />
              <span className={styles.chipLineV} />
              <span className={styles.chipCenter} />
            </div>
            <svg className={styles.contactless} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <path d="M8.5 14.5a3.5 3.5 0 0 0 0-5" />
              <path d="M11.5 16.5a6.5 6.5 0 0 0 0-9" />
              <path d="M14.5 18.5a9.5 9.5 0 0 0 0-13" />
            </svg>
          </div>

          <div className={styles.cardBrand}>
            <span className={styles.cardBrandTitle}>MEMBER</span>
            <span className={styles.cardBrandSub}>{card.edition}</span>
          </div>
        </div>

        <div className={styles.personalCenter}>
          <span className={styles.embossedLabel}>CARD HOLDER</span>
          <div className={styles.personalName}>{card.name}</div>
        </div>

        <div className={`${styles.cardBottom} ${styles.cardBottomVisible}`}>
          <div className={styles.embossedBlock}>
            <span className={styles.embossedLabel}>PHONE</span>
            <span className={styles.personalNumber}>{card.phone}</span>
          </div>

          <div className={styles.cardBottomRight}>
            <div className={styles.embossedBlock}>
              <span className={styles.embossedLabel}>DOB</span>
              <span className={styles.personalDob}>{card.dob}</span>
            </div>
            <div className={styles.ringsMark} aria-hidden="true">
              <span className={styles.ringOne} />
              <span className={styles.ringTwo} />
            </div>
          </div>
        </div>

        <div className={styles.sheen} aria-hidden="true" />
      </div>
    </div>
  );
}

export default function LaserEngraving() {
  const sectionRef = useRef<HTMLElement>(null);
  const plateRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const controlsRef = useRef<{ restart: () => void } | null>(null);
  const [done, setDone] = useState(false);
  const [fanned, setFanned] = useState(false);
  const [activeCard, setActiveCard] = useState<'bride' | 'couple' | 'groom'>('couple');

  useEffect(() => {
    const canvas = canvasRef.current;
    const plate = plateRef.current;
    const section = sectionRef.current;
    if (!canvas || !plate || !section) return;

    const ctx = canvas.getContext('2d');
    const etchCanvas = document.createElement('canvas');
    const etx = etchCanvas.getContext('2d');
    if (!ctx || !etx) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const family =
      getComputedStyle(document.documentElement).getPropertyValue('--font-playfair').trim() ||
      "'Playfair Display', Georgia, serif";

    let disposed = false;
    let raf = 0;
    let layout: Layout | null = null;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let phase: 'idle' | 'running' | 'done' = 'idle';
    let current = 0;
    let pointCursor = 0;
    let drawn = 0;
    let lastTime = 0;
    let laser: EdgePoint | null = null;
    const trail: EdgePoint[] = [];
    let sparks: Spark[] = [];
    const gradientCache = new Map<number, CanvasGradient>();

    function resize() {
      const canvasWrap = canvas!.parentElement;
      width = canvasWrap ? canvasWrap.clientWidth : plate!.clientWidth;
      height = canvasWrap ? canvasWrap.clientHeight : plate!.clientHeight;
      // Supersample at 3x–4x (4K crisp) so gold typography is razor-sharp even under 3D perspective
      dpr = Math.min(Math.max(window.devicePixelRatio || 1, 3), 4);
      for (const c of [canvas!, etchCanvas]) {
        c.width = Math.round(width * dpr);
        c.height = Math.round(height * dpr);
      }
      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx!.imageSmoothingEnabled = true;
      ctx!.imageSmoothingQuality = 'high';
      etx!.setTransform(dpr, 0, 0, dpr, 0, 0);
      etx!.lineCap = 'round';
      etx!.lineJoin = 'round';
      gradientCache.clear();
      layout = width > 0 && height > 0 ? buildLayout(width, height, family) : null;
    }

    function goldGradient(baseline: number) {
      const cached = gradientCache.get(baseline);
      if (cached) return cached;
      const fs = layout!.fontSize;
      const grad = ctx!.createLinearGradient(0, baseline - fs * 0.85, 0, baseline + fs * 0.25);
      grad.addColorStop(0, '#fff9dc');
      grad.addColorStop(0.22, '#f5d67b');
      grad.addColorStop(0.46, '#c4932c');
      grad.addColorStop(0.6, '#ffe596');
      grad.addColorStop(0.82, '#9a6e1c');
      grad.addColorStop(1, '#fbe39b');
      gradientCache.set(baseline, grad);
      return grad;
    }

    function drawGlyph(g: Glyph, amount: number) {
      if (amount <= 0 || !layout) return;
      const eased = 1 - Math.pow(1 - amount, 3);
      const depth = Math.max(0.75, layout.fontSize / 110);
      ctx!.save();
      ctx!.font = layout.font;
      ctx!.textBaseline = 'alphabetic';
      ctx!.globalAlpha = eased;
      // Crisp 4K carved groove: sharp dark top bevel + subtle bottom rim + 24k gold inlay
      ctx!.fillStyle = 'rgba(0, 0, 0, 0.9)';
      ctx!.fillText(g.char, g.x - depth * 0.5, g.y - depth);
      ctx!.fillStyle = 'rgba(255, 250, 225, 0.28)';
      ctx!.fillText(g.char, g.x + depth * 0.35, g.y + depth * 0.85);
      ctx!.fillStyle = goldGradient(g.y);
      ctx!.fillText(g.char, g.x, g.y);
      ctx!.restore();
    }

    function etchSegment(a: EdgePoint, b: EdgePoint) {
      const step = layout!.step;
      etx!.beginPath();
      etx!.moveTo(a.x, a.y);
      etx!.lineTo(b.x, b.y);
      etx!.strokeStyle = 'rgba(225, 175, 70, 0.28)';
      etx!.lineWidth = Math.max(0.8, step * 0.75);
      etx!.stroke();
      etx!.strokeStyle = 'rgba(255, 238, 185, 0.88)';
      etx!.lineWidth = Math.max(0.5, step * 0.28);
      etx!.stroke();
    }

    function etchWholeGlyph(g: Glyph) {
      for (let i = 1; i < g.points.length; i++) {
        if (!g.points[i].jump) etchSegment(g.points[i - 1], g.points[i]);
      }
    }

    function composite() {
      ctx!.clearRect(0, 0, width, height);
      let fillSum = 0;
      for (const g of layout!.glyphs) {
        drawGlyph(g, g.fill);
        fillSum += g.fill;
      }
      // Fade out raw laser trace as crisp gold fill completes so letters stay 4K razor-sharp
      const avgFill = layout!.glyphs.length > 0 ? fillSum / layout!.glyphs.length : 1;
      const etchAlpha = Math.max(0.12, 1 - avgFill * 0.88);
      ctx!.save();
      ctx!.globalAlpha = etchAlpha;
      ctx!.drawImage(etchCanvas, 0, 0, width, height);
      ctx!.restore();
    }

    function renderFinal() {
      if (!layout) return;
      etx!.clearRect(0, 0, width, height);
      for (const g of layout.glyphs) {
        g.fill = 1;
        g.outlineDone = true;
        etchWholeGlyph(g);
      }
      composite();
    }

    function resetState() {
      etx!.clearRect(0, 0, width, height);
      ctx!.clearRect(0, 0, width, height);
      if (layout) {
        for (const g of layout.glyphs) {
          g.fill = 0;
          g.outlineDone = false;
        }
      }
      current = 0;
      pointCursor = 0;
      drawn = 0;
      laser = null;
      trail.length = 0;
      sparks = [];
    }

    function spawnSparks(p: EdgePoint, dt: number) {
      const count = Math.round(60 * dt * (2 + Math.random() * 3));
      for (let i = 0; i < count && sparks.length < MAX_SPARKS; i++) {
        const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.6;
        const speed = 1.2 + Math.random() * 4.2;
        const maxLife = 0.35 + Math.random() * 0.6;
        sparks.push({
          x: p.x,
          y: p.y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: maxLife,
          maxLife,
        });
      }
    }

    function drawEffects(dt: number) {
      const step = layout!.step;
      ctx!.save();
      ctx!.globalCompositeOperation = 'lighter';

      // Hot trail just behind the laser head
      for (let i = 0; i < trail.length; i++) {
        const p = trail[i];
        const a = (i + 1) / trail.length;
        ctx!.fillStyle = `rgba(255, 215, 140, ${a * 0.75})`;
        ctx!.beginPath();
        ctx!.arc(p.x, p.y, step * (0.5 + a * 0.9), 0, Math.PI * 2);
        ctx!.fill();
      }

      if (laser) {
        const { x, y } = laser;
        const flicker = 0.85 + Math.random() * 0.3;

        // Warm ambient spill on the metal
        const spillR = layout!.fontSize * 1.3;
        const spill = ctx!.createRadialGradient(x, y, 0, x, y, spillR);
        spill.addColorStop(0, 'rgba(255, 170, 70, 0.14)');
        spill.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx!.fillStyle = spill;
        ctx!.fillRect(x - spillR, y - spillR, spillR * 2, spillR * 2);

        // Laser beam descending from above
        const beam = ctx!.createLinearGradient(x, 0, x, y);
        beam.addColorStop(0, 'rgba(255, 200, 120, 0)');
        beam.addColorStop(1, `rgba(255, 228, 175, ${0.55 * flicker})`);
        ctx!.strokeStyle = beam;
        ctx!.lineWidth = 1.3;
        ctx!.beginPath();
        ctx!.moveTo(x, 0);
        ctx!.lineTo(x, y);
        ctx!.stroke();

        // Laser head glow
        const r = step * 8 * flicker;
        const glow = ctx!.createRadialGradient(x, y, 0, x, y, r);
        glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
        glow.addColorStop(0.14, 'rgba(255, 244, 205, 0.95)');
        glow.addColorStop(0.4, 'rgba(255, 190, 90, 0.38)');
        glow.addColorStop(1, 'rgba(255, 140, 40, 0)');
        ctx!.fillStyle = glow;
        ctx!.beginPath();
        ctx!.arc(x, y, r, 0, Math.PI * 2);
        ctx!.fill();
      }

      // Sparks
      const frames = dt * 60;
      const next: Spark[] = [];
      ctx!.lineCap = 'round';
      for (const s of sparks) {
        s.life -= dt;
        if (s.life <= 0) continue;
        s.vy += 0.16 * frames;
        s.vx *= Math.pow(0.985, frames);
        s.x += s.vx * frames;
        s.y += s.vy * frames;
        const t = s.life / s.maxLife;
        ctx!.strokeStyle = `hsla(${30 + 22 * t}, 100%, ${55 + 40 * t}%, ${t})`;
        ctx!.lineWidth = 0.6 + t * 1.1;
        ctx!.beginPath();
        ctx!.moveTo(s.x, s.y);
        ctx!.lineTo(s.x - s.vx * 1.8, s.y - s.vy * 1.8);
        ctx!.stroke();
        next.push(s);
      }
      sparks = next;
      ctx!.restore();
    }

    function frame(now: number) {
      raf = 0;
      if (disposed || !layout) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      const glyphs = layout.glyphs;

      // Advance the laser along the current letter's outline
      if (current < glyphs.length) {
        const g = glyphs[current];
        const total = g.points.length;
        if (total === 0) {
          g.outlineDone = true;
          current++;
        } else {
          pointCursor += (total * dt) / OUTLINE_SECONDS;
          const target = Math.min(total, Math.floor(pointCursor));
          while (drawn < target) {
            const p = g.points[drawn];
            if (drawn > 0 && !p.jump) etchSegment(g.points[drawn - 1], p);
            if (p.jump) trail.length = 0;
            trail.push(p);
            if (trail.length > TRAIL_LENGTH) trail.shift();
            drawn++;
          }
          laser = g.points[Math.max(0, target - 1)];
          spawnSparks(laser, dt);
          if (target >= total) {
            g.outlineDone = true;
            current++;
            pointCursor = 0;
            drawn = 0;
          }
        }
      } else {
        laser = null;
        if (trail.length) trail.shift();
      }

      let allFilled = true;
      for (const g of glyphs) {
        if (g.outlineDone && g.fill < 1) g.fill = Math.min(1, g.fill + dt / FILL_SECONDS);
        if (g.fill < 1) allFilled = false;
      }

      composite();
      drawEffects(dt);

      if (current >= glyphs.length && allFilled && sparks.length === 0 && trail.length === 0) {
        phase = 'done';
        composite();
        setDone(true);
        return;
      }
      raf = requestAnimationFrame(frame);
    }

    function start() {
      if (!layout) return;
      cancelAnimationFrame(raf);
      if (reduceMotion) {
        renderFinal();
        phase = 'done';
        setDone(true);
        return;
      }
      resetState();
      setDone(false);
      phase = 'running';
      lastTime = performance.now();
      raf = requestAnimationFrame(frame);
    }

    controlsRef.current = { restart: start };

    // Begin engraving + fan out deck once the plate scrolls into view
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && phase === 'idle') {
          setFanned(true);
          start();
        }
      },
      { threshold: 0.45 },
    );

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        const prevPhase = phase;
        resize();
        if (prevPhase === 'done') renderFinal();
        else if (prevPhase === 'running') start();
      }, 200);
    };

    Promise.all([
      document.fonts.load(fontString(64, family)).catch(() => undefined),
      document.fonts.ready,
    ]).then(() => {
      if (disposed) return;
      resize();
      observer.observe(plate);
      window.addEventListener('resize', onResize, { passive: true });
    });

    // Subtle 3D tilt + moving reflection following the mouse
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const rect = plate.getBoundingClientRect();
      const px = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
      const py = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
      plate.style.setProperty('--ry', `${(px - 0.5) * 7}deg`);
      plate.style.setProperty('--rx', `${-(py - 0.5) * 5}deg`);
      plate.style.setProperty('--lx', `${px * 100}%`);
      plate.style.setProperty('--ly', `${py * 100}%`);
    };
    const onPointerLeave = () => {
      plate.style.setProperty('--ry', '0deg');
      plate.style.setProperty('--rx', '0deg');
      plate.style.setProperty('--lx', '50%');
      plate.style.setProperty('--ly', '25%');
    };
    section.addEventListener('pointermove', onPointerMove, { passive: true });
    section.addEventListener('pointerleave', onPointerLeave);

    return () => {
      disposed = true;
      cancelAnimationFrame(raf);
      if (resizeTimer) clearTimeout(resizeTimer);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      section.removeEventListener('pointermove', onPointerMove);
      section.removeEventListener('pointerleave', onPointerLeave);
      controlsRef.current = null;
    };
  }, []);

  // Determine 3D slot (left / center / right) for each of the 3 cards
  const brideSlot: DeckSlot =
    activeCard === 'bride' ? 'center' : activeCard === 'couple' ? 'left' : 'right';
  const coupleSlot: DeckSlot =
    activeCard === 'couple' ? 'center' : activeCard === 'groom' ? 'left' : 'right';
  const groomSlot: DeckSlot =
    activeCard === 'groom' ? 'center' : activeCard === 'bride' ? 'left' : 'right';

  const coupleSlotClass =
    !fanned
      ? styles.slotStacked
      : coupleSlot === 'center'
        ? styles.slotCenter
        : coupleSlot === 'left'
          ? styles.slotLeft
          : styles.slotRight;

  return (
    <section ref={sectionRef} className={styles.section} aria-label="Santhosh and Ambika, engraved metal card deck">
      <div className={styles.spotlight} aria-hidden="true" />

      <p className={styles.eyebrow}>Forever Engraved</p>

      {/* 3D Stacked / Fanned ATM Card Deck */}
      <div className={styles.deckStage}>
        {/* Left / Bride Card */}
        <PersonalMetalCard
          card={PERSONAL_CARDS.bride}
          slot={brideSlot}
          fanned={fanned}
          done={done}
          onSelect={() => setActiveCard('bride')}
        />

        {/* Center / Laser-Engraved Couple Card */}
        <div
          className={`${styles.deckItem} ${coupleSlotClass}`}
          onClick={() => setActiveCard('couple')}
          role="button"
          tabIndex={0}
          aria-label="View Santhosh & Ambika card"
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              setActiveCard('couple');
            }
          }}
        >
          <div ref={plateRef} className={`${styles.plate} ${done && coupleSlot === 'center' ? styles.plateDone : ''}`}>
            {/* Matte metal micro-grain bump texture */}
            <svg className={styles.noiseTexture} aria-hidden="true">
              <filter id="matteMetalBump">
                <feTurbulence type="fractalNoise" baseFrequency="0.82" numOctaves="4" stitchTiles="stitch" />
                <feColorMatrix type="saturate" values="0" />
              </filter>
              <rect width="100%" height="100%" filter="url(#matteMetalBump)" />
            </svg>

            {/* Card Top Row: Gold EMV Chip + Contactless & Edition Mark */}
            <div className={styles.cardTop}>
              <div className={styles.chipGroup} aria-hidden="true">
                <div className={styles.emvChip}>
                  <span className={styles.chipLineH} />
                  <span className={styles.chipLineV} />
                  <span className={styles.chipCenter} />
                </div>
                <svg className={styles.contactless} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                  <path d="M8.5 14.5a3.5 3.5 0 0 0 0-5" />
                  <path d="M11.5 16.5a6.5 6.5 0 0 0 0-9" />
                  <path d="M14.5 18.5a9.5 9.5 0 0 0 0-13" />
                </svg>
              </div>

              <div className={styles.cardBrand}>
                <span className={styles.cardBrandTitle}>FOREVER</span>
                <span className={styles.cardBrandSub}>TITANIUM EDITION</span>
              </div>
            </div>

            {/* Center Canvas: Laser-Engraved Names */}
            <div className={styles.canvasWrap}>
              <canvas
                ref={canvasRef}
                className={styles.canvas}
                role="img"
                aria-label="Santhosh & Ambika engraved in gold"
              />
            </div>

            {/* Card Bottom Row: 3D Embossed Bump Date & Cardholder Details */}
            <div className={`${styles.cardBottom} ${done ? styles.cardBottomVisible : ''}`}>
              <div className={styles.embossedBlock}>
                <span className={styles.embossedLabel}>WEDDING DATE</span>
                <span className={styles.embossedNumber}>17 · 03 · 2024</span>
              </div>

              <div className={styles.cardBottomRight}>
                <div className={styles.embossedBlock}>
                  <span className={styles.embossedLabel}>VALID</span>
                  <span className={styles.embossedSmall}>FOREVER</span>
                </div>
                <div className={styles.ringsMark} aria-hidden="true">
                  <span className={styles.ringOne} />
                  <span className={styles.ringTwo} />
                </div>
              </div>
            </div>

            <div className={styles.sheen} aria-hidden="true" />
          </div>
        </div>

        {/* Right / Groom Card */}
        <PersonalMetalCard
          card={PERSONAL_CARDS.groom}
          slot={groomSlot}
          fanned={fanned}
          done={done}
          onSelect={() => setActiveCard('groom')}
        />
      </div>

      {/* Card Switcher + Replay Controls */}
      <div className={styles.deckControls}>
        <div className={styles.cardSwitcher} role="tablist" aria-label="Select card">
          <button
            type="button"
            className={`${styles.switchBtn} ${activeCard === 'bride' ? styles.switchBtnActive : ''}`}
            onClick={() => setActiveCard('bride')}
          >
            Ambikam M D
          </button>
          <button
            type="button"
            className={`${styles.switchBtn} ${activeCard === 'couple' ? styles.switchBtnActive : ''}`}
            onClick={() => setActiveCard('couple')}
          >
            Santhosh &amp; Ambika
          </button>
          <button
            type="button"
            className={`${styles.switchBtn} ${activeCard === 'groom' ? styles.switchBtnActive : ''}`}
            onClick={() => setActiveCard('groom')}
          >
            Santhosh
          </button>
        </div>

        <button
          type="button"
          className={`${styles.replay} ${done ? styles.replayVisible : ''}`}
          onClick={() => {
            setActiveCard('couple');
            controlsRef.current?.restart();
          }}
          disabled={!done}
        >
          ↻ Replay engraving
        </button>
      </div>
    </section>
  );
}
