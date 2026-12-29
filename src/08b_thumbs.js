
// ===================== 3D CRAFT THUMBNAILS (lazy, batched; no emojis) =====================
const THUMBS = [];
let thumbRR = null, thumbScene = null, thumbCam = null, thumbQueue = [], thumbTimer = 0;
function thumbInit() {
  if (thumbRR) return true;
  try {
    thumbRR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbRR.setSize(240, 156);
    thumbScene = new THREE.Scene();
    thumbScene.add(new THREE.HemisphereLight(0xffffff, 0x667788, 1.6));
    const dl = new THREE.DirectionalLight(0xffffff, 1.8); dl.position.set(5, 8, -6); thumbScene.add(dl);
    const fill = new THREE.DirectionalLight(0xdcecff, 0.9); fill.position.set(-6, 3, 5); thumbScene.add(fill);
    thumbCam = new THREE.PerspectiveCamera(35, 200 / 130, 0.1, 500);
    return true;
  } catch (e) { return false; }
}
function renderOneThumb(i) {
  if (THUMBS[i] || !thumbInit()) return;
  const m = buildCraft(i);
  thumbScene.add(m);
  const bb = new THREE.Box3().setFromObject(m); const sz = bb.getSize(new THREE.Vector3()); const c = bb.getCenter(new THREE.Vector3());
  const rad = Math.max(sz.x, sz.y, sz.z);
  const dir = new THREE.Vector3(0.95, 0.55, -1.15).normalize();
  let near = 0.1, far = rad * 5;
  const pts = [];
  m.updateMatrixWorld(true);
  m.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const at = o.geometry.attributes.position, step = Math.max(1, Math.floor(at.count / 120));
    for (let k = 0; k < at.count; k += step) pts.push(new THREE.Vector3().fromBufferAttribute(at, k).applyMatrix4(o.matrixWorld));
  });
  for (let it = 0; it < 14; it++) {
    const dist = (near + far) / 2;
    thumbCam.position.copy(c).addScaledVector(dir, dist); thumbCam.lookAt(c); thumbCam.updateMatrixWorld(true);
    let fits = true;
    for (const pt of pts) {
      const q = pt.clone().project(thumbCam);
      if (Math.abs(q.x) > 0.94 || Math.abs(q.y) > 0.90) { fits = false; break; }
    }
    if (fits) far = dist; else near = dist;
  }
  thumbCam.position.copy(c).addScaledVector(dir, far); thumbCam.lookAt(c);
  thumbRR.render(thumbScene, thumbCam);
  THUMBS[i] = thumbRR.domElement.toDataURL('image/png');
  thumbScene.remove(m);
}
function thumbStep() {
  thumbTimer = 0;
  // Defer remaining menu thumbnails until the player returns to the menu.
  if (G_.running) { thumbTimer = setTimeout(thumbStep, 500); return; }
  const t0 = performance.now();
  while (thumbQueue.length && performance.now() - t0 < 12) renderOneThumb(thumbQueue.shift());
  applyThumbs();
  if (thumbQueue.length) thumbTimer = setTimeout(thumbStep, 16);
}
function renderCraftThumbs() { queueVisibleThumbs(); }
function queueVisibleThumbs() {
  const ids = [...document.querySelectorAll('#craftGrid .card')].map((c) => +c.dataset.c).filter((i) => !THUMBS[i]);
  thumbQueue = ids;
  if (thumbQueue.length && !thumbTimer) thumbTimer = setTimeout(thumbStep, 0);
  applyThumbs();
}
function applyThumbs() {
  document.querySelectorAll('#craftGrid .card').forEach((card) => {
    const i = +card.dataset.c; if (!THUMBS[i] || card.querySelector('img.thumb')) return;
    const img = document.createElement('img'); img.className = 'thumb'; img.src = THUMBS[i]; img.alt = CRAFTS[i].en;
    card.insertBefore(img, card.firstChild);
  });
}
