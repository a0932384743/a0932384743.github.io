const motionPreference = matchMedia('(prefers-reduced-motion: reduce)');
const accent = '#6546db';
const motionToggle = document.querySelector('.motion-toggle');
let paused = false;
const motionEnabled = () => !paused && !motionPreference.matches;

function updateMotionToggle() {
  if (!motionToggle) return;
  motionToggle.hidden = motionPreference.matches;
  motionToggle.textContent = paused ? '播放動畫' : '暫停動畫';
}

motionToggle?.addEventListener('click', () => {
  paused = !paused;
  updateMotionToggle();
  motionToggle.dispatchEvent(new Event('motionchange'));
});
motionPreference.addEventListener('change', updateMotionToggle);
updateMotionToggle();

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
  const border = active ? '#7660cc' : '#9a9bd5';
  polygon(context, [left, bottom, [x, y + depth + height], [x - width, y + height]], '#a79aee', border);
  polygon(context, [bottom, right, [x + width, y + height], [x, y + depth + height]], '#7465c5', border);
  const surface = context.createLinearGradient(x - width, y - depth, x + width, y + depth);
  surface.addColorStop(0, active ? '#f0bbfa' : '#cdd5ff');
  surface.addColorStop(1, '#b5c3f5');
  polygon(context, [left, top, right, bottom], surface, border);
}

function grid(context, width, height, spacing) {
  context.strokeStyle = '#6654b926';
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
  context.strokeStyle = '#7564c7a0';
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
  trail.addColorStop(0, '#6546db00');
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
    if (!frame && visible && width && height && (needsDraw || motionEnabled())) {
      frame = requestAnimationFrame(render);
    }
  }

  function render(time) {
    frame = 0;
    if (!visible) return;
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.clearRect(0, 0, width, height);
    draw(context, width, height, motionEnabled() ? time / 1000 : 0);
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
  motionToggle?.addEventListener('motionchange', redraw);
  return redraw;
}

const network = document.querySelector('#network');
const cloudStage = network.closest('.cloud-stage');
const cloudControls = document.querySelector('.cloud-controls');
const cloudNodes = [
  'IoT 裝置收集感測值，並送出遙測資料。',
  'Kubernetes 上的服務接收並處理遙測資料。',
  'Grafana 儀表板呈現指標，協助維運人員追蹤狀態。'
];
const cloudNodeButtons = [...document.querySelectorAll('[data-node]')];
const cloudStatus = cloudControls?.querySelector('.cloud-status');
const cloudSend = cloudControls?.querySelector('[data-cloud-send]');
let selectedNode = 0;
let cloudYaw = 0;
let cloudPitch = 0;
let cloudDragging = null;
let cloudTimers = [];
let cloudPacket = false;

function refreshCloud() {
  cloudStage?.dispatchEvent(new Event('cloudchange'));
}

function selectCloudNode(index, message = cloudNodes[index]) {
  selectedNode = index;
  cloudNodeButtons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
  if (cloudStatus) cloudStatus.textContent = message;
  refreshCloud();
}

function stopCloudSimulation() {
  cloudTimers.forEach(clearTimeout);
  cloudTimers = [];
  cloudPacket = false;
  if (cloudSend) cloudSend.disabled = false;
}

function rotateCloud(dx, dy) {
  cloudYaw += dx;
  cloudPitch = Math.max(-0.8, Math.min(0.8, cloudPitch + dy));
  refreshCloud();
}

if (cloudStage && cloudControls) {
  cloudControls.hidden = false;
  cloudNodeButtons.forEach((button, index) => button.addEventListener('click', () => {
    stopCloudSimulation();
    selectCloudNode(index);
  }));
  cloudSend.addEventListener('click', () => {
    cloudSend.disabled = true;
    cloudPacket = true;
    selectCloudNode(0, '1／3 · 裝置送出一筆模擬遙測資料。');
    cloudTimers = [
      setTimeout(() => selectCloudNode(1, '2／3 · Kubernetes 服務接收並處理資料。'), 950),
      setTimeout(() => {
        stopCloudSimulation();
        selectCloudNode(2, '3／3 · Grafana 顯示模擬指標，資料傳送完成。');
      }, 1900)
    ];
  });
  cloudControls.querySelector('[data-cloud-reset]').addEventListener('click', () => {
    stopCloudSimulation();
    cloudYaw = 0;
    cloudPitch = 0;
    selectCloudNode(0);
  });

  cloudStage.addEventListener('keydown', (event) => {
    if (event.target !== cloudStage) return;
    const direction = {
      ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0],
      ArrowUp: [0, -0.12], ArrowDown: [0, 0.12]
    }[event.key];
    if (!direction) return;
    event.preventDefault();
    rotateCloud(...direction);
  });

  cloudStage.addEventListener('pointerdown', (event) => {
    if (event.target.id !== 'network' || !event.isPrimary || event.button !== 0) return;
    cloudDragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
    cloudStage.setPointerCapture(event.pointerId);
  });
  cloudStage.addEventListener('pointermove', (event) => {
    if (cloudDragging?.id !== event.pointerId) return;
    rotateCloud((event.clientX - cloudDragging.x) * 0.012, (event.clientY - cloudDragging.y) * 0.008);
    cloudDragging.x = event.clientX;
    cloudDragging.y = event.clientY;
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((type) => {
    cloudStage.addEventListener(type, (event) => {
      if (cloudDragging?.id === event.pointerId) cloudDragging = null;
    });
  });
}

function mountHeroFallback() {
  const redraw = mountCanvas(network, drawHeroFallback);
  if (redraw) cloudStage?.addEventListener('cloudchange', redraw);
}

const resumePrint = document.querySelector('.resume-print');
if (resumePrint) {
  resumePrint.hidden = false;
  resumePrint.addEventListener('click', () => window.print());
}
let pointerX = 0;
let pointerY = 0;
network.parentElement.addEventListener('pointermove', (event) => {
  if (event.pointerType !== 'mouse') return;
  const bounds = event.currentTarget.getBoundingClientRect();
  pointerX = (event.clientX - bounds.left) / bounds.width - 0.5;
  pointerY = (event.clientY - bounds.top) / bounds.height - 0.5;
});
network.parentElement.addEventListener('pointerleave', () => {
  pointerX = 0;
  pointerY = 0;
});

function drawHeroFallback(context, width, height, time) {
  grid(context, width, height, 38);
  const scale = Math.min(width / 500, height / 400);
  const offsetX = motionEnabled() ? pointerX * 30 : 0;
  const offsetY = motionEnabled() ? pointerY * 22 : 0;
  context.save();
  context.translate(width / 2 + offsetX, height / 2 + offsetY);
  context.scale(scale, scale);
  context.rotate(cloudYaw * 0.4);
  context.translate(0, cloudPitch * 25);
  const satellites = [
    [-155, 7], [151, -15], [-94, -97], [91, 94], [-89, 101], [89, -106]
  ];

  satellites.forEach(([x, y], index) => {
    connect(context, [0, 14], [x, y], (time / 3 + index / satellites.length) % 1);
    const highlighted = index === selectedNode * 2;
    if (highlighted) {
      context.shadowColor = accent;
      context.shadowBlur = cloudPacket ? 26 : 15;
    }
    platform(context, x, y, highlighted ? 34 : 24, 12, 8, highlighted);
    context.shadowBlur = 0;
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
}

const steps = [...document.querySelectorAll('.step')];
const stageLinks = [...document.querySelectorAll('.stage-nav a')];
const stageLabels = [
  { nodes: ['Web UI', 'API', 'Device Data'], color: '#6546db' },
  { nodes: ['On-Premises', 'VPN', 'AWS'], color: '#00668b' },
  { nodes: ['Metrics', 'Logs', 'Alerts'], color: '#a32d67' }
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
    context.fillStyle = index === 1 ? stageLabels[activeStage].color : '#394372';
    context.font = '600 17px ui-monospace, monospace';
    context.textAlign = 'center';
    context.fillText(stageLabels[activeStage].nodes[index], x, y + 67);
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

stageLinks.forEach((link, index) => {
  link.addEventListener('click', (event) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const step = steps[index];
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    step.scrollIntoView({ block: 'start', behavior: 'instant' });
    setStage(index);
  });
});
addEventListener('scroll', () => {
  if (!pendingScroll) pendingScroll = requestAnimationFrame(updateStageFromScroll);
}, { passive: true });
addEventListener('resize', updateStageFromScroll);
setStage(0);
updateStageFromScroll();

async function startHero() {
  // A separate canvas keeps the 2D fallback usable if WebGL initialization fails.
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  let renderer;
  try {
    const webgl = canvas.getContext('webgl2', { alpha: true, antialias: true });
    if (!webgl) throw new Error('WebGL 2 unavailable');
    network.dataset.renderer = 'loading-three';
    const THREE = await import('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js');
    renderer = new THREE.WebGLRenderer({ canvas, context: webgl, alpha: true, antialias: true });
    renderer.setClearColor(0xffffff, 0);
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(37, 1, 0.1, 80);
    camera.position.set(7, 5, 9);
    camera.lookAt(0, 0.2, 0);
    const model = new THREE.Group();
    scene.add(model);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9b89d4, 2.6));
    const light = new THREE.DirectionalLight(0xffffff, 3);
    light.position.set(1, 5, 4);
    scene.add(light);

    const core = new THREE.Mesh(
      new THREE.IcosahedronGeometry(1.25, 0),
      new THREE.MeshPhysicalMaterial({ color: 0x7454ff, metalness: 0.17, roughness: 0.26, clearcoat: 0.7, flatShading: true })
    );
    model.add(core);
    const outline = new THREE.LineSegments(
      new THREE.EdgesGeometry(core.geometry),
      new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.52 })
    );
    core.add(outline);
    const rail = new THREE.Mesh(
      new THREE.TorusGeometry(2.5, 0.021, 8, 100),
      new THREE.MeshBasicMaterial({ color: 0x8d75ee, transparent: true, opacity: 0.62 })
    );
    rail.rotation.x = Math.PI / 2;
    model.add(rail);
    const secondRail = rail.clone();
    secondRail.rotation.x = Math.PI / 3.8;
    secondRail.rotation.y = Math.PI / 4;
    model.add(secondRail);

    const geometry = new THREE.BoxGeometry(0.48, 0.48, 0.48);
    const colors = [0x13bcea, 0xf76ab1, 0xffae39, 0x4ed0b0, 0x9f7af5, 0x52a3ff];
    const satellites = colors.map((color) => {
      const cube = new THREE.Mesh(geometry, new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, clearcoat: 0.7 }));
      model.add(cube);
      return cube;
    });

    let visible = false;
    let frame = 0;
    let time = 0;
    let lastFrame = null;
    function queueRender() {
      if (visible && !frame) frame = requestAnimationFrame(render);
    }

    function render(timestamp) {
      frame = 0;
      if (!visible) return;
      if (motionEnabled() && lastFrame !== null) time += Math.min(timestamp - lastFrame, 40) / 1000;
      lastFrame = motionEnabled() ? timestamp : null;
      const viewX = motionEnabled() ? pointerX : 0;
      const viewY = motionEnabled() ? pointerY : 0;
      model.rotation.set(cloudPitch + viewY * 0.32, cloudYaw + time * 0.21 + viewX * 0.48, 0);
      core.position.y = 0.2 + Math.sin(time * 1.6) * 0.16;
      core.rotation.set(time * 0.28, time * 0.38, 0.14);
      satellites.forEach((cube, index) => {
        const angle = index * Math.PI / 3 + time * (index % 2 === 0 ? 0.36 : -0.28);
        cube.position.set(Math.cos(angle) * 2.5, Math.sin(angle + index) * 0.64, Math.sin(angle) * 2.5);
        cube.rotation.set(time * 0.7 + index, time * 0.5 + index, index * 0.22);
        const highlighted = index === selectedNode * 2;
        cube.scale.setScalar(highlighted ? 1.45 : 1);
        cube.material.emissive.setHex(highlighted ? colors[index] : 0);
        cube.material.emissiveIntensity = highlighted && cloudPacket ? 0.7 : 0.18;
      });
      renderer.render(scene, camera);
      if (motionEnabled()) queueRender();
    }

    const observer = new ResizeObserver(() => {
      const { clientWidth: width, clientHeight: height } = canvas;
      if (!width || !height) return;
      camera.aspect = width / height;
      camera.zoom = Math.min(1, camera.aspect / 1.12);
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
      queueRender();
    });
    const visibility = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      lastFrame = null;
      if (visible) queueRender();
    });
    const refreshMotion = () => {
      lastFrame = null;
      queueRender();
    };
    canvas.addEventListener('webglcontextlost', () => {
      visible = false;
      cancelAnimationFrame(frame);
      observer.disconnect();
      visibility.disconnect();
      motionPreference.removeEventListener('change', refreshMotion);
      motionToggle?.removeEventListener('motionchange', refreshMotion);
      cloudStage?.removeEventListener('cloudchange', queueRender);
      network.dataset.renderer = 'webgl-context-lost';
      canvas.replaceWith(network);
      mountHeroFallback();
    }, { once: true });
    canvas.id = network.id;
    canvas.dataset.renderer = 'three';
    network.replaceWith(canvas);
    observer.observe(canvas);
    visibility.observe(canvas);
    cloudStage?.addEventListener('cloudchange', queueRender);
    motionPreference.addEventListener('change', refreshMotion);
    motionToggle?.addEventListener('motionchange', refreshMotion);
  } catch {
    network.dataset.renderer = network.dataset.renderer === 'loading-three' ? 'three-unavailable' : 'webgl-unavailable';
    renderer?.dispose();
    mountHeroFallback();
  }
}

startHero();
