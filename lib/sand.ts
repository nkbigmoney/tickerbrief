/** Spacing of the grain grid, in CSS pixels, and how tightly the ripples are packed (radians per pixel). */
const STEP = 4;
const WAVE = (2 * Math.PI) / 30;
/** Shades of grain drawn per frame. Grouping by shade keeps it to a handful of fills. */
const SHADES = 8;
/** How far the pointer's dent reaches, and how far it bends the ripples (radians). */
const REACH = 130;
const PRESS = 7;
/** How strong the sand in the top bar is, next to the sand on the page. */
const MAST_DIM = 0.5;

/** A fixed pseudo-random number in [0, 1) for each grain, so the sand doesn't shimmer. */
function grain(a: number, b: number): number {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** One canvas the sand is drawn into: the page behind everything, or the strip inside the top bar. */
type Layer = { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D; left: number; top: number; w: number; h: number; dim: number };

/**
 * Wind ripples in sand, drawn as fine grains in the page's own text colour at low strength, behind the
 * home page. The ripples drift slowly, shift a little as the page scrolls, and part around the pointer.
 * With reduced motion it is a still picture. Returns a function that stops it.
 *
 * `mast` is an optional second canvas inside the top bar. The top bar's frosted glass would blur the page's
 * sand away, so the same sand is drawn again on top of the glass, more faintly, lining up with the page's.
 */
export function startSand(canvas: HTMLCanvasElement, mast?: HTMLCanvasElement | null): () => void {
  const layers: Layer[] = [];
  for (const [c, dim] of [[canvas, 1], [mast, MAST_DIM]] as const) {
    const ctx = c?.getContext("2d");
    if (c && ctx) layers.push({ canvas: c, ctx, left: 0, top: 0, w: 0, h: 0, dim });
  }
  if (!layers.length) return () => {};
  const still = window.matchMedia("(prefers-reduced-motion: reduce)");

  let w = 0;
  let h = 0;
  let rgb = "255, 255, 255";
  let strength = 0.3;
  let raf = 0;
  let last = 0;
  let time = 0;
  const pointer = { x: -1e4, y: -1e4, tx: -1e4, ty: -1e4, on: 0, target: 0 };
  // One list of rectangle corners per shade, reused every frame.
  const buckets = Array.from({ length: SHADES }, () => ({ xs: new Float32Array(0), ys: new Float32Array(0), n: 0 }));

  const readColor = () => {
    const root = document.documentElement;
    rgb = getComputedStyle(root).getPropertyValue("--w").trim() || rgb;
    // On a true black page pale grains carry a long way, so both themes are drawn quietly.
    strength = root.dataset.theme === "light" ? 0.2 : 0.17;
  };

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = window.innerWidth;
    h = window.innerHeight;
    for (const l of layers) {
      const box = l.canvas.getBoundingClientRect();
      l.w = Math.max(1, box.width);
      l.h = Math.max(1, box.height);
      l.canvas.width = Math.round(l.w * dpr);
      l.canvas.height = Math.round(l.h * dpr);
      l.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    const most = Math.ceil((h / STEP + 3) * (w / STEP + 3));
    for (const b of buckets) {
      b.xs = new Float32Array(most);
      b.ys = new Float32Array(most);
    }
  };

  const draw = () => {
    pointer.x += (pointer.tx - pointer.x) * 0.14;
    pointer.y += (pointer.ty - pointer.y) * 0.14;
    pointer.on += (pointer.target - pointer.on) * 0.06;
    for (const l of layers) {
      // The top bar floats a little way in from the window's edges, so read where its strip sits.
      if (l.canvas !== canvas) {
        const box = l.canvas.getBoundingClientRect();
        l.left = box.left;
        l.top = box.top;
      }
      paint(l);
    }
  };

  /** Draws the part of the sand that falls inside one layer. Positions are worked out in window coordinates. */
  const paint = (l: Layer) => {
    const { ctx } = l;
    ctx.clearRect(0, 0, l.w, l.h);
    for (const b of buckets) b.n = 0;

    // Scrolling moves the sand a little, slower than the page, for a sense of depth.
    const scroll = window.scrollY * 0.18;
    const shift = scroll % STEP;
    const first = Math.floor(scroll / STEP);
    const from = Math.floor((l.top + shift) / STEP) - 1;
    const to = Math.ceil((l.top + l.h + shift) / STEP) + 1;
    const colFrom = Math.floor(l.left / STEP) - 1;
    const colTo = Math.ceil((l.left + l.w) / STEP) + 1;
    const t = time;
    const near = pointer.on > 0.01;

    for (let j = from; j < to; j++) {
      const r = j + first;
      const gy = j * STEP - shift;
      const sy = r * STEP;
      // Strongest behind the top of the page, fading towards the bottom so it never competes with the content.
      const fade = 1 - 0.65 * Math.min(1, Math.max(0, gy / h));
      for (let i = colFrom; i < colTo; i++) {
        const g = grain(r, i);
        const x = i * STEP + (g - 0.5) * STEP;
        const y = gy + (grain(i, r) - 0.5) * STEP;
        // Ripple bands: slanted a little, bent by slow swells that drift over time.
        let phase =
          (sy + y - gy + x * 0.16) * WAVE +
          8 * Math.sin(x * 0.0052 + sy * 0.0021 + t * 0.00014) +
          2.6 * Math.sin(x * 0.0157 - sy * 0.0047 - t * 0.00023) +
          0.7 * Math.sin(x * 0.041 + sy * 0.013 + t * 0.0004);
        let touch = 0;
        if (near) {
          // The pointer is like a hand pressed into the sand: ripples bow out around it, and the stirred
          // grains catch a little more light.
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          touch = pointer.on * Math.exp(-(dx * dx + dy * dy) / (REACH * REACH));
          phase -= PRESS * touch;
        }
        // Sand ripples have a gentle windward slope and a sharper crest, so lift and pinch the sine.
        const v = 0.5 + 0.5 * Math.sin(phase);
        const lit = Math.min(1, v * v * v + 0.45 * touch);
        // Grains gather on the lit faces and thin out in the troughs.
        if (g > 0.18 + 0.72 * lit) continue;
        const level = Math.min(SHADES - 1, Math.floor((0.2 + 0.8 * lit) * Math.min(1, fade + touch) * SHADES));
        const b = buckets[level];
        b.xs[b.n] = x - l.left;
        b.ys[b.n] = y - l.top;
        b.n++;
      }
    }

    for (let s = 0; s < SHADES; s++) {
      const b = buckets[s];
      if (!b.n) continue;
      ctx.fillStyle = `rgba(${rgb}, ${(strength * l.dim * (s + 1)) / SHADES})`;
      ctx.beginPath();
      for (let k = 0; k < b.n; k++) ctx.rect(b.xs[k], b.ys[k], 1.4, 1.4);
      ctx.fill();
    }
  };

  // About 30 frames a second is plenty for something this slow, and half the work.
  const loop = (now: number) => {
    raf = requestAnimationFrame(loop);
    if (now - last < 32) return;
    time += Math.min(now - last, 64);
    last = now;
    draw();
  };

  const start = () => {
    cancelAnimationFrame(raf);
    if (still.matches || document.hidden) {
      pointer.on = 0;
      draw();
      return;
    }
    last = performance.now();
    raf = requestAnimationFrame(loop);
  };

  const onMove = (e: PointerEvent) => {
    pointer.tx = e.clientX;
    pointer.ty = e.clientY;
    if (pointer.target === 0) {
      pointer.x = e.clientX;
      pointer.y = e.clientY;
    }
    pointer.target = 1;
  };
  const onLeave = () => {
    pointer.target = 0;
  };
  // A finger lifting off a touch screen should let the sand settle, as a mouse leaving the window does.
  const onUp = (e: PointerEvent) => {
    if (e.pointerType !== "mouse") onLeave();
  };
  // Resizing wipes the canvas, and the loop only paints every other frame, so paint straight away
  // or the sand flickers for as long as the window edge is being dragged.
  const onResize = () => {
    resize();
    draw();
  };
  const onScroll = () => {
    if (still.matches) draw();
  };

  readColor();
  resize();
  start();
  // The theme can change without a reload, from Settings.
  const themeWatch = new MutationObserver(() => {
    readColor();
    if (still.matches) draw();
  });
  themeWatch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "class", "style"] });
  window.addEventListener("pointermove", onMove, { passive: true });
  document.documentElement.addEventListener("pointerleave", onLeave);
  window.addEventListener("blur", onLeave);
  window.addEventListener("pointerup", onUp, { passive: true });
  window.addEventListener("pointercancel", onUp, { passive: true });
  window.addEventListener("resize", onResize);
  window.addEventListener("scroll", onScroll, { passive: true });
  document.addEventListener("visibilitychange", start);
  still.addEventListener("change", start);

  return () => {
    cancelAnimationFrame(raf);
    themeWatch.disconnect();
    window.removeEventListener("pointermove", onMove);
    document.documentElement.removeEventListener("pointerleave", onLeave);
    window.removeEventListener("blur", onLeave);
    window.removeEventListener("pointerup", onUp);
    window.removeEventListener("pointercancel", onUp);
    window.removeEventListener("resize", onResize);
    window.removeEventListener("scroll", onScroll);
    document.removeEventListener("visibilitychange", start);
    still.removeEventListener("change", start);
  };
}
