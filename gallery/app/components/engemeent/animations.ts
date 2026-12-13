import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import SplitType from 'split-type';

export function initAnimations(): () => void {
  const cleanups: Array<() => void> = [];

  /* ─── 3. CURSOR GLOW ──────────────────────────────────────────── */
  (function initCursor() {
    const glow = document.getElementById('cursorGlow');
    if (!glow) return;
    // Skip cursor glow on coarse-pointer (touch) devices
    if (window.matchMedia && !window.matchMedia('(pointer: fine)').matches) {
      glow.style.display = 'none';
      return;
    }

    let mx = window.innerWidth / 2;
    let my = window.innerHeight / 2;
    let dirty = false;

    const onMouseMove = (e: MouseEvent) => {
      mx = e.clientX;
      my = e.clientY;
      dirty = true;
    };

    const setX = gsap.quickSetter(glow, 'x', 'px');
    const setY = gsap.quickSetter(glow, 'y', 'px');
    const tick = () => {
      if (!dirty) return;
      dirty = false;
      setX(mx);
      setY(my);
    };

    window.addEventListener('mousemove', onMouseMove, { passive: true });
    gsap.ticker.add(tick);

    cleanups.push(() => {
      window.removeEventListener('mousemove', onMouseMove);
      gsap.ticker.remove(tick);
    });
  })();

  /* ─── 4. FLOATING PARTICLES ──────────────────────────────────── */
  (function initParticles() {
    const container = document.getElementById('particles');
    if (!container) return;
    const count = 28;

    for (let i = 0; i < count; i++) {
      const p = document.createElement('div');
      p.classList.add('particle');

      const size = Math.random() * 2.5 + 0.8;
      const left = Math.random() * 100;
      const dur = Math.random() * 14 + 9;
      const delay = Math.random() * 20;

      p.style.cssText = `
        width: ${size}px;
        height: ${size}px;
        left: ${left}%;
        bottom: -10px;
        --dur: ${dur}s;
        --delay: ${delay}s;
        opacity: 0;
      `;

      container.appendChild(p);
    }
  })();

  /* ─── 5. HERO — CINEMATIC TEXT SEQUENCE ───────────────────────── */
  (function initHero() {
    // Removed per user request
  })();

  /* ─── 6. SCROLL-TRIGGERED TEXT REVEALS ───────────────────────── */
  (function initScrollReveals() {
    document.querySelectorAll('.reveal-text[data-split]').forEach((el) => {
      const element = el as HTMLElement;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const splitType = (element.dataset.split || 'words') as any;
      const split = new SplitType(element, { types: splitType });
      const targets = splitType === 'chars' ? split.chars : split.words;

      if (targets) {
        gsap.set(targets, { opacity: 0, y: 50, filter: 'blur(8px)' });
        ScrollTrigger.create({
          trigger: element,
          start: 'top 82%',
          once: true,
          onEnter: () => {
            gsap.to(targets, {
              opacity: 1,
              y: 0,
              filter: 'blur(0px)',
              duration: 1.1,
              stagger: splitType === 'chars' ? 0.04 : 0.12,
              ease: 'power3.out',
            });
          },
        });
      }
    });

    document.querySelectorAll('.reveal-line, .section-line').forEach((line) => {
      ScrollTrigger.create({
        trigger: line,
        start: 'top 88%',
        once: true,
        onEnter: () => {
          gsap.to(line, {
            width: '100%',
            duration: 1.4,
            ease: 'power3.inOut',
          });
        },
      });
    });

    document.querySelectorAll('.story-line').forEach((line) => {
      ScrollTrigger.create({
        trigger: line,
        start: 'top 90%',
        once: true,
        onEnter: () => {
          gsap.to(line, { width: '260px', duration: 1.6, ease: 'power3.inOut' });
        },
      });
    });
  })();

  /* ─── 7. SVG DIVIDER PATH DRAW ────────────────────────────────── */
  (function initDividers() {
    document.querySelectorAll('.divider-path').forEach((path) => {
      ScrollTrigger.create({
        trigger: path,
        start: 'top 95%',
        once: true,
        onEnter: () => {
          gsap.to(path, {
            strokeDashoffset: 0,
            duration: 1.8,
            ease: 'power2.inOut',
          });
        },
      });
    });
  })();

  /* ─── 8. HEART SVG PATH DRAW ──────────────────────────────────── */
  (function initHeartDraw() {
    const heart = document.getElementById('heartPath');
    if (!heart) return;

    ScrollTrigger.create({
      trigger: heart,
      start: 'top 85%',
      once: true,
      onEnter: () => {
        gsap.to(heart, {
          strokeDashoffset: 0,
          duration: 2.0,
          ease: 'power3.inOut',
        });
      },
    });
  })();

  /* ─── 9. TIMELINE SECTION ──────────────────────────────────────── */
  (function initTimeline() {
    // Removed per user request
  })();

  /* ─── 10. COUNTDOWN TIMER ──────────────────────────────────────── */
  (function initCountdown() {
    // Removed per user request
  })();

  /* ─── 11. INVITE SECTION REVEAL ───────────────────────────────── */
  (function initInvite() {
    // Removed per user request
  })();

  /* ─── 12. SECTION-WIDE BACKGROUND PARALLAX ────────────────────── */
  (function initParallax() {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    gsap.utils.toArray('.glow-orb').forEach((orb: any, i) => {
      gsap.to(orb, {
        y: i % 2 === 0 ? -80 : 80,
        scrollTrigger: {
          trigger: '.particle-hero',
          start: 'top top',
          end: 'bottom top',
          scrub: 2,
        },
      });
    });
  })();

  /* ─── 13. COUNTDOWN SECTION ANIMATE-IN ─────────────────────────── */
  (function initCountdownReveal() {
    // Removed per user request
  })();

  /* ─── 14. FOOTER REVEAL ─────────────────────────────────────────── */
  (function initFooter() {
    gsap.from('.site-footer > *', {
      opacity: 0,
      y: 20,
      stagger: 0.15,
      duration: 0.9,
      ease: 'power3.out',
      scrollTrigger: {
        trigger: '.site-footer',
        start: 'top 90%',
        once: true,
      },
    });
  })();

  /* ─── 15. SECTION DECORATIVE SVGS parallax/rotate ─────────────── */
  (function initDecorativeSVGs() {
    gsap.to('.svg-circle--outer', {
      rotation: 360,
      transformOrigin: '50% 50%',
      duration: 120,
      ease: 'none',
      repeat: -1
    });

    gsap.to('.bg-mandala', {
      rotation: 90,
      yPercent: 30,
      transformOrigin: '50% 50%',
      ease: 'none',
      scrollTrigger: {
        trigger: '#story1',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1.5
      }
    });

    gsap.to('.bg-hourglass', {
      rotation: 180,
      yPercent: -40,
      transformOrigin: '50% 50%',
      ease: 'none',
      scrollTrigger: {
        trigger: '#timeline',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 2
      }
    });

    gsap.to('.bg-compass', {
      rotation: -90,
      transformOrigin: '50% 50%',
      ease: 'none',
      scrollTrigger: {
        trigger: '#countdown',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 2
      }
    });

    gsap.to('.compass-inner', {
      rotation: 180,
      transformOrigin: '50% 50%',
      ease: 'none',
      scrollTrigger: {
        trigger: '#countdown',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 2
      }
    });

    gsap.to('.bg-rings', {
      scale: 1.15,
      yPercent: -15,
      transformOrigin: '50% 50%',
      ease: 'none',
      scrollTrigger: {
        trigger: '#invite',
        start: 'top bottom',
        end: 'bottom top',
        scrub: 1.5
      }
    });
  })();

  /* ─── 18. PARTICLE TEXT EFFECT ─────────────────────────────────── */
  (function initParticleText() {
    const canvas = document.getElementById('particleCanvas') as HTMLCanvasElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    const colors = ['#50b79e', '#77d4c0', '#d4af37', '#e6c875', '#b39ddb', '#ffffff'];
    const mouse = { x: -9999, y: -9999, radius: 100, radiusSq: 10000 };
    let width = 0;
    let height = 0;
    let isPortraitMode = false;

    interface Particle {
      baseX: number;
      baseY: number;
      x: number;
      y: number;
      size: number;
      colorIndex: number;
      vx: number;
      vy: number;
      friction: number;
      spring: number;
    }

    interface FallingParticle {
      x: number;
      y: number;
      size: number;
      color: string;
      vy: number;
      vx: number;
      life: number;
      maxLife: number;
    }

    let particles: Particle[] = [];
    // Pre-grouped buckets by color index to batch canvas draw calls
    let colorBuckets: Particle[][] = colors.map(() => []);
    const fallingParticles: FallingParticle[] = [];

    function createText() {
      particles = [];
      colorBuckets = colors.map(() => []);

      // Use full Retina DPR (up to 3) so mobile particle text is razor-sharp
      const dpr = Math.min(window.devicePixelRatio || 1, 3);
      width = window.innerWidth;
      height = window.innerHeight;

      canvas.width = width * dpr;
      canvas.height = height * dpr;
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;

      ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

      isPortraitMode = height > width;
      mouse.radius = isPortraitMode ? 140 : 100;
      mouse.radiusSq = mouse.radius * mouse.radius;

      const fontSize = isPortraitMode
        ? Math.min((width - 56) / 5.6, 110)
        : Math.min(width * 0.09, 110);

      const offCanvas = document.createElement('canvas');
      const offCtx = offCanvas.getContext('2d', { willReadFrequently: true });
      if (!offCtx) return;
      offCanvas.width = width;
      offCanvas.height = height;

      offCtx.fillStyle = 'white';
      offCtx.font = `italic 700 ${fontSize}px 'Playfair Display', serif`;
      offCtx.textAlign = 'center';
      offCtx.textBaseline = 'middle';

      if (isPortraitMode) {
        offCtx.fillText('Santhosh &', width / 2, height / 2 - fontSize * 1.2);
        offCtx.fillText('💍', width / 2, height / 2);
        offCtx.fillText('Ambika', width / 2, height / 2 + fontSize * 1.2);
      } else {
        offCtx.fillText('Santhosh 💍 Ambika', width / 2, height / 2);
      }

      const data = offCtx.getImageData(0, 0, width, height).data;
      // Dense 1px sampling on portrait mobile + crisp micro-particles for razor-sharp serif edges
      const step = isPortraitMode ? 1 : 2;

      for (let y = 0; y < height; y += step) {
        for (let x = 0; x < width; x += step) {
          const alpha = data[(y * width + x) * 4 + 3];
          if (alpha > 128) {
            const colorIndex = Math.floor(Math.random() * colors.length);
            const p: Particle = {
              baseX: x,
              baseY: y,
              x: x + (Math.random() - 0.5) * 140,
              y: y + (Math.random() - 0.5) * 140,
              size: isPortraitMode
                ? Math.random() * 0.5 + 0.55
                : Math.random() * 1.1 + 0.7,
              colorIndex,
              vx: 0,
              vy: 0,
              friction: 0.86 + Math.random() * 0.04,
              spring: 0.055 + Math.random() * 0.035,
            };
            particles.push(p);
            colorBuckets[colorIndex].push(p);
          }
        }
      }
    }

    let animationFrameId = 0;
    let isVisible = true;
    let isTabVisible = !document.hidden;
    let disposed = false;

    function startLoop() {
      if (disposed || animationFrameId || !isVisible || !isTabVisible) return;
      animationFrameId = requestAnimationFrame(animate);
    }

    function stopLoop() {
      if (animationFrameId) {
        cancelAnimationFrame(animationFrameId);
        animationFrameId = 0;
      }
    }

    function animate() {
      animationFrameId = 0;
      if (disposed || !isVisible || !isTabVisible || !ctx) return;

      ctx.clearRect(0, 0, width, height);

      const mx = mouse.x;
      const my = mouse.y;
      const mRad = mouse.radius;
      const mRadSq = mouse.radiusSq;
      const mouseActive = mx > -9000;

      // Update physics in a tight loop without allocations
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        if (mouseActive) {
          const dx = mx - p.x;
          const dy = my - p.y;
          const distSq = dx * dx + dy * dy;
          if (distSq < mRadSq && distSq > 0.001) {
            const distance = Math.sqrt(distSq);
            const force = ((mRad - distance) / mRad) * -7;
            p.vx += (dx / distance) * force;
            p.vy += (dy / distance) * force;
          }
        }
        p.vx = (p.vx + (p.baseX - p.x) * p.spring) * p.friction;
        p.vy = (p.vy + (p.baseY - p.y) * p.spring) * p.friction;
        p.x += p.vx;
        p.y += p.vy;
      }

      // Batched draw: 1 fillStyle change per color instead of per particle
      for (let c = 0; c < colors.length; c++) {
        const bucket = colorBuckets[c];
        if (bucket.length === 0) continue;
        ctx.fillStyle = colors[c];
        ctx.beginPath();
        for (let i = 0; i < bucket.length; i++) {
          const p = bucket[i];
          const r = p.size * 0.85;
          ctx.moveTo(p.x + r, p.y);
          ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
        }
        ctx.fill();
      }

      // Spawn falling bubbles randomly (capped)
      if (fallingParticles.length < 40 && Math.random() < 0.2 && particles.length > 0) {
        const p = particles[Math.floor(Math.random() * particles.length)];
        fallingParticles.push({
          x: p.x,
          y: p.y,
          size: Math.random() * 2 + 0.5,
          color: colors[p.colorIndex],
          vy: Math.random() * 1.5 + 0.5,
          vx: (Math.random() - 0.5) * 1,
          life: 0,
          maxLife: Math.random() * 100 + 50,
        });
      }

      for (let i = fallingParticles.length - 1; i >= 0; i--) {
        const fp = fallingParticles[i];
        fp.y += fp.vy;
        fp.x += Math.sin(fp.life * 0.05) * 0.5 + fp.vx;
        fp.life++;
        if (fp.life >= fp.maxLife) {
          fallingParticles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = 1 - fp.life / fp.maxLife;
        ctx.fillStyle = fp.color;
        ctx.beginPath();
        ctx.arc(fp.x, fp.y, fp.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      animationFrameId = requestAnimationFrame(animate);
    }

    const trackMouse = (e: MouseEvent | TouchEvent) => {
      const rect = canvas.getBoundingClientRect();
      const touches = (e as TouchEvent).touches || (e as TouchEvent).changedTouches;
      const clientX = touches && touches.length ? touches[0].clientX : (e as MouseEvent).clientX;
      const clientY = touches && touches.length ? touches[0].clientY : (e as MouseEvent).clientY;
      mouse.x = clientX - rect.left;
      mouse.y = clientY - rect.top;
    };

    const resetMouse = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    canvas.addEventListener('mousemove', trackMouse as EventListener, { passive: true });
    canvas.addEventListener('touchmove', trackMouse as EventListener, { passive: true });
    canvas.addEventListener('touchstart', trackMouse as EventListener, { passive: true });
    canvas.addEventListener('mouseleave', resetMouse);
    canvas.addEventListener('touchend', resetMouse);

    let resizeTimer: ReturnType<typeof setTimeout> | undefined;
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(createText, 200);
    };
    window.addEventListener('resize', onResize, { passive: true });

    const onVisibilityChange = () => {
      isTabVisible = !document.hidden;
      if (isTabVisible) startLoop();
      else stopLoop();
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    // Pause particle rendering completely when hero is scrolled out of viewport
    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        (entries) => {
          isVisible = entries[0]?.isIntersecting ?? true;
          if (isVisible) startLoop();
          else stopLoop();
        },
        { threshold: 0.01 },
      );
      observer.observe(canvas);
    }

    document.fonts.ready.then(() => {
      if (disposed) return;
      createText();
      startLoop();
    });

    cleanups.push(() => {
      disposed = true;
      stopLoop();
      if (resizeTimer) clearTimeout(resizeTimer);
      observer?.disconnect();
      canvas.removeEventListener('mousemove', trackMouse as EventListener);
      canvas.removeEventListener('touchmove', trackMouse as EventListener);
      canvas.removeEventListener('touchstart', trackMouse as EventListener);
      canvas.removeEventListener('mouseleave', resetMouse);
      canvas.removeEventListener('touchend', resetMouse);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    });
  })();

  return () => {
    for (const fn of cleanups) fn();
  };
}
