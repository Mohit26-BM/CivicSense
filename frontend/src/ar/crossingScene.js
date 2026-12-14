// The road, drawn in 3D: on the real floor in AR, or in front of a fixed camera.
import * as THREE from "three";

const LANE = { near: 0.17, far: -0.17 };
const START = 1.5; // how far along the road a vehicle begins

function box(w, h, d, color, x = 0, y = 0, z = 0) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshStandardMaterial({ color }));
  mesh.position.set(x, y, z);
  return mesh;
}

function vehicle({ lane, bike, ambulance }) {
  const group = new THREE.Group();
  const length = bike ? 0.2 : 0.42;
  const paint = ambulance ? "#f8fafc" : bike ? "#111827" : lane === "near" ? "#2563eb" : "#dc2626";
  group.add(box(length, bike ? 0.05 : 0.1, bike ? 0.04 : 0.2, paint, 0, 0.08, 0));
  if (bike) group.add(box(0.06, 0.14, 0.06, "#f97316", 0, 0.16, 0));
  else group.add(box(length * 0.55, ambulance ? 0.12 : 0.08, 0.19, ambulance ? "#f8fafc" : "#bfdbfe", 0, 0.18, 0));
  if (ambulance) {
    group.add(box(0.07, 0.035, 0.07, "#dc2626", 0, 0.26, 0));
    group.add(box(0.14, 0.035, 0.2, "#dc2626", 0, 0.09, 0.002));
  }
  for (const x of [-length * 0.32, length * 0.32]) group.add(box(0.07, 0.07, bike ? 0.03 : 0.22, "#111827", x, 0.035, 0));
  group.position.z = LANE[lane];
  return group;
}

function walker() {
  const group = new THREE.Group();
  group.add(box(0.07, 0.13, 0.05, "#7c3aed", 0, 0.14, 0));
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), new THREE.MeshStandardMaterial({ color: "#a16207" }));
  head.position.y = 0.25;
  group.add(head, box(0.025, 0.08, 0.04, "#111827", -0.02, 0.04, 0), box(0.025, 0.08, 0.04, "#111827", 0.02, 0.04, 0));
  return group;
}

export function createRoad() {
  const road = new THREE.Group();
  road.add(box(2.8, 0.01, 0.68, "#374151", 0, -0.005, 0));
  for (const z of [0.44, -0.44]) road.add(box(2.8, 0.03, 0.2, "#d6d3d1", 0, 0.01, z));
  for (let i = -3; i <= 3; i++) road.add(box(0.36, 0.005, 0.05, "#f9fafb", 0, 0.002, i * 0.095)); // zebra stripes
  for (const x of [-1.2, -0.8, -0.4, 0.4, 0.8, 1.2]) road.add(box(0.18, 0.005, 0.015, "#facc15", x, 0.002, 0));

  const pole = new THREE.Group();
  pole.add(box(0.025, 0.42, 0.025, "#111827", 0, 0.21, 0), box(0.11, 0.2, 0.06, "#111827", 0, 0.5, 0));
  const lamp = (y) => {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.036, 16, 12), new THREE.MeshBasicMaterial({ color: "#374151" }));
    mesh.position.set(0, y, 0.035);
    pole.add(mesh);
    return mesh.material;
  };
  const red = lamp(0.545), green = lamp(0.455);
  pole.position.set(0.32, 0, -0.42);
  road.add(pole);

  const person = walker();
  road.add(person);

  let cars = [];
  let started = null;
  let walking = null;

  return {
    group: road,
    show(scene) {
      cars.forEach((c) => road.remove(c.mesh));
      cars = (scene?.cars ?? []).map((spec) => {
        const mesh = vehicle(spec);
        // nearer lane travels right to left, farther lane left to right
        const way = spec.lane === "near" ? -1 : 1;
        mesh.position.x = -way * START;
        road.add(mesh);
        return { mesh, way, spec };
      });
      red.color.set(scene?.signal === "stop" ? "#ef4444" : "#374151");
      green.color.set(scene?.signal === "walk" ? "#22c55e" : "#374151");
      pole.visible = scene?.signal !== "none";
      person.position.set(0, 0.025, 0.42);
      started = null;
      walking = null;
    },
    walk() {
      walking = { from: null };
    },
    // Call once a frame with the time in milliseconds.
    update(time) {
      started ??= time;
      const seconds = (time - started) / 1000;
      for (const { mesh, way, spec } of cars) {
        if (spec.stops) {
          const stop = -way * 0.45; // short of the crossing
          mesh.position.x = stop + (-way * START - stop) * Math.max(0, 1 - seconds / 1.6) ** 2;
        } else {
          const speed = spec.bike ? 0.95 : spec.ambulance ? 0.8 : 0.65;
          mesh.position.x = -way * START + way * ((seconds * speed) % (2 * START));
          if (spec.ambulance) mesh.children[2].visible = Math.floor(seconds * 4) % 2 === 0; // the flashing light
        }
      }
      if (walking) {
        walking.from ??= time;
        person.position.z = 0.42 - Math.min((time - walking.from) / 1400, 1) * 0.84;
      }
    },
  };
}

function lights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 2.6));
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.position.set(1, 2, 1);
  scene.add(sun);
}

// Without AR: a fixed view from the near pavement, drawn into `canvas`.
export function startView(canvas, road) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  const scene = new THREE.Scene();
  lights(scene);
  scene.add(road.group);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 30);

  const fit = () => {
    const width = canvas.clientWidth || 1, height = canvas.clientHeight || 1;
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    // far enough back that 2.2 m of road fits across, whatever the screen's shape
    const distance = Math.max(1.5, 1.1 / (Math.tan((camera.fov * Math.PI) / 360) * camera.aspect));
    camera.position.set(0, distance * 0.62, distance * 0.82);
    camera.lookAt(0, 0.05, 0);
    camera.updateProjectionMatrix();
  };
  fit();
  window.addEventListener("resize", fit);
  renderer.setAnimationLoop((time) => {
    road.update(time);
    renderer.render(scene, camera);
  });

  return () => {
    window.removeEventListener("resize", fit);
    renderer.setAnimationLoop(null);
    renderer.dispose();
  };
}

// In AR: put the road on the floor the reticle finds. Must be called from a tap.
export async function startCrossingAr({ overlay, road, onSurface, onPlaced, onEnd }) {
  const session = await navigator.xr.requestSession("immersive-ar", { requiredFeatures: ["hit-test", "dom-overlay"], domOverlay: { root: overlay } });
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(window.devicePixelRatio);
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.xr.enabled = true;
  renderer.xr.setReferenceSpaceType("local");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera();
  lights(scene);
  const reticle = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#ffffff" }));
  reticle.matrixAutoUpdate = false;
  reticle.visible = false;
  scene.add(reticle);

  let placed = false, surface = false, hitSource = null;
  session.addEventListener("end", () => {
    hitSource?.cancel();
    renderer.setAnimationLoop(null);
    renderer.dispose();
    onEnd();
  });
  await renderer.xr.setSession(session);
  hitSource = await session.requestHitTestSource({ space: await session.requestReferenceSpace("viewer") });

  renderer.setAnimationLoop((time, frame) => {
    if (frame && !placed) {
      const hit = frame.getHitTestResults(hitSource)[0];
      reticle.visible = Boolean(hit);
      if (hit) reticle.matrix.fromArray(hit.getPose(renderer.xr.getReferenceSpace()).transform.matrix);
      if (surface !== reticle.visible) onSurface((surface = reticle.visible));
    }
    road.update(time);
    renderer.render(scene, camera);
  });

  return {
    place() {
      if (!reticle.visible || placed) return;
      road.group.position.setFromMatrixPosition(reticle.matrix);
      const eye = new THREE.Vector3().setFromMatrixPosition(renderer.xr.getCamera().matrixWorld);
      road.group.rotation.y = Math.atan2(eye.x - road.group.position.x, eye.z - road.group.position.z);
      scene.add(road.group);
      placed = true;
      reticle.visible = false;
      onPlaced();
    },
    end: () => session.end(),
  };
}
