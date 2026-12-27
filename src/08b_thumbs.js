
// ===================== 3D CRAFT THUMBNAILS FOR SELECTION CARDS (no emojis) =====================
const THUMBS = [];
function renderCraftThumbs() {
  try {
    const rr = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
    rr.setSize(200, 130);
    const sc = new THREE.Scene();
    sc.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.2));
    const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(5, 8, 6); sc.add(dl);
    const cam = new THREE.PerspectiveCamera(35, 200 / 130, 0.1, 500);
    for (let i = 0; i < CRAFTS.length; i++) {
      const m = buildCraft(i);
      sc.add(m);
      const bb = new THREE.Box3().setFromObject(m); const sz = bb.getSize(new THREE.Vector3()); const c = bb.getCenter(new THREE.Vector3());
      const rad = Math.max(sz.x, sz.y, sz.z);
      cam.position.set(c.x + rad * 0.9, c.y + rad * 0.55, c.z + rad * 1.25);
      cam.lookAt(c);
      rr.render(sc, cam);
      THUMBS[i] = rr.domElement.toDataURL('image/png');
      sc.remove(m);
    }
    rr.dispose();
  } catch (e) { /* thumbnails optional */ }
}
function applyThumbs() {
  document.querySelectorAll('#craftGrid .card').forEach((card) => {
    const i = +card.dataset.c; if (!THUMBS[i] || card.querySelector('img.thumb')) return;
    const img = document.createElement('img'); img.className = 'thumb'; img.src = THUMBS[i]; img.alt = CRAFTS[i].en;
    card.insertBefore(img, card.firstChild);
  });
}
