
// ===================== 3D CRAFT THUMBNAILS (lazy, batched; no emojis) =====================
const THUMBS = [];
let thumbRR = null, thumbScene = null, thumbCam = null, thumbQueue = [], thumbTimer = 0;
function thumbInit() {
  if (thumbRR) return true;
  try {
    thumbRR = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    thumbRR.setSize(200, 130);
    thumbScene = new THREE.Scene();
    thumbScene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.2));
    const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(5, 8, 6); thumbScene.add(dl);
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
  thumbCam.position.set(c.x + rad * 0.9, c.y + rad * 0.55, c.z + rad * 1.25);
  thumbCam.lookAt(c);
  thumbRR.render(thumbScene, thumbCam);
  THUMBS[i] = thumbRR.domElement.toDataURL('image/png');
  thumbScene.remove(m);
}
function thumbStep() {
  thumbTimer = 0;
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
