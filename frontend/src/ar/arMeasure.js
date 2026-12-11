// Measure something on a real surface: tap two points for the length and,
// if wanted, two more for the width.
import * as THREE from "three";

export async function startMeasure({ overlay, onSurface, onMeasure, onEnd }) {
  // Ask for the session first, while the tap still counts as a user gesture.
  const session = await navigator.xr.requestSession("immersive-ar", {
    requiredFeatures: ["hit-test", "dom-overlay"],
    domOverlay: { root: overlay },
  });

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();

  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.03, 0.04, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#ffc400" })
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  const marks = new THREE.Group();
  scene.add(marks);
  let points = [];
  let surface = false;
  let hitSource = null;

  const ignoreOverlayTap = (event) => {
    if (event.target.closest("button, a")) event.preventDefault();
  };
  overlay.addEventListener("beforexrselect", ignoreOverlayTap);

  session.addEventListener("end", () => {
    overlay.removeEventListener("beforexrselect", ignoreOverlayTap);
    hitSource?.cancel();
    renderer.setAnimationLoop(null);
    renderer.dispose();
    onEnd();
  });

  await renderer.xr.setSession(session);
  const viewer = await session.requestReferenceSpace("viewer");
  hitSource = await session.requestHitTestSource({ space: viewer });

  renderer.setAnimationLoop((time, frame) => {
    if (frame) {
      const hit = frame.getHitTestResults(hitSource)[0];
      reticle.visible = Boolean(hit) && points.length < 4;
      if (hit) {
        const pose = hit.getPose(renderer.xr.getReferenceSpace());
        reticle.matrix.fromArray(pose.transform.matrix);
      }
      if (surface !== Boolean(hit)) {
        surface = Boolean(hit);
        onSurface(surface);
      }
    }
    renderer.render(scene, camera);
  });

  const report = () => {
    const cm = (a, b) => Math.max(1, Math.round(a.distanceTo(b) * 100));
    onMeasure({
      points: points.length,
      length: points.length >= 2 ? cm(points[0], points[1]) : null,
      width: points.length >= 4 ? cm(points[2], points[3]) : null,
    });
  };

  return {
    addPoint() {
      if (!reticle.visible) return;
      const point = new THREE.Vector3().setFromMatrixPosition(reticle.matrix);
      points.push(point);
      const dot = new THREE.Mesh(
        new THREE.SphereGeometry(0.012, 16, 16),
        new THREE.MeshBasicMaterial({ color: "#ffc400", depthTest: false })
      );
      dot.position.copy(point);
      marks.add(dot);
      if (points.length % 2 === 0) {
        const line = new THREE.Line(
          new THREE.BufferGeometry().setFromPoints(points.slice(-2)),
          new THREE.LineBasicMaterial({ color: "#ffc400", depthTest: false })
        );
        marks.add(line);
      }
      report();
    },
    clear() {
      points = [];
      marks.clear();
      report();
    },
    end: () => session.end(),
  };
}
