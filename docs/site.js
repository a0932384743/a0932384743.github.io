const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const accent = '#9af2cf';

function polygon(context, points, fill, stroke) {
  context.beginPath();
  points.forEach(([x, y], index) => {
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  });
  context.closePath();
  context.fillStyle = fill;
  context.fill();
  context.strokeStyle = stroke;
  context.stroke();
}

function platform(context, x, y, width, depth, height, active) {
  const left = [x - width, y];
  const top = [x, y - depth];
  const right = [x + width, y];
  const bottom = [x, y + depth];
  const border = active ? '#82dcb8' : '#3b6666';
  polygon(context, [left, bottom, [x, y + depth + height], [x - width, y + height]], '#143a36', border);
  polygon(context, [bottom, right, [x + width, y + height], [x, y + depth + height]], '#0d2929', border);
  const surface = context.createLinearGradient(x - width, y - depth, x + width, y + depth);
  surface.addColorStop(0, active ? '#4a9983' : '#244b4a');
  surface.addColorStop(1, '#102e2d');
  polygon(context, [left, top, right, bottom], surface, border);
}

function grid(context, width, height, spacing) {
  context.strokeStyle = '#8bddd013';
  context.beginPath();
  for (let x = -height; x < width + height; x += spacing) {
    context.moveTo(x, 0);
    context.lineTo(x + height * 1.7, height);
    context.moveTo(x, 0);
    context.lineTo(x - height * 1.7, height);
  }
  context.stroke();
}

function connect(context, start, end, progress) {
  const [x, y] = start;
  const [endX, endY] = end;
  const dx = endX - x;
  const dy = endY - y;
  const length = Math.hypot(dx, dy) || 1;
  context.strokeStyle = '#70bea19c';
  context.beginPath();
  context.moveTo(x, y);
  context.lineTo(endX, endY);
  context.stroke();

  const trail = context.createLinearGradient(
    x + dx * progress - dx / length * 24,
    y + dy * progress - dy / length * 24,
    x + dx * progress,
    y + dy * progress
  );
  trail.addColorStop(0, '#9af2cf00');
  trail.addColorStop(1, accent);
  context.strokeStyle = trail;
  context.lineWidth = 2;
  context.beginPath();
  context.moveTo(x + dx * Math.max(0, progress - 24 / length), y + dy * Math.max(0, progress - 24 / length));
  context.lineTo(x + dx * progress, y + dy * progress);
  context.stroke();
  context.lineWidth = 1;
}

function mountCanvas(canvas, draw) {
  const context = canvas.getContext('2d');
  if (!context) return;
  let visible = false;
  let frame = 0;
  let width = 0;
  let height = 0;
  let needsDraw = true;
  let pixelRatio = 1;

  function schedule() {
    if (!frame && visible && width && height && (needsDraw || !motionPreference.matches)) {
      frame = requestAnimationFrame(render);
    }
  }

  function render(time) {
    frame = 0;
    if (!visible) return;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    draw(context, width, height, motionPreference.matches ? 0 : time / 1000);
    needsDraw = false;
    schedule();
  }

  function redraw() {
    needsDraw = true;
    schedule();
  }

  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    redraw();
  }

  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (!visible) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    redraw();
  }).observe(canvas);
  motionPreference.addEventListener('change', redraw);
  return redraw;
}

const network = document.querySelector('#network');
let pointerX = 0;
let pointerY = 0;
network.parentElement.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const bounds = network.getBoundingClientRect();
  pointerX = (event.clientX - bounds.left) / bounds.width - 0.5;
  pointerY = (event.clientY - bounds.top) / bounds.height - 0.5;
});
network.parentElement.addEventListener('pointerleave', () => {
  pointerX = 0;
  pointerY = 0;
});

mountCanvas(network, (context, width, height, time) => {
  grid(context, width, height, 38);
  const scale = Math.min(width / 500, height / 400);
  const offsetX = motionPreference.matches ? 0 : pointerX * 30;
  const offsetY = motionPreference.matches ? 0 : pointerY * 22;
  context.save();
  context.translate(width / 2 + offsetX, height / 2 + offsetY);
  context.scale(scale, scale);
  const satellites = [
    [-155, 7], [151, -15], [-94, -97], [91, 94], [-89, 101], [89, -106]
  ];

  satellites.forEach(([x, y], index) => {
    connect(context, [0, 14], [x, y], (time / 3 + index / satellites.length) % 1);
    platform(context, x, y, 24, 12, 8, index % 2 === 0);
  });

  platform(context, 0, 26, 110, 53, 20, false);
  platform(context, 0, 1, 96, 46, 20, true);
  platform(context, 0, -25, 78, 38, 20, true);
  const float = Math.sin(time * 1.25) * 8;
  context.shadowColor = accent;
  context.shadowBlur = 21;
  platform(context, 0, -67 + float, 50, 25, 17, true);
  context.shadowBlur = 0;
  polygon(context, [[-18, -67 + float], [0, -76 + float], [18, -67 + float], [0, -58 + float]], accent, accent);
  context.restore();
});

const steps = [...document.querySelectorAll('.step')];
const stageLinks = [...document.querySelectorAll('.stage-nav a')];
const stageLabels = [
  ['Web UI', 'API', 'Device Data'],
  ['On-Premises', 'VPN', 'AWS'],
  ['Metrics', 'Logs', 'Alerts']
];
let activeStage = 0;

const redrawArchitecture = mountCanvas(document.querySelector('#architecture'), (context, width, height, time) => {
  grid(context, width, height, 33);
  const unit = Math.min(width / 500, height / 370);
  const nodes = [[-142, 15], [0, -17], [142, 15]];
  context.save();
  context.translate(width / 2, height / 2 - 5);
  context.scale(unit, unit);
  connect(context, nodes[0], nodes[1], (time * 0.45 + 0.2) % 1);
  connect(context, nodes[1], nodes[2], (time * 0.45 + 0.6) % 1);
  nodes.forEach(([x, y], index) => {
    platform(context, x, y, 55, 28, 13, index === 1);
    if (index === 1) platform(context, x, y - 22, 39, 19, 12, true);
    context.fillStyle = index === 1 ? accent : '#d2e4df';
    context.font = '600 17px ui-monospace, monospace';
    context.textAlign = 'center';
    context.fillText(stageLabels[activeStage][index], x, y + 67);
  });
  context.restore();
});

function setStage(index) {
  activeStage = index;
  stageLinks.forEach((link, linkIndex) => {
    if (linkIndex === index) link.setAttribute('aria-current', 'step');
    else link.removeAttribute('aria-current');
  });
  redrawArchitecture?.();
}

let pendingScroll = 0;
function updateStageFromScroll() {
  pendingScroll = 0;
  const pageOffset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop);
  const stepOffset = parseFloat(getComputedStyle(steps[0]).scrollMarginTop);
  const readingLine = pageOffset + stepOffset + 56;
  let index = 0;
  steps.forEach((step, stepIndex) => {
    if (step.getBoundingClientRect().top <= readingLine) index = stepIndex;
  });
  if (activeStage !== index) setStage(index);
}

stageLinks.forEach((link, index) => link.addEventListener('click', () => setStage(index)));
addEventListener('scroll', () => {
  if (!pendingScroll) pendingScroll = requestAnimationFrame(updateStageFromScroll);
}, { passive: true });
addEventListener('resize', updateStageFromScroll);
setStage(0);
updateStageFromScroll();
