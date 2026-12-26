// Lookin' Sharp Men's Haircut Lounge — Interactive Mirror, Accessible Mobile Nav & Lazy 3D Lounge Bridge
// Accessibility first: honors prefers-reduced-motion, keyboard navigation, live status announcements,
// and loads 0 KB of 3D/camera bundles until the visitor explicitly opts in.

const section = document.querySelector('.mirror');
const canvas = document.getElementById('fog');
const ctx = canvas.getContext('2d');
const photo = document.querySelector('.mirror-clear > img');
const hint = document.getElementById('wipe-hint');
const clearBtn = document.getElementById('clear-all');
const handBtn = document.getElementById('hand-on');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Mobile navigation (WCAG keyboard + Escape support)
const menuToggle = document.getElementById('menu-toggle');
const mobileNav = document.getElementById('mobile-nav');
if (menuToggle && mobileNav) {
  const closeMenu = (restoreFocus = false) => {
    menuToggle.setAttribute('aria-expanded', 'false');
    mobileNav.hidden = true;
    if (restoreFocus) menuToggle.focus();
  };
  menuToggle.addEventListener('click', () => {
    const open = menuToggle.getAttribute('aria-expanded') === 'true';
    menuToggle.setAttribute('aria-expanded', String(!open));
    mobileNav.hidden = open;
  });
  mobileNav.addEventListener('click', (e) => {
    if (e.target.closest('a')) closeMenu(false);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
      closeMenu(true);
    }
  });
}

// ---------- Steam Mirror Canvas ----------
let W = 0, H = 0, dpr = 1;
let fogTex = null;
let cleared = still; // WCAG: reduced-motion users start with a crisp, clear mirror
let last = null;
const drips = [];

function buildFog() {
  const r = section.getBoundingClientRect();
  W = r.width;
  H = r.height;
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  if (cleared) {
    ctx.clearRect(0, 0, W, H);
    return;
  }

  const s = 1 / 14;
  const small = document.createElement('canvas');
  small.width = Math.max(2, Math.round(W * s));
  small.height = Math.max(2, Math.round(H * s));
  const sc = small.getContext('2d');
  sc.scale(small.width / W, small.height / H);

  const ir = photo.naturalWidth / photo.naturalHeight;
  const fr = W / H;
  let dw = W, dh = H, dx = 0, dy = 0;
  if (ir > fr) { dw = H * ir; dx = (W - dw) / 2; }
  else { dh = W / ir; dy = (H - dh) / 2; }
  if (photo.complete && photo.naturalWidth) sc.drawImage(photo, dx, dy, dw, dh);

  const wash = sc.createLinearGradient(0, 0, W, 0);
  wash.addColorStop(0, 'rgba(238,243,241,.94)');
  wash.addColorStop(0.44, 'rgba(238,243,241,.78)');
  wash.addColorStop(0.76, 'rgba(238,243,241,.18)');
  sc.fillStyle = wash;
  sc.fillRect(0, 0, W, H);

  document.querySelectorAll('[data-fog]').forEach((el) => {
    const b = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    sc.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    sc.fillStyle = cs.color;
    sc.textBaseline = 'top';
    sc.fillText(el.textContent, b.left - r.left, b.top - r.top + parseFloat(cs.fontSize) * 0.04);
  });

  fogTex = document.createElement('canvas');
  fogTex.width = canvas.width;
  fogTex.height = canvas.height;
  const ft = fogTex.getContext('2d');
  ft.imageSmoothingEnabled = true;
  ft.imageSmoothingQuality = 'high';
  ft.drawImage(small, 0, 0, fogTex.width, fogTex.height);
  ft.setTransform(dpr, 0, 0, dpr, 0, 0);
  ft.fillStyle = 'rgba(240,245,243,.54)';
  ft.fillRect(0, 0, W, H);

  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const beads = Math.round((W * H) / 1000);
  for (let i = 0; i < beads; i++) {
    const x = rnd() * W, y = rnd() * H, rad = 0.6 + rnd() * rnd() * 3.0;
    ft.fillStyle = 'rgba(255,255,255,.52)';
    ft.beginPath(); ft.arc(x, y, rad, 0, Math.PI * 2); ft.fill();
    ft.fillStyle = 'rgba(17,28,24,.07)';
    ft.beginPath(); ft.arc(x + rad * 0.35, y + rad * 0.45, rad * 0.7, 0, Math.PI * 2); ft.fill();
  }

  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(fogTex, 0, 0, W, H);
}

function wipe(x, y, size = 1) {
  if (cleared) return;
  const w = Math.max(56, Math.min(W, H) * 0.11) * size;
  const from = last || { x, y };
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = 'rgba(0,0,0,.28)';
  ctx.lineWidth = w * 1.5;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x, y); ctx.stroke();
  ctx.strokeStyle = 'rgba(0,0,0,.92)';
  ctx.lineWidth = w;
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x, y); ctx.stroke();
  ctx.restore();
  if (!still && Math.random() < 0.12 && drips.length < 36) {
    drips.push({ x: x + (Math.random() - 0.5) * w, y: y + w * 0.45, v: 0.6 + Math.random() * 1.4, life: 60 + Math.random() * 110 });
  }
  last = { x, y };
}

function local(e) {
  const r = section.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

section.addEventListener('pointermove', (e) => {
  if (cleared || e.target.closest('button, a, .spatial-prompt, .spatial-controls, .mirror-ui')) {
    last = null;
    return;
  }
  if (e.pointerType === 'mouse' && e.buttons === 0) {
    const p = local(e);
    wipe(p.x, p.y, 0.7);
    return;
  }
  if (e.buttons || e.pointerType !== 'mouse') {
    const p = local(e);
    wipe(p.x, p.y);
  }
});
section.addEventListener('pointerleave', () => { last = null; });
section.addEventListener('pointerup', () => { last = null; });
section.addEventListener('pointercancel', () => { last = null; });

function frame() {
  if (!cleared && fogTex && !still) {
    ctx.globalAlpha = 0.0028;
    ctx.drawImage(fogTex, 0, 0, W, H);
    ctx.globalAlpha = 1;
  }
  if (drips.length) {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    for (let i = drips.length - 1; i >= 0; i--) {
      const d = drips[i];
      ctx.fillStyle = 'rgba(0,0,0,.6)';
      ctx.beginPath(); ctx.ellipse(d.x, d.y, 2.2, 3.4, 0, 0, Math.PI * 2); ctx.fill();
      d.y += d.v;
      d.x += (Math.random() - 0.5) * 0.6;
      d.life--;
      if (d.life <= 0 || d.y > H) drips.splice(i, 1);
    }
    ctx.restore();
  }
  if (!cleared) requestAnimationFrame(frame);
}

const probe = document.createElement('canvas');
probe.width = 64; probe.height = 36;
const pc = probe.getContext('2d', { willReadFrequently: true });
const measureTimer = setInterval(() => {
  if (cleared || !W) return;
  pc.clearRect(0, 0, 64, 36);
  pc.drawImage(canvas, 0, 0, 64, 36);
  const a = pc.getImageData(0, 0, 64, 36).data;
  let clearCount = 0;
  for (let i = 3; i < a.length; i += 4) if (a[i] < 90) clearCount++;
  if (clearCount / (64 * 36) > 0.52) finishSteam();
}, 450);

function finishSteam(silent = false) {
  if (cleared) return;
  cleared = true;
  clearInterval(measureTimer);
  section.classList.add('is-clear');
  fadeSteam(1);
  if (!silent) hint.textContent = "Mirror cleared. Lookin' sharp.";
  clearBtn.hidden = true;
}

function fadeSteam(t) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
  if (t < 24 && !still) requestAnimationFrame(() => fadeSteam(t + 1));
  else ctx.clearRect(0, 0, W, H);
}

clearBtn.addEventListener('click', () => {
  if (still) { finishSteam(); return; }
  let row = 0;
  const rows = 6;
  const sweep = () => {
    const y = ((row + 0.5) * H) / rows;
    last = { x: -40, y };
    for (let x = 0; x <= W + 40; x += 40) wipe(x, y + Math.sin(x / 90) * 10, 1.6);
    last = null;
    row++;
    if (row < rows) setTimeout(sweep, 65);
    else finishSteam();
  };
  sweep();
});

// ---------- Hand-wipe camera (existing feature, hardened with aria-pressed) ----------
let handLandmarker = null, handCamOn = false, dot = null;
handBtn.addEventListener('click', async () => {
  if (handCamOn) { stopHandCam(); return; }
  handBtn.textContent = 'Starting camera…';
  try {
    const video = document.getElementById('cam');
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } });
    await video.play();
    if (!handLandmarker) {
      const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
      const files = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
      handLandmarker = await vision.HandLandmarker.createFromOptions(files, {
        baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' },
        runningMode: 'VIDEO',
        numHands: 1
      });
    }
    handCamOn = true;
    handBtn.setAttribute('aria-pressed', 'true');
    handBtn.textContent = 'Stop hand cam';
    hint.textContent = 'Wave your hand across the mirror. Camera stays on your device.';
    dot = document.createElement('span');
    dot.className = 'hand-dot';
    dot.setAttribute('aria-hidden', 'true');
    section.appendChild(dot);
    trackHand(video);
  } catch {
    handBtn.setAttribute('aria-pressed', 'false');
    handBtn.textContent = 'Camera unavailable';
    hint.textContent = 'No camera detected. Drag a finger or mouse, or click Clear steam.';
  }
});

function trackHand(video) {
  if (!handCamOn) return;
  const res = handLandmarker.detectForVideo(video, performance.now());
  const hand = res.landmarks && res.landmarks[0];
  if (hand) {
    const palm = hand[9];
    const x = (1 - palm.x) * W;
    const y = palm.y * H;
    if (!cleared) wipe(x, y, 1.5);
    dot.style.transform = `translate(${x}px, ${y}px)`;
    dot.hidden = false;
  } else {
    last = null;
    if (dot) dot.hidden = true;
  }
  requestAnimationFrame(() => trackHand(video));
}

function stopHandCam() {
  handCamOn = false;
  const v = document.getElementById('cam');
  if (v.srcObject) v.srcObject.getTracks().forEach((t) => t.stop());
  v.srcObject = null;
  if (dot) { dot.remove(); dot = null; }
  handBtn.setAttribute('aria-pressed', 'false');
  handBtn.textContent = 'Wipe with hand';
}

// ---------- Lazy-Loaded 3D Gaussian Splat + Head-Tracking Opt-In ----------
const promptCard = document.getElementById('spatial-prompt');
const controlsCard = document.getElementById('spatial-controls');
const statusEl = document.getElementById('spatial-status');
const enterHeadBtn = document.getElementById('enter-3d-head');
const enterPointerBtn = document.getElementById('enter-3d-pointer');
const dismiss3dBtn = document.getElementById('dismiss-3d');
const reopen3dBtn = document.getElementById('reopen-3d');
const exit3dBtn = document.getElementById('exit-3d');
let spatialController = null;

async function launch3D(useHeadTracking) {
  if (handCamOn) stopHandCam();
  finishSteam(true);
  statusEl.textContent = useHeadTracking
    ? 'Loading 3D Gaussian Splat lounge and local head tracking…'
    : 'Loading 3D Gaussian Splat lounge…';
  try {
    if (!spatialController) {
      const mod = await import('./spatial-lounge.js?v=20261226a');
      spatialController = await mod.createSpatialLounge({
        hero: section,
        stage: document.getElementById('splat-stage'),
        canvas: document.getElementById('splat-canvas'),
        video: document.getElementById('cam'),
        modeLabel: document.getElementById('spatial-mode-label'),
        toggleCamBtn: document.getElementById('toggle-head-cam'),
        statusEl
      });
    }
    await spatialController.start({ headTracking: useHeadTracking });
    promptCard.hidden = true;
    controlsCard.hidden = false;
    reopen3dBtn.hidden = true;
    exit3dBtn.focus();
  } catch (err) {
    statusEl.textContent = '3D view could not start on this device. You can continue in classic 2D.';
  }
}

enterHeadBtn.addEventListener('click', () => launch3D(true));
enterPointerBtn.addEventListener('click', () => launch3D(false));

dismiss3dBtn.addEventListener('click', () => {
  promptCard.hidden = true;
  reopen3dBtn.hidden = false;
  reopen3dBtn.focus();
});

reopen3dBtn.addEventListener('click', () => {
  promptCard.hidden = false;
  reopen3dBtn.hidden = true;
  enterHeadBtn.focus();
});

exit3dBtn.addEventListener('click', () => {
  if (spatialController) spatialController.stop();
  controlsCard.hidden = true;
  reopen3dBtn.hidden = false;
  reopen3dBtn.focus();
});

// ---------- Live Open / Closed Status (America/New_York) ----------
function openState() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' }));
  const day = now.getDay();
  const mins = now.getHours() * 60 + now.getMinutes();
  const hours = {
    1: [600, 1140],
    2: [600, 1140],
    3: [600, 1140],
    4: [600, 1080],
    5: [600, 1140],
    6: [540, 900]
  };
  const badge = document.getElementById('open-badge');
  const h = hours[day];
  if (h && mins >= h[0] && mins < h[1]) {
    badge.classList.add('is-open');
    badge.textContent = 'Open now';
  } else {
    badge.textContent = 'Closed now';
  }
  const row = document.querySelector(`.hours tr[data-day="${day}"]`);
  if (row) row.classList.add('is-today');
}
openState();

// ---------- Init ----------
async function start() {
  await document.fonts.ready;
  if (!photo.complete) await new Promise((r) => photo.addEventListener('load', r, { once: true }));
  if (still) {
    section.classList.add('is-clear');
    hint.textContent = 'Reduced motion active — mirror starts clear.';
    clearBtn.hidden = true;
    return;
  }
  buildFog();
  requestAnimationFrame(frame);
  setTimeout(demoWipe, 850);
}

function demoWipe() {
  if (cleared) return;
  const line = section.querySelector('h1 .line');
  if (!line) return;
  const h1 = line.getBoundingClientRect();
  const r = section.getBoundingClientRect();
  const y0 = h1.top - r.top + h1.height * 0.55;
  const x0 = h1.left - r.left - 18;
  const x1 = x0 + h1.width * 0.92;
  let t = 0;
  last = null;
  const step = () => {
    if (cleared) return;
    t += 0.06;
    wipe(x0 + (x1 - x0) * t, y0 + Math.sin(t * Math.PI) * -16, 0.9);
    if (t < 1) requestAnimationFrame(step);
    else last = null;
  };
  step();
}

start();

let resizeTimer;
addEventListener('resize', () => {
  if (section.getBoundingClientRect().width === W) return;
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(buildFog, 200);
});
