// The room-scale version of the sorting game: three bins placed on a real floor.
import * as THREE from "three";
import { BINS } from "./sorting";
import { t } from "../i18n";

export async function arSupported() {
  try {
    return Boolean(await navigator.xr?.isSessionSupported("immersive-ar"));
  } catch {
    return false;
  }
}

function labelSprite(text, background, width = 0.3) {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 128;
  const context = canvas.getContext("2d");
  context.fillStyle = background;
  context.beginPath();
  context.roundRect(0, 0, 512, 128, 32);
  context.fill();
  context.fillStyle = "#fff";
  context.font = "bold 56px sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText(text, 256, 68, 480);
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthTest: false })
  );
  sprite.scale.set(width, width / 4, 1);
  return sprite;
}

function makeBin(key) {
  const group = new THREE.Group();
  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(0.13, 0.1, 0.32, 24, 1, true),
    new THREE.MeshStandardMaterial({ color: BINS[key].color, side: THREE.DoubleSide })
  );
  body.position.y = 0.16;
  const rim = new THREE.Mesh(
    new THREE.TorusGeometry(0.13, 0.012, 8, 32),
    new THREE.MeshStandardMaterial({ color: BINS[key].color })
  );
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.32;
  const label = labelSprite(t(BINS[key].label), BINS[key].color, 0.24);
  label.position.y = 0.4;
  group.add(body, rim, label);
  group.traverse((child) => (child.userData.bin = key));
  return group;
}

/**
 * Start an AR session. Must be called from a tap.
 * onSurface(found) reports whether a floor is under the reticle;
 * onBin(key) fires when a bin is tapped in the room; onEnd when AR closes.
 */
export async function startAr({ overlay, onSurface, onPlaced, onBin, onEnd }) {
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
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 3));

  const reticle = new THREE.Mesh(
    new THREE.RingGeometry(0.08, 0.1, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: "#ffffff" })
  );
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  let bins = null;
  let item = null;
  let drop = null;
  let hitSource = null;
  let surface = false;

  // Taps on the on-screen buttons must not also count as taps in the room.
  const ignoreOverlayTap = (event) => {
    if (event.target.closest("button, a")) event.preventDefault();
  };
  overlay.addEventListener("beforexrselect", ignoreOverlayTap);

  const raycaster = new THREE.Raycaster();
  const controller = renderer.xr.getController(0);
  controller.addEventListener("select", () => {
    if (!bins) return;
    controller.updateMatrixWorld();
    raycaster.ray.origin.setFromMatrixPosition(controller.matrixWorld);
    raycaster.ray.direction.set(0, 0, -1).transformDirection(controller.matrixWorld);
    raycaster.camera = renderer.xr.getCamera(); // needed to hit-test sprites
    const hit = raycaster.intersectObject(bins, true)[0];
    if (hit) onBin(hit.object.userData.bin);
  });
  scene.add(controller);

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
    if (frame && !bins) {
      const hit = frame.getHitTestResults(hitSource)[0];
      reticle.visible = Boolean(hit);
      if (hit) {
        const pose = hit.getPose(renderer.xr.getReferenceSpace());
        reticle.matrix.fromArray(pose.transform.matrix);
      }
      if (surface !== reticle.visible) {
        surface = reticle.visible;
        onSurface(surface);
      }
    }
    if (item) {
      if (drop) {
        drop.start ??= time; // use the frame clock, not performance.now()
        const t = Math.min((time - drop.start) / 500, 1);
        item.position.lerpVectors(drop.from, drop.to, t);
        if (t === 1) {
          item.visible = false;
          drop.done();
          drop = null;
        }
      } else {
        item.position.y = 0.75 + Math.sin(time / 400) * 0.02;
      }
    }
    renderer.render(scene, camera);
  });

  return {
    // Put the bins where the reticle is, side by side, facing the player.
    place() {
      if (!reticle.visible || bins) return;
      bins = new THREE.Group();
      bins.position.setFromMatrixPosition(reticle.matrix);
      const eye = new THREE.Vector3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld);
      bins.rotation.y = Math.atan2(eye.x - bins.position.x, eye.z - bins.position.z);
      Object.keys(BINS).forEach((key, i) => {
        const bin = makeBin(key);
        bin.position.x = (i - 1) * 0.36;
        bins.add(bin);
      });
      scene.add(bins);
      reticle.visible = false;
      onPlaced();
    },
    // Show the item waiting to be sorted (null when the round is over).
    showItem(next) {
      if (!bins) return;
      if (item) bins.remove(item);
      drop = null;
      item = next ? labelSprite(`${next.icon} ${t(next.name)}`, "#111827", 0.5) : null;
      if (item) {
        item.position.set(0, 0.75, 0);
        bins.add(item);
      }
    },
    // Fly the item into the chosen bin, then call done.
    dropInto(key, done) {
      if (!item || drop) return;
      const x = (Object.keys(BINS).indexOf(key) - 1) * 0.36;
      drop = { from: item.position.clone(), to: new THREE.Vector3(x, 0.3, 0), done };
    },
    end: () => session.end(),
  };
}
