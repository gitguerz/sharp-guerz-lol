// Lookin' Sharp — Lazy-Loaded 3D Gaussian Splat Lounge + Local Head-Tracking Module
// Renders a custom depth-sorted 3D Gaussian Splatting scene in Three.js (WebGL)
// with optional on-device MediaPipe FaceLandmarker off-axis head parallax.
// Privacy: Video frames never leave the browser; camera tracks are stopped immediately on exit.
// Accessibility: Full keyboard/button camera controls (WCAG 2.2 SC 2.5.4 Motion Actuation).

export async function createSpatialLounge({ hero, stage, canvas, video, modeLabel, toggleCamBtn, statusEl }) {
  const THREE = await import('https://esm.sh/three@0.170.0');

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#13221d');
  scene.fog = new THREE.FogExp2('#13221d', 0.055);

  const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 60);
  camera.position.set(0, 0.25, 6.2);

  // ---------- Build Procedural 3D Gaussian Splatting Cloud (Sunlit Eucalyptus & Copper Lounge) ----------
  // Each splat has position, scale, RGB color, and opacity — rendered with true Gaussian falloff exp(-4.5 * r^2)
  const splats = [];
  let seed = 414576;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const pushSplat = (x, y, z, r, g, b, size, alpha) => {
    splats.push({ x, y, z, r, g, b, size, alpha });
  };

  // 1. Eucalyptus plaster lounge back wall (soft atmospheric splats)
  for (let i = 0; i < 1400; i++) {
    const x = (rnd() - 0.5) * 14;
    const y = (rnd() - 0.5) * 8;
    const z = -2.6 + (rnd() - 0.5) * 0.5;
    const glow = Math.max(0, 1 - Math.hypot(x - 1.4, y - 0.4) / 5.2);
    pushSplat(
      x, y, z,
      0.13 + glow * 0.14 + rnd() * 0.03,
      0.28 + glow * 0.18 + rnd() * 0.04,
      0.24 + glow * 0.14 + rnd() * 0.03,
      0.65 + rnd() * 0.9,
      0.24 + rnd() * 0.2
    );
  }

  // 2. Arched backlit copper barbershop mirror (hero focal point on right side of composition)
  const archX = 1.55;
  const archY = 0.25;
  const archW = 1.55;
  const archH = 2.25;
  // Mirror glass splats (luminous steam-lit reflection)
  for (let i = 0; i < 1100; i++) {
    const u = (rnd() - 0.5) * 2;
    const v = rnd();
    const x = archX + u * archW * 0.94;
    const y = archY - archH * 0.5 + v * archH;
    // Clip top into semicircular arch
    if (y > archY + 0.2 && Math.hypot((x - archX) / archW, (y - (archY + 0.2)) / (archW * 0.85)) > 0.96) continue;
    const sheen = Math.max(0, 1 - Math.hypot(x - (archX - 0.35), y - (archY + 0.55)) / 2.2);
    pushSplat(
      x, y, -1.6 + (rnd() - 0.5) * 0.12,
      0.68 + sheen * 0.28,
      0.77 + sheen * 0.20,
      0.74 + sheen * 0.20,
      0.34 + rnd() * 0.42,
      0.26 + sheen * 0.22
    );
  }
  // Burnished copper arch frame & warm rim light
  for (let i = 0; i < 420; i++) {
    const t = i / 420;
    let x, y;
    if (t < 0.5) {
      const ang = t * 2 * Math.PI;
      x = archX + Math.cos(ang) * archW;
      y = archY + 0.2 + Math.sin(ang) * (archW * 0.85);
      if (y < archY + 0.2) continue;
    } else if (t < 0.75) {
      const side = i % 2 === 0 ? -1 : 1;
      x = archX + side * archW;
      y = archY - archH * 0.5 + rnd() * (archH * 0.62);
    } else {
      x = archX + (rnd() - 0.5) * archW * 2;
      y = archY - archH * 0.5;
    }
    pushSplat(
      x + (rnd() - 0.5) * 0.06,
      y + (rnd() - 0.5) * 0.06,
      -1.45 + (rnd() - 0.5) * 0.14,
      0.82 + rnd() * 0.16,
      0.51 + rnd() * 0.12,
      0.30 + rnd() * 0.08,
      0.22 + rnd() * 0.22,
      0.55 + rnd() * 0.25
    );
  }

  // 3. Sculptural barber chair silhouette & copper armrests in mid-ground
  for (let i = 0; i < 650; i++) {
    const part = rnd();
    let x, y, z, r = 0.12, g = 0.15, b = 0.14, sz = 0.34;
    if (part < 0.55) {
      // Backrest & headrest
      x = archX + 0.15 + (rnd() - 0.5) * 1.15;
      y = -0.85 + (rnd() - 0.5) * 1.35;
      z = 0.25 + (rnd() - 0.5) * 0.35;
    } else if (part < 0.85) {
      // Seat cushion
      x = archX + 0.15 + (rnd() - 0.5) * 1.35;
      y = -1.55 + (rnd() - 0.5) * 0.36;
      z = 0.65 + (rnd() - 0.5) * 0.7;
    } else {
      // Copper trim & chrome pedestal
      x = archX + 0.15 + (rnd() < 0.5 ? -0.68 : 0.68);
      y = -1.25 + (rnd() - 0.5) * 0.35;
      z = 0.6 + (rnd() - 0.5) * 0.55;
      r = 0.78; g = 0.49; b = 0.29; sz = 0.2;
    }
    pushSplat(x, y, z, r + rnd() * 0.05, g + rnd() * 0.05, b + rnd() * 0.05, sz + rnd() * 0.2, 0.48);
  }

  // 4. Apothecary grooming shelf (California Born amber bottles & hot towel warmer glow)
  for (let i = 0; i < 360; i++) {
    const x = archX - 2.35 + (rnd() - 0.5) * 1.5;
    const y = -0.35 + (rnd() < 0.65 ? (rnd() - 0.5) * 0.14 : rnd() * 0.55);
    const z = -0.85 + (rnd() - 0.5) * 0.28;
    const isAmber = y > -0.25;
    pushSplat(
      x, y, z,
      isAmber ? 0.78 + rnd() * 0.15 : 0.42,
      isAmber ? 0.44 + rnd() * 0.12 : 0.32,
      isAmber ? 0.18 + rnd() * 0.08 : 0.24,
      isAmber ? 0.18 + rnd() * 0.14 : 0.24,
      isAmber ? 0.58 : 0.45
    );
  }

  // 5. Floating hot-towel steam motes in foreground depth plane (strong 3D parallax cue)
  for (let i = 0; i < 280; i++) {
    pushSplat(
      (rnd() - 0.5) * 10,
      (rnd() - 0.5) * 5.2,
      0.8 + rnd() * 2.8,
      0.92, 0.96, 0.94,
      0.16 + rnd() * 0.55,
      0.08 + rnd() * 0.12
    );
  }

  // Sort splats back-to-front by Z for clean alpha blending
  splats.sort((a, b) => a.z - b.z);

  const count = splats.length;
  const positions = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const alphas = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const s = splats[i];
    positions[i * 3] = s.x;
    positions[i * 3 + 1] = s.y;
    positions[i * 3 + 2] = s.z;
    colors[i * 3] = s.r;
    colors[i * 3 + 1] = s.g;
    colors[i * 3 + 2] = s.b;
    sizes[i] = s.size;
    alphas[i] = s.alpha;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uPixelRatio: { value: renderer.getPixelRatio() },
      uTime: { value: 0 }
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      uniform float uPixelRatio;
      uniform float uTime;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vec3 pos = position;
        if (pos.z > 0.7) {
          pos.y += sin(uTime * 0.6 + pos.x * 1.3) * 0.08;
        }
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_PointSize = clamp((aSize * 340.0 * uPixelRatio) / max(-mvPosition.z, 0.5), 2.0, 220.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float r2 = dot(p, p);
        if (r2 > 0.25) discard;
        // True 2D Gaussian splat kernel falloff
        float gauss = exp(-r2 * 18.0);
        gl_FragColor = vec4(vColor, gauss * vAlpha);
      }
    `
  });

  const splatCloud = new THREE.Points(geometry, material);
  scene.add(splatCloud);

  // ---------- Parallax & Head-Tracking State ----------
  let active = false;
  let rafId = 0;
  let faceLandmarker = null;
  let headCamOn = false;
  let targetX = 0, targetY = 0;
  let curX = 0, curY = 0;
  const clock = new THREE.Clock();

  function resize() {
    const r = hero.getBoundingClientRect();
    const w = Math.max(1, Math.round(r.width));
    const h = Math.max(1, Math.round(r.height));
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    material.uniforms.uPixelRatio.value = renderer.getPixelRatio();
  }

  // Pointer fallback inside 3D mode
  function onPointerMove(e) {
    if (!active || headCamOn) return;
    const r = hero.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const ny = ((e.clientY - r.top) / r.height) * 2 - 1;
    targetX = Math.max(-1, Math.min(1, nx));
    targetY = Math.max(-1, Math.min(1, -ny));
  }
  hero.addEventListener('pointermove', onPointerMove);

  // WCAG 2.2 SC 2.5.4 Keyboard & Button Tilt Controls
  function nudge(dx, dy) {
    targetX = Math.max(-1.2, Math.min(1.2, targetX + dx));
    targetY = Math.max(-0.9, Math.min(0.9, targetY + dy));
  }

  document.querySelectorAll('[data-tilt]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const dir = btn.getAttribute('data-tilt');
      if (dir === 'left') nudge(-0.35, 0);
      if (dir === 'right') nudge(0.35, 0);
      if (dir === 'up') nudge(0, 0.3);
      if (dir === 'down') nudge(0, -0.3);
      if (dir === 'reset') { targetX = 0; targetY = 0; }
    });
  });

  document.addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.key === 'ArrowLeft') { e.preventDefault(); nudge(-0.25, 0); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); nudge(0.25, 0); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); nudge(0, 0.22); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); nudge(0, -0.22); }
    else if (e.key === 'r' || e.key === 'R') { targetX = 0; targetY = 0; }
  });

  // On-device MediaPipe FaceLandmarker head tracking
  async function startHeadCamera() {
    if (headCamOn) return;
    toggleCamBtn.textContent = 'Starting camera…';
    try {
      video.srcObject = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: 640, height: 480 }
      });
      await video.play();
      if (!faceLandmarker) {
        const vision = await import('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs');
        const files = await vision.FilesetResolver.forVisionTasks('https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm');
        faceLandmarker = await vision.FaceLandmarker.createFromOptions(files, {
          baseOptions: {
            modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU'
          },
          runningMode: 'VIDEO',
          numFaces: 1
        });
      }
      headCamOn = true;
      toggleCamBtn.setAttribute('aria-pressed', 'true');
      toggleCamBtn.textContent = 'Turn camera off';
      modeLabel.textContent = '3D Splat · Head Tracking Live';
      statusEl.textContent = 'Head tracking active locally. Move gently to look around the lounge.';
    } catch {
      headCamOn = false;
      toggleCamBtn.setAttribute('aria-pressed', 'false');
      toggleCamBtn.textContent = 'Camera unavailable';
      modeLabel.textContent = '3D Splat · Pointer & Keyboard Mode';
      statusEl.textContent = 'Camera declined or unavailable. Use pointer or arrow buttons to pan the 3D view.';
    }
  }

  function stopHeadCamera() {
    headCamOn = false;
    if (video.srcObject) {
      video.srcObject.getTracks().forEach((t) => t.stop());
      video.srcObject = null;
    }
    toggleCamBtn.setAttribute('aria-pressed', 'false');
    toggleCamBtn.textContent = 'Turn camera on';
    if (active) modeLabel.textContent = '3D Splat · Pointer & Keyboard Mode';
  }

  toggleCamBtn.addEventListener('click', () => {
    if (headCamOn) stopHeadCamera();
    else startHeadCamera();
  });

  function renderLoop() {
    if (!active) return;

    if (headCamOn && faceLandmarker && video.readyState >= 2) {
      const res = faceLandmarker.detectForVideo(video, performance.now());
      const face = res.faceLandmarks && res.faceLandmarks[0];
      if (face && face[1]) {
        // Landmark 1 = nose tip; mirror horizontally so moving head left peeks right
        const nx = (0.5 - face[1].x) * 2.6;
        const ny = (0.5 - face[1].y) * 2.0;
        targetX = Math.max(-1.2, Math.min(1.2, nx));
        targetY = Math.max(-0.9, Math.min(0.9, ny));
      }
    }

    // Smooth critically-damped lerp for vestibular comfort
    curX += (targetX - curX) * 0.085;
    curY += (targetY - curY) * 0.085;

    camera.position.x = curX * 1.35;
    camera.position.y = 0.25 + curY * 0.72;
    camera.lookAt(0.65, 0.05, -1.2);

    material.uniforms.uTime.value = clock.getElapsedTime();
    renderer.render(scene, camera);
    rafId = requestAnimationFrame(renderLoop);
  }

  window.addEventListener('resize', () => { if (active) resize(); });

  return {
    async start({ headTracking }) {
      active = true;
      hero.classList.add('is-3d');
      stage.hidden = false;
      resize();
      if (headTracking) await startHeadCamera();
      else {
        modeLabel.textContent = '3D Splat · Pointer & Keyboard Mode';
        statusEl.textContent = '3D lounge active. Move your pointer or use the arrow buttons to look around.';
      }
      renderLoop();
    },
    stop() {
      active = false;
      cancelAnimationFrame(rafId);
      stopHeadCamera();
      hero.classList.remove('is-3d');
      stage.hidden = true;
    }
  };
}
