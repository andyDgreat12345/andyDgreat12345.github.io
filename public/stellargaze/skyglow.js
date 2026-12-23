(() => {
  const hero = document.querySelector(".hero");
  const canvas = document.querySelector("#skyglow");
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let width, height, base, dye, nextDye, vx, vy, pixels;
  let frame = null;
  let lastInput = 0;
  let lastScroll = window.scrollY;
  let pointer = null;
  let scrollFlow = 0;

  function paint() {
    const data = pixels.data;
    for (let i = 0; i < dye.length; i++) {
      const density = Math.min(1, Math.max(0, dye[i]));
      const color = i * 4;
      data[color] = 226 + 28 * density;
      data[color + 1] = 92 + 62 * density;
      data[color + 2] = 44 + 31 * density;
      data[color + 3] = 143 * density;
    }
    ctx.putImageData(pixels, 0, 0);
  }

  function reset() {
    cancelAnimationFrame(frame);
    frame = null;
    pointer = null;
    const rect = hero.getBoundingClientRect();
    width = rect.width < 650 ? 96 : 160;
    height = Math.min(152, Math.max(64, Math.round(width * rect.height / rect.width)));
    canvas.width = width;
    canvas.height = height;
    base = new Float32Array(width * height);
    vx = new Float32Array(base.length);
    vy = new Float32Array(base.length);
    nextDye = new Float32Array(base.length);
    pixels = ctx.createImageData(width, height);

    // Broad light bloom with folded, finer bands that stretch with the flow.
    for (let row = 0; row < height; row++) {
      for (let col = 0; col < width; col++) {
        const x = col / width;
        const y = row / height;
        const spine = .76 - .63 * x + .085 * Math.sin(x * 12 + .7);
        const falloff = Math.exp(-((x - .30) ** 2 * 7 + (y - spine) ** 2 * 16));
        const fold = 16 * y + 8 * x + 2.4 * Math.sin(x * 10 - y * 4);
        const wisps = .48 + .25 * Math.sin(fold) + .13 * Math.sin(2.1 * fold + 8 * x)
          + .09 * Math.sin(4.2 * fold + 16 * x + 6 * Math.cos(x * 8 + y * 7));
        base[row * width + col] = falloff * (.22 + Math.max(0, wisps) * .65);
      }
    }

    dye = base.slice();
    paint();
  }

  function sample(x, y) {
    x = Math.max(0, Math.min(width - 1.001, x));
    y = Math.max(0, Math.min(height - 1.001, y));
    const left = Math.floor(x);
    const top = Math.floor(y);
    const dx = x - left;
    const dy = y - top;
    const index = top * width + left;
    const upper = dye[index] * (1 - dx) + dye[index + 1] * dx;
    const lower = dye[index + width] * (1 - dx) + dye[index + width + 1] * dx;
    return upper * (1 - dy) + lower * dy;
  }

  function animate(now) {
    frame = null;
    const age = now - lastInput;
    if (age > 2850) {
      dye.set(base);
      vx.fill(0);
      vy.fill(0);
      paint();
      return;
    }

    const recovery = age > 1500 ? .058 : .019;
    scrollFlow *= .91;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = y * width + x;
        const moved = sample(x - vx[i], y - vy[i] - scrollFlow * (.4 + x / width));
        nextDye[i] = moved + (base[i] - moved) * recovery;
        vx[i] *= .927;
        vy[i] *= .927;
      }
    }
    [dye, nextDye] = [nextDye, dye];
    paint();
    frame = requestAnimationFrame(animate);
  }

  function wake() {
    lastInput = performance.now();
    if (frame === null) frame = requestAnimationFrame(animate);
  }

  function stir(x, y, dx, dy) {
    const radius = Math.max(7, width * .11);
    const speed = Math.min(1, Math.hypot(dx, dy) / 3);
    for (let row = Math.max(0, Math.floor(y - radius)); row <= Math.min(height - 1, Math.ceil(y + radius)); row++) {
      for (let col = Math.max(0, Math.floor(x - radius)); col <= Math.min(width - 1, Math.ceil(x + radius)); col++) {
        const ax = (col - x) / radius;
        const ay = (row - y) / radius;
        const distance = Math.hypot(ax, ay);
        if (distance >= 1) continue;
        const force = (1 - distance) ** 2;
        const i = row * width + col;
        vx[i] = Math.max(-4, Math.min(4, vx[i] + force * (dx * .52 + ax * 4 - ay * speed * 2.5)));
        vy[i] = Math.max(-4, Math.min(4, vy[i] + force * (dy * .52 + ay * 4 + ax * speed * 2.5)));
        dye[i] *= 1 - force * .76;
      }
    }
  }

  hero.addEventListener("pointermove", event => {
    if (reducedMotion.matches || (event.pointerType === "touch" && !event.isPrimary)) return;
    const rect = hero.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width * width;
    const y = (event.clientY - rect.top) / rect.height * height;
    const prior = pointer?.id === event.pointerId ? pointer : {x, y};
    pointer = {id: event.pointerId, x, y};
    const dx = x - prior.x;
    const dy = y - prior.y;
    const steps = Math.max(1, Math.min(14, Math.ceil(Math.hypot(dx, dy) / 4)));
    for (let i = 1; i <= steps; i++) {
      stir(prior.x + dx * i / steps, prior.y + dy * i / steps, dx / steps, dy / steps);
    }
    wake();
  });

  for (const event of ["pointerleave", "pointercancel", "pointerup"]) {
    hero.addEventListener(event, () => { pointer = null; });
  }

  window.addEventListener("scroll", () => {
    const delta = window.scrollY - lastScroll;
    lastScroll = window.scrollY;
    if (!delta || reducedMotion.matches || hero.getBoundingClientRect().bottom < 0) return;
    scrollFlow = Math.max(-2, Math.min(2, scrollFlow - delta * .014));
    wake();
  }, {passive: true});

  reducedMotion.addEventListener("change", reset);
  new ResizeObserver(reset).observe(hero);
  reset();
})();
