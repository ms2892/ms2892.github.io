const stages = [-0.69, -0.23, 0.23, 0.69];
const radii = [0.57, 0.51, 0.45, 0.39];
const signalStart = -1.25;
const signalEnd = 1.26;
const labelPoints = {
  request: signalStart,
  serving: stages[1],
  parallel: stages[2],
  response: signalEnd,
};
const lime = '#d7f984';
const traceDuration = 1800;
const paintInterval = 1000 / 32;
const cut = 0.79;
const perimeter = [
  [-cut, -1], [cut, -1], [1, -cut], [1, cut],
  [cut, 1], [-cut, 1], [-1, cut], [-1, -cut],
];

function pointOnPlate(x, u, v) {
  return [x, (u + v) * Math.SQRT1_2, (v - u) * Math.SQRT1_2];
}

function signalPoint(x, offset = 0) {
  return [
    x,
    0.14 * Math.sin(4.5 * x + 0.5) + offset * Math.cos(1.9 * x),
    0.14 * Math.cos(3.7 * x - 0.35) + offset * Math.sin(1.9 * x + 0.5),
  ];
}

// Exported so the poster can be rendered from precisely the same geometry.
export function drawInferenceScene(ctx, width, height, progress = 1, angle = 0, {breath = 0, background, staticOnly = false} = {}) {
  const scale = Math.min(width / 2.62, height / 2.12);
  const yaw = -0.62 + angle * 0.13;
  const pitch = 0.28;
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const tiltSin = Math.sin(pitch);
  const tiltCos = Math.cos(pitch);
  const lineWidth = Math.max(0.65, scale / 267);

  function project([x, y, z]) {
    const horizontal = x * cos - z * sin;
    const depth = x * sin + z * cos;
    const vertical = y * tiltCos - depth * tiltSin;
    const perspective = 3.85 / (3.85 - depth);
    return [
      width * 0.5 + horizontal * scale * perspective,
      height * 0.5 - vertical * scale * perspective,
    ];
  }

  function trace(points, {stroke, fill, weight = 1, closed = false, dash = []}) {
    ctx.beginPath();
    for (const [index, point] of points.entries()) {
      const [x, y] = project(point);
      if (index === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    if (closed) ctx.closePath();
    if (fill) {
      ctx.fillStyle = fill;
      ctx.fill();
    }
    if (stroke) {
      ctx.setLineDash(dash);
      ctx.lineWidth = weight * lineWidth;
      ctx.strokeStyle = stroke;
      ctx.stroke();
    }
  }

  function dot(point, radius, color, outline) {
    const [x, y] = project(point);
    ctx.beginPath();
    ctx.arc(x, y, Math.max(0.7, radius * scale / 280), 0, Math.PI * 2);
    if (color) {
      ctx.fillStyle = color;
      ctx.fill();
    }
    if (outline) {
      ctx.setLineDash([]);
      ctx.lineWidth = lineWidth;
      ctx.strokeStyle = outline;
      ctx.stroke();
    }
  }

  function pathBetween(from, to, offset = 0, steps = 54) {
    return Array.from({length: steps + 1}, (_, i) => signalPoint(from + (to - from) * i / steps, offset));
  }

  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (background) {
    ctx.drawImage(background, 0, 0, width, height);
  } else {
    ctx.clearRect(0, 0, width, height);
    ctx.fillStyle = '#141716';
    ctx.fillRect(0, 0, width, height);

    // A sparse reference grid beneath the plates establishes scale and depth.
    const floor = -0.85;
    for (let i = 0; i <= 10; i++) {
      const x = -1.34 + i * 0.268;
      const z = -0.87 + i * 0.174;
      trace([[x, floor, -0.87], [x, floor, 0.87]], {stroke: '#262c27', weight: 0.66});
      trace([[-1.34, floor, z], [1.34, floor, z]], {stroke: '#262c27', weight: 0.66});
    }

    for (const [index, x] of stages.entries()) {
      const radius = radii[index];
      const outline = perimeter.map(([u, v]) => pointOnPlate(x, u * radius, v * radius));
      const lower = pointOnPlate(x, -radius * cut, -radius);
      trace([lower, [x, floor, lower[2]]], {stroke: '#50594b', weight: 0.75, dash: [2, 5]});
      dot([x, floor, lower[2]], 2, '#82917a');

      const edge = index === 2 ? '#a2b78c' : '#607059';
      trace(outline, {closed: true, fill: '#1a201b', stroke: edge, weight: 1.08});
      trace(perimeter.map(([u, v]) => pointOnPlate(x, u * radius * 0.91, v * radius * 0.91)), {
        closed: true, stroke: '#3d483c', weight: 0.6,
      });

      for (let row = -7; row <= 7; row++) {
        const u = row * radius / 8;
        const limit = radius * (Math.abs(row) === 7 ? 0.77 : 0.86);
        trace([pointOnPlate(x, u, -limit), pointOnPlate(x, u, limit)], {stroke: '#303c31', weight: 0.63});
        trace([pointOnPlate(x, -limit, u), pointOnPlate(x, limit, u)], {stroke: '#303c31', weight: 0.63});

        for (let col = -7; col <= 7; col++) {
          if (Math.abs(row) === 7 && Math.abs(col) === 7) continue;
          const pattern = (row * row + col * col + 9 * row + index * 13 + col * 5 + 150) % 19;
          if (pattern > 9) continue;
          const point = pointOnPlate(x, u, col * radius / 8);
          dot(point, pattern === 0 ? 2 : 1.05, pattern < 2 ? '#93a485' : '#53664b');
        }
      }

      for (const corner of [0, 2, 4, 6]) dot(outline[corner], 2.05, edge);
      const inset = radius * 0.16;
      const tiles = [
        pointOnPlate(x, -inset, -inset), pointOnPlate(x, inset, -inset),
        pointOnPlate(x, inset, inset), pointOnPlate(x, -inset, inset),
      ];
      trace(tiles, {fill: '#2c3827', stroke: '#879a75', weight: 0.72, closed: true});

      // Three short traces at each face lead from the plate edge into its lattice.
      for (const lane of [0, 1, 2]) {
        const y = radius * (0.49 - lane * 0.18);
        trace([
          pointOnPlate(x, -radius, y), pointOnPlate(x, -radius * 0.68, y),
          pointOnPlate(x, -radius * 0.53, y - radius * 0.15), pointOnPlate(x, -radius * 0.31, y - radius * 0.15),
        ], {stroke: index === 2 ? '#899e73' : '#5d7053', weight: 0.72});
      }
    }

    for (const offset of [-0.22, -0.15, -0.08, 0.08, 0.15, 0.22]) {
      trace(pathBetween(-1.21, 1.21, offset), {stroke: '#657655', weight: 0.64, dash: [2, 5]});
    }
  }

  if (staticOnly) return;
  const head = signalStart + (signalEnd - signalStart) * progress;
  trace(pathBetween(signalStart, signalEnd), {stroke: '#78864d', weight: 1.25});
  const litPath = pathBetween(signalStart, head);
  if (breath > 0) {
    trace(litPath, {stroke: `rgba(215, 249, 132, ${breath * 0.12})`, weight: 8 + breath * 5});
  }
  trace(litPath, {stroke: '#6c8038', weight: 6 + breath * 1.5});
  trace(litPath, {stroke: lime, weight: 1.75});

  for (const x of [signalStart, ...stages, signalEnd]) {
    const lit = x <= head;
    const marker = signalPoint(x);
    if (lit && breath > 0) {
      dot(marker, 8 + breath * 5, `rgba(215, 249, 132, ${breath * 0.16})`);
    }
    dot(marker, 7.4, '#20291c', lit ? '#82974e' : '#53634d');
    dot(marker, 2.9, lit ? lime : '#88967c');
  }

  if (progress > 0 && progress < 1) dot(signalPoint(head), 4.4, '#f1ffbd');
  return Object.fromEntries(
    Object.entries(labelPoints).map(([name, x]) => [name, project(signalPoint(x))])
  );
}

function mountScene(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const picture = canvas.closest('.signal-picture');
  const labels = [...(picture?.querySelectorAll('[data-signal-anchor]') ?? [])];
  const panel = canvas.closest('.signal-frame');
  const replay = panel?.querySelector('[data-signal-replay]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const background = document.createElement('canvas');
  const backgroundContext = background.getContext('2d');

  let visible = false;
  let hasPlayed = false;
  let traceStart = null;
  let progress = 1;
  let angle = 0;
  let backgroundAngle;
  let frame = 0;
  let paintedAt = -Infinity;
  let width = 0;
  let height = 0;

  function redraw() {
    if (!width || !height) return;
    if (backgroundContext && backgroundAngle !== angle) {
      drawInferenceScene(backgroundContext, width, height, 1, angle, {staticOnly: true});
      backgroundAngle = angle;
    }

    const eased = progress * progress * (3 - 2 * progress);
    const points = drawInferenceScene(ctx, width, height, eased, angle, {
      background: backgroundContext ? background : undefined,
    });

    for (const label of labels) {
      const point = points[label.dataset.signalAnchor];
      if (!point) continue;
      const [x, y] = point;
      const xPosition = `${(x / width * 100).toFixed(2)}%`;
      const yPosition = `${(y / height * 100).toFixed(2)}%`;
      if (label.style.getPropertyValue('--point-x') !== xPosition) label.style.setProperty('--point-x', xPosition);
      if (label.style.getPropertyValue('--point-y') !== yPosition) label.style.setProperty('--point-y', yPosition);
    }
    if (!canvas.dataset.rendered) canvas.dataset.rendered = 'true';
  }

  function resize(bounds) {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = bounds.width;
    height = bounds.height;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (backgroundContext) {
      background.width = canvas.width;
      background.height = canvas.height;
      backgroundContext.setTransform(ratio, 0, 0, ratio, 0, 0);
      backgroundAngle = undefined;
    }
    redraw();
    synchronizeMotion();
  }

  function canAnimate() {
    return visible && width > 0 && height > 0 && !reducedMotion.matches && !document.hidden;
  }

  function queueDraw() {
    if (!frame) frame = requestAnimationFrame(tick);
  }

  function finishTrace() {
    traceStart = null;
    progress = 1;
    panel?.removeAttribute('data-tracing');
  }

  function playTrace() {
    if (!canAnimate()) return;
    hasPlayed = true;
    traceStart = performance.now();
    progress = 0;
    paintedAt = -Infinity;
    panel?.setAttribute('data-tracing', '');
    redraw();
    queueDraw();
  }

  function tick(now) {
    frame = 0;
    if (!canAnimate()) return;

    if (traceStart !== null) {
      progress = Math.min(1, Math.max(0, (now - traceStart) / traceDuration));
      if (progress === 1) finishTrace();
    }
    if (traceStart === null || now - paintedAt >= paintInterval) {
      redraw();
      paintedAt = now;
    }
    if (traceStart !== null) queueDraw();
  }

  function synchronizeMotion() {
    if (replay) replay.hidden = !canvas.dataset.rendered || reducedMotion.matches;

    if (!canAnimate()) {
      cancelAnimationFrame(frame);
      frame = 0;
      if (traceStart !== null || angle !== 0) {
        finishTrace();
        angle = 0;
        redraw();
      }
      return;
    }
    if (!hasPlayed) playTrace();
  }

  // Measure the canvas at its layout size before drawing its first frame.
  new ResizeObserver(([entry]) => resize(entry.contentRect)).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting && entry.intersectionRatio >= 0.2;
    synchronizeMotion();
  }, {threshold: 0.2}).observe(canvas);
  reducedMotion.addEventListener('change', synchronizeMotion);
  document.addEventListener('visibilitychange', synchronizeMotion);

  replay?.addEventListener('click', playTrace);

  canvas.addEventListener('pointermove', (event) => {
    if (!canAnimate() || event.pointerType !== 'mouse') return;
    const {left, width: targetWidth} = canvas.getBoundingClientRect();
    if (!targetWidth) return;
    angle = Math.min(1, Math.max(-1, (event.clientX - left) / targetWidth * 2 - 1));
    queueDraw();
  });
  canvas.addEventListener('pointerleave', () => {
    if (!canAnimate() || angle === 0) return;
    angle = 0;
    queueDraw();
  });
}

if (typeof document !== 'undefined') {
  const canvas = document.querySelector('.signal-stage');
  if (canvas) mountScene(canvas);
}
