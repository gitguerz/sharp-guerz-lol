// Lookin' Sharp Men's Haircut Lounge — Steamed Mirror, Hand-Wipe Camera & Accessible Mobile Nav
// Accessibility first: honors prefers-reduced-motion, keyboard controls, live status announcements,
// and guarantees instant, reliable camera shutdown with zero data collection.

const section = document.querySelector('.mirror');
const canvas = document.getElementById('fog');
const ctx = canvas.getContext('2d');
const photo = document.querySelector('.mirror-clear > img');
const hint = document.getElementById('wipe-hint');
const clearBtn = document.getElementById('clear-all');
const refogBtn = document.getElementById('refog-mirror');
const handBtn = document.getElementById('hand-on');
const video = document.getElementById('cam');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------- Mobile Navigation (WCAG keyboard + Escape support) ----------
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
let fogRafId = 0;
const drips = [];

function buildFog() {
  const r = section.getBoundingClientRect();
  W = r.width;
  H = r.height;
  dpr = Math.min(devicePixelRatio || 1, 2);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const s = 1 / 14;
  const small = document.createElement('canvas');
  small.width = Math.max(2, Math.round(W * s));
  small.height = Math.max(2, Math.round(H * s));
  const sc = small.getContext('2d');
  sc.scale(small.width / W, small.height / H);

  if (photo.complete && photo.naturalWidth) {
    const ir = photo.naturalWidth / photo.naturalHeight;
    const fr = W / H;
    let dw = W, dh = H, dx = 0, dy = 0;
    if (ir > fr) { dw = H * ir; dx = (W - dw) / 2; }
    else { dh = W / ir; dy = (H - dh) / 2; }
    sc.drawImage(photo, dx, dy, dw, dh);
  }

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

  if (cleared) {
    ctx.clearRect(0, 0, W, H);
    return;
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
  if (cleared || e.target.closest('button, a, .mirror-ui')) {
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
  if (!cleared) fogRafId = requestAnimationFrame(frame);
}

const probe = document.createElement('canvas');
probe.width = 64; probe.height = 36;
const pc = probe.getContext('2d', { willReadFrequently: true });
setInterval(() => {
  if (cleared || !W) return;
  pc.clearRect(0, 0, 64, 36);
  pc.drawImage(canvas, 0, 0, 64, 36);
  const a = pc.getImageData(0, 0, 64, 36).data;
  let clearCount = 0;
  for (let i = 3; i < a.length; i += 4) if (a[i] < 90) clearCount++;
  if (clearCount / (64 * 36) > 0.52) finishSteam();
}, 450);

function finishSteam() {
  if (cleared) return;
  cleared = true;
  cancelAnimationFrame(fogRafId);
  section.classList.add('is-clear');
  fadeSteam(1);
  hint.textContent = "Mirror cleared. Lookin' sharp.";
  clearBtn.hidden = true;
  if (refogBtn) refogBtn.hidden = false;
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

function refogMirror() {
  cleared = false;
  last = null;
  drips.length = 0;
  section.classList.remove('is-clear');
  clearBtn.hidden = false;
  if (refogBtn) refogBtn.hidden = true;
  hint.textContent = camState === 'on'
    ? 'Wave your hand across the mirror to wipe the steam.'
    : 'Fresh off the hot towel. Wipe the mirror.';
  buildFog();
  cancelAnimationFrame(fogRafId);
  fogRafId = requestAnimationFrame(frame);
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

if (refogBtn) {
  refogBtn.addEventListener('click', refogMirror);
}

// ---------- Hand-Wipe Camera (Guaranteed Instant Shutdown) ----------
let handLandmarker = null;
let activeStream = null;
let camState = 'off'; // 'off' | 'starting' | 'on'
let camSession = 0;
let camRafId = 0;
let dot = null;

function stopCam() {
  camSession++; // invalidates any in-flight getUserMedia or MediaPipe load
  camState = 'off';
  cancelAnimationFrame(camRafId);
  camRafId = 0;

  if (activeStream) {
    activeStream.getTracks().forEach((track) => {
      track.enabled = false;
      track.stop();
    });
    activeStream = null;
  }
  if (video.srcObject) {
    video.srcObject.getTracks().forEach((track) => {
      track.enabled = false;
      track.stop();
    });
  }
  video.pause();
  video.srcObject = null;
  video.removeAttribute('src');

  if (dot) {
    dot.remove();
    dot = null;
  }
  last = null;

  handBtn.setAttribute('aria-pressed', 'false');
  handBtn.textContent = 'Wipe with my hand';
  hint.textContent = cleared
    ? "Camera off. Mirror cleared—lookin' sharp."
    : 'Camera off. Drag a finger or mouse to wipe, or click Clear steam.';
}

async function startCam() {
  const session = ++camSession;
  camState = 'starting';
  handBtn.setAttribute('aria-pressed', 'true');
  handBtn.textContent = 'Cancel camera…';
  hint.textContent = 'Requesting local camera access…';

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: 'user', width: 640, height: 480 },
      audio: false
    });

    // If user clicked off while permission prompt was open, shut down immediately
    if (session !== camSession) {
      stream.getTracks().forEach((t) => t.stop());
      return;
    }

    activeStream = stream;
    video.srcObject = stream;
    await video.play();

    if (!handLandmarker) {
      const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
      const files = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
      const model = await vision.HandLandmarker.createFromOptions(files, {
        baseOptions: {
          modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 1
      });
      if (session !== camSession) {
        model.close?.();
        return;
      }
      handLandmarker = model;
    }

    if (session !== camSession) return;

    camState = 'on';
    handBtn.setAttribute('aria-pressed', 'true');
    handBtn.textContent = 'Turn camera off';
    hint.textContent = cleared
      ? 'Camera active locally. Click Re-fog mirror to wipe again.'
      : 'Hold up your hand and wave across the glass.';

    dot = document.createElement('span');
    dot.className = 'hand-dot';
    dot.setAttribute('aria-hidden', 'true');
    dot.hidden = true;
    section.appendChild(dot);

    trackHand(session);
  } catch {
    if (session !== camSession) return;
    stopCam();
    hint.textContent = 'Camera unavailable or declined. Drag a finger or mouse, or click Clear steam.';
  }
}

function trackHand(session) {
  if (camState !== 'on' || session !== camSession) return;
  if (video.readyState >= 2 && handLandmarker) {
    const res = handLandmarker.detectForVideo(video, performance.now());
    const hand = res.landmarks && res.landmarks[0];
    if (hand && hand[9]) {
      const palm = hand[9];
      const x = (1 - palm.x) * W;
      const y = palm.y * H;
      if (!cleared) wipe(x, y, 1.5);
      if (dot) {
        dot.style.transform = `translate(${x}px, ${y}px)`;
        dot.hidden = false;
      }
    } else {
      last = null;
      if (dot) dot.hidden = true;
    }
  }
  camRafId = requestAnimationFrame(() => trackHand(session));
}

handBtn.addEventListener('click', () => {
  if (camState === 'off') startCam();
  else stopCam();
});

// Always release camera if user switches tabs or leaves the page
window.addEventListener('pagehide', () => { if (camState !== 'off') stopCam(); });
document.addEventListener('visibilitychange', () => {
  if (document.hidden && camState !== 'off') stopCam();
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
    if (refogBtn) refogBtn.hidden = false;
    return;
  }
  buildFog();
  fogRafId = requestAnimationFrame(frame);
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
