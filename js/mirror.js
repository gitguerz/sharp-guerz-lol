// Lookin' Sharp: the hero is a mirror fogged by the hot towel. Wipe it (finger, mouse or a wave of your hand) to see it sharp.
// How it works: a canvas on top holds a blurry, steamed copy of the hero. Wiping erases that canvas, so the sharp page shows through.

const section = document.querySelector('.mirror');                   // the hero, which also listens for the wipe
const canvas = document.getElementById('fog');                       // the steam layer
const ctx = canvas.getContext('2d');                                 // where we draw and erase steam
const photo = document.querySelector('.mirror-clear img');           // the mirror-wall photo under the steam
const hint = document.getElementById('wipe-hint');                   // the line that says what to do
const clearBtn = document.getElementById('clear-all');               // "Clear it for me"
const handBtn = document.getElementById('hand-on');                  // "Wipe with my hand"
const still = matchMedia('(prefers-reduced-motion: reduce)').matches; // people who asked for less motion

let W = 0, H = 0, dpr = 1;                                           // canvas size in CSS pixels, and pixel density
let fogTex = null;                                                   // the full steam picture, kept to redraw and re-fog from
let cleared = false;                                                 // true once most of the mirror is wiped
let last = null;                                                     // the previous wipe point, so strokes join up
const drips = [];                                                    // water drops running down the glass

// ---------- build the steam picture ----------
function buildFog() {                                                // make the blurry, steamed copy of the hero
  const r = section.getBoundingClientRect();                         // the hero's size on screen
  W = r.width; H = r.height; dpr = Math.min(devicePixelRatio || 1, 2); // size, with sharpness capped at 2x
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); // the canvas matches the hero
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);                            // draw in CSS pixels

  const s = 1 / 14;                                                  // draw tiny, then stretch up: a cheap blur that works in every browser
  const small = document.createElement('canvas');                    // the tiny drawing
  small.width = Math.max(2, Math.round(W * s)); small.height = Math.max(2, Math.round(H * s)); // its size
  const sc = small.getContext('2d');                                 // its pen
  sc.scale(small.width / W, small.height / H);                       // so we can keep using full-size coordinates

  const ir = photo.naturalWidth / photo.naturalHeight, fr = W / H;   // photo shape vs. frame shape
  let dw = W, dh = H, dx = 0, dy = 0;                                // where the photo lands ("cover", like the CSS)
  if (ir > fr) { dw = H * ir; dx = (W - dw) / 2; } else { dh = W / ir; dy = (H - dh) / 2; } // crop the long side
  if (photo.complete && photo.naturalWidth) sc.drawImage(photo, dx, dy, dw, dh); // the mirror wall
  const wash = sc.createLinearGradient(0, 0, W, 0);                  // the same light wash the CSS puts over the photo
  wash.addColorStop(0, 'rgba(238,243,241,.92)'); wash.addColorStop(.42, 'rgba(238,243,241,.7)'); wash.addColorStop(.7, 'rgba(238,243,241,0)'); // its stops
  sc.fillStyle = wash; sc.fillRect(0, 0, W, H);                      // lay it on

  document.querySelectorAll('[data-fog]').forEach(el => {            // each headline word, redrawn where it sits
    const b = el.getBoundingClientRect(), cs = getComputedStyle(el); // its box and its font
    sc.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;    // same font
    sc.fillStyle = cs.color; sc.textBaseline = 'top';                // same color, measured from the top
    sc.fillText(el.textContent, b.left - r.left, b.top - r.top + parseFloat(cs.fontSize) * .08); // same place
  });
  [['.lede', 'rgba(20,32,28,.28)'], ['.hero-actions .btn-ink', '#14201c'], ['.kicker', 'rgba(184,115,74,.6)']].forEach(([sel, col]) => { // smaller things become soft blobs
    const el = section.querySelector(sel); if (!el) return;          // skip anything missing
    const b = el.getBoundingClientRect(); sc.fillStyle = col;        // its box and a stand-in color
    sc.fillRect(b.left - r.left, b.top - r.top, b.width, b.height);  // a blob where it sits
  });

  fogTex = document.createElement('canvas');                         // the finished steam picture
  fogTex.width = canvas.width; fogTex.height = canvas.height;        // full size
  const ft = fogTex.getContext('2d');                                // its pen
  ft.imageSmoothingEnabled = true; ft.imageSmoothingQuality = 'high'; // smooth stretching = the blur
  ft.drawImage(small, 0, 0, fogTex.width, fogTex.height);            // stretch the tiny drawing up
  ft.setTransform(dpr, 0, 0, dpr, 0, 0);                             // back to CSS pixels
  ft.fillStyle = 'rgba(240,245,243,.58)'; ft.fillRect(0, 0, W, H);   // the white of steam

  const mid = document.createElement('canvas');                      // a quarter-size copy of just the headline: soft but readable
  mid.width = Math.max(2, Math.round(W / 4)); mid.height = Math.max(2, Math.round(H / 4)); // its size
  const mc = mid.getContext('2d'); mc.scale(mid.width / W, mid.height / H); // full-size coordinates again
  document.querySelectorAll('[data-fog]').forEach(el => {            // each headline word
    const b = el.getBoundingClientRect(), cs = getComputedStyle(el); // its box and font
    mc.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;    // same font
    mc.fillStyle = cs.color; mc.textBaseline = 'top';                // same color
    mc.fillText(el.textContent, b.left - r.left, b.top - r.top + parseFloat(cs.fontSize) * .08); // same place
  });
  ft.save(); ft.setTransform(1, 0, 0, 1, 0, 0); ft.globalAlpha = .55; // half-strength, like words seen through glass
  ft.drawImage(mid, 0, 0, fogTex.width, fogTex.height); ft.restore(); // stretch up: a light blur, so the words stand out

  let seed = 7;                                                      // fixed seed: the beads look the same every load
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // tiny repeatable random numbers
  const beads = Math.round(W * H / 900);                             // more glass, more beads
  for (let i = 0; i < beads; i++) {                                  // condensation beads
    const x = rnd() * W, y = rnd() * H, rad = .6 + rnd() * rnd() * 3.2; // where, and how big (mostly tiny)
    ft.fillStyle = 'rgba(255,255,255,.55)'; ft.beginPath(); ft.arc(x, y, rad, 0, 7); ft.fill(); // the bead
    ft.fillStyle = 'rgba(20,32,28,.08)'; ft.beginPath(); ft.arc(x + rad * .35, y + rad * .45, rad * .7, 0, 7); ft.fill(); // its shadow side
  }

  if (cleared) { ctx.clearRect(0, 0, W, H); return; }                // already wiped: stay clear after a resize
  ctx.globalCompositeOperation = 'source-over';                      // normal drawing
  ctx.drawImage(fogTex, 0, 0, W, H);                                 // fog the mirror
}

// ---------- wiping ----------
function wipe(x, y, size = 1) {                                      // erase steam along a stroke ending at x, y
  const w = Math.max(56, Math.min(W, H) * .11) * size;               // stroke width, scaled to the screen
  const from = last || { x, y };                                     // where the stroke starts
  ctx.save();                                                        // keep settings tidy
  ctx.globalCompositeOperation = 'destination-out';                  // drawing now erases
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';                     // soft ends, like a palm
  ctx.strokeStyle = 'rgba(0,0,0,.28)'; ctx.lineWidth = w * 1.5;      // faint outer pass: a feathered edge
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x, y); ctx.stroke(); // draw it
  ctx.strokeStyle = 'rgba(0,0,0,.92)'; ctx.lineWidth = w;            // strong inner pass: the clear streak
  ctx.beginPath(); ctx.moveTo(from.x, from.y); ctx.lineTo(x, y); ctx.stroke(); // draw it
  ctx.restore();                                                     // back to normal drawing
  if (!still && Math.random() < .12 && drips.length < 40) {          // now and then, water gathers and runs
    drips.push({ x: x + (Math.random() - .5) * w, y: y + w * .45, v: .6 + Math.random() * 1.4, life: 60 + Math.random() * 120 }); // a new drip below the stroke
  }
  last = { x, y };                                                   // remember this point
}

function local(e) {                                                  // pointer position inside the hero
  const r = section.getBoundingClientRect();                         // where the hero is
  return { x: e.clientX - r.left, y: e.clientY - r.top };            // relative to it
}

section.addEventListener('pointermove', e => {                       // the mouse or finger moving over the hero
  if (e.target.closest('button, a')) { last = null; return; }        // don't wipe while pointing at a button
  if (e.pointerType === 'mouse' && e.buttons === 0 && !cleared) {    // mouse with no button held: wipe gently anyway, so it's discoverable
    const p = local(e); wipe(p.x, p.y, .7); return;                  // a smaller hover wipe
  }
  if (e.buttons || e.pointerType !== 'mouse') { const p = local(e); wipe(p.x, p.y); } // dragging, or a finger on the glass
});
section.addEventListener('pointerleave', () => { last = null; });    // lifting off breaks the stroke
section.addEventListener('pointerup', () => { last = null; });       // so does letting go
section.addEventListener('pointercancel', () => { last = null; });   // and when the page scrolls instead

// ---------- the loop: drips, steam creeping back, checking progress ----------
function frame() {                                                   // runs every frame
  if (!cleared && fogTex && !still) {                                // until it's clear, the steam slowly comes back
    ctx.globalAlpha = .0032; ctx.drawImage(fogTex, 0, 0, W, H); ctx.globalAlpha = 1; // a whisper of fog each frame
  }
  ctx.save(); ctx.globalCompositeOperation = 'destination-out';      // drips erase as they run
  for (let i = drips.length - 1; i >= 0; i--) {                      // each drip
    const d = drips[i];                                              // this one
    ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.beginPath(); ctx.ellipse(d.x, d.y, 2.2, 3.4, 0, 0, 7); ctx.fill(); // its clear trail
    d.y += d.v; d.x += (Math.random() - .5) * .6; d.life--;          // slide down, wobble a little, age
    if (d.life <= 0 || d.y > H) drips.splice(i, 1);                  // gone at the bottom or when it dries
  }
  ctx.restore();                                                     // normal drawing again
  requestAnimationFrame(frame);                                      // next frame
}

const probe = document.createElement('canvas'); probe.width = 64; probe.height = 36; // a tiny copy for measuring
const pc = probe.getContext('2d', { willReadFrequently: true });     // read it often, cheaply
function measure() {                                                 // how much of the mirror is clear?
  if (cleared || !W) return;                                         // nothing to measure
  pc.clearRect(0, 0, 64, 36); pc.drawImage(canvas, 0, 0, 64, 36);    // shrink the steam layer
  const a = pc.getImageData(0, 0, 64, 36).data;                      // its pixels
  let clear = 0; for (let i = 3; i < a.length; i += 4) if (a[i] < 90) clear++; // count the see-through ones
  if (clear / (64 * 36) > .55) finish();                             // more than half: done
}
setInterval(measure, 400);                                           // check a couple of times a second

function finish() {                                                  // the mirror is clear
  cleared = true; section.classList.add('is-clear');                 // remember it, and let the CSS know
  fade(1);                                                           // fade out what's left of the steam
  hint.textContent = "There it is. Lookin' sharp.";                  // the payoff line
  clearBtn.hidden = true;                                            // nothing left to clear
}
function fade(t) {                                                   // erase the last of the steam over about half a second
  ctx.save(); ctx.globalCompositeOperation = 'destination-out';      // erase mode
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(0, 0, W, H);       // a little each frame
  ctx.restore();                                                     // normal mode
  if (t < 30 && !still) requestAnimationFrame(() => fade(t + 1)); else ctx.clearRect(0, 0, W, H); // keep going, then make sure it's gone
}

clearBtn.addEventListener('click', () => {                           // "Clear it for me": one squeegee pass, top to bottom
  if (still) { finish(); return; }                                   // reduced motion: just clear it
  let row = 0; const rows = 7;                                       // seven sweeps
  const sweep = () => {                                              // one sweep
    const y = (row + .5) * H / rows; last = { x: -40, y };           // start off the left edge
    for (let x = 0; x <= W + 40; x += 40) wipe(x, y + Math.sin(x / 90) * 10, 1.6); // across, with a slight wave
    last = null; row++;                                              // next row
    if (row < rows) setTimeout(sweep, 70); else finish();            // keep going, then done
  };
  sweep();                                                           // start
});

// ---------- hand tracking: wave your hand at the camera to wipe ----------
let landmarker = null, camOn = false, dot = null;                    // the hand model, camera state, and the on-screen finger marker
handBtn.addEventListener('click', async () => {                      // "Wipe with my hand"
  if (camOn) { stopCam(); return; }                                  // pressing again turns it off
  handBtn.textContent = 'Starting camera…';                          // tell them it's working
  try {
    const video = document.getElementById('cam');                    // the hidden video element
    video.srcObject = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 640, height: 480 } }); // ask for the front camera
    await video.play();                                              // start the feed
    if (!landmarker) {                                               // load the hand model once
      const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs'); // MediaPipe, from a CDN
      const files = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'); // its engine
      landmarker = await vision.HandLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task', delegate: 'GPU' }, runningMode: 'VIDEO', numHands: 1 }); // one hand, video mode
    }
    camOn = true; handBtn.setAttribute('aria-pressed', 'true'); handBtn.textContent = 'Camera off'; // it's on
    hint.textContent = 'Hold up your hand and wave it across the glass.'; // new instruction
    dot = document.createElement('span'); dot.className = 'hand-dot'; section.appendChild(dot); // a ring that follows your fingertip
    track(video);                                                    // start watching the hand
  } catch (err) {                                                    // no camera, or permission denied
    handBtn.textContent = 'Camera unavailable';                      // say so
    hint.textContent = 'No camera? Drag a finger or the mouse across the glass instead.'; // the fallback
  }
});
function track(video) {                                              // read the hand every frame
  if (!camOn) return;                                                // stopped
  const res = landmarker.detectForVideo(video, performance.now());   // find the hand
  const hand = res.landmarks && res.landmarks[0];                    // the first hand, if any
  if (hand) {                                                        // a hand is in view
    const tip = hand[9];                                             // middle of the palm (knuckle of the middle finger): steadier than a fingertip
    const x = (1 - tip.x) * W, y = tip.y * H;                        // flip it, since the camera is a mirror
    if (!cleared) wipe(x, y, 1.5);                                   // a palm wipes wide
    dot.style.transform = `translate(${x}px, ${y}px)`; dot.hidden = false; // move the ring
  } else { last = null; if (dot) dot.hidden = true; }                // no hand: break the stroke, hide the ring
  requestAnimationFrame(() => track(video));                         // next frame
}
function stopCam() {                                                 // turn the camera off
  camOn = false; const v = document.getElementById('cam');           // stop tracking
  if (v.srcObject) v.srcObject.getTracks().forEach(t => t.stop());   // release the camera
  v.srcObject = null; if (dot) { dot.remove(); dot = null; }         // clean up
  handBtn.setAttribute('aria-pressed', 'false'); handBtn.textContent = 'Wipe with my hand'; // back to the start
}

// ---------- open now, and today's row in the hours ----------
function openState() {                                               // is the shop open right now, in New York time?
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/New_York' })); // clock in the shop's time zone
  const day = now.getDay(), mins = now.getHours() * 60 + now.getMinutes(); // weekday and minutes since midnight
  const hours = { 1: [600, 1140], 2: [600, 1140], 3: [600, 1140], 4: [600, 1080], 5: [600, 1140], 6: [540, 900] }; // open and close, in minutes; Sunday closed
  const badge = document.getElementById('open-badge');               // the header badge
  const h = hours[day];                                              // today's hours
  if (h && mins >= h[0] && mins < h[1]) { badge.classList.add('is-open'); badge.textContent = 'Open now'; } // open
  else badge.textContent = 'Closed now';                             // closed
  const row = document.querySelector(`.hours tr[data-day="${day}"]`); // today's row in the table
  if (row) row.classList.add('is-today');                            // pick it out
}
openState();                                                         // run once on load

// ---------- start ----------
async function start() {                                             // wait for fonts and the photo, then fog the mirror
  await document.fonts.ready;                                        // so the blurred words use the real font
  if (!photo.complete) await new Promise(r => photo.addEventListener('load', r, { once: true })); // and the photo is loaded
  buildFog();                                                        // fog it
  requestAnimationFrame(frame);                                      // start the loop
  if (!still) setTimeout(demo, 900);                                 // then show how it's done
}
function demo() {                                                    // one wipe on its own, across the headline, to teach the move
  const h1 = section.querySelector('h1 .line').getBoundingClientRect(), r = section.getBoundingClientRect(); // where "Lookin'" sits
  const y0 = h1.top - r.top + h1.height * .55, x0 = h1.left - r.left - 20, x1 = x0 + h1.width * .9; // a streak through the word
  let t = 0; last = null;                                            // start a fresh stroke
  const step = () => {                                               // one frame of the demo
    if (cleared) return;                                             // they already cleared it
    t += .06; const x = x0 + (x1 - x0) * t, y = y0 + Math.sin(t * Math.PI) * -18; // move right with a slight arc, like a hand
    wipe(x, y, .9);                                                  // wipe there
    if (t < 1) requestAnimationFrame(step); else last = null;        // keep going, then lift off
  };
  step();                                                            // begin the demo stroke
}
start();                                                             // go
let resizeTimer;                                                     // wait until resizing stops
addEventListener('resize', () => { if (section.getBoundingClientRect().width === W) return; clearTimeout(resizeTimer); resizeTimer = setTimeout(buildFog, 200); }); // rebuild only when the width changes (phones resize the height while scrolling)
