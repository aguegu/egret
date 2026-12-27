<script setup>
// The plane in the position to copy, turning from one to the next. Its nose
// is the sensor's X arrow, its left wing the Y arrow, its top the chip's face.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const props = defineProps({ position: { type: String, required: true } }); // '+x' .. '-z': the axis up

THREE.ColorManagement.enabled = false; // the colours are the screen's, used as they are
const EYE = new THREE.Vector3(-4.9, 3.1, 4.2); // behind it, to its right
const FACING = Math.atan2(EYE.x, EYE.z);
const ASKEW = 0.6; // rad off face-on, so it reads as solid
const TURN_RATE = 5; // 1/s
const GLOW = 0.42; // how much of its own colour it keeps in the shade

// the model: nose +x, top +y, left wing -z; the room: up +y
const AXES = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 0, -1), z: new THREE.Vector3(0, 1, 0) };
const UP = new THREE.Vector3(0, 1, 0);
function poseOf([sign, axis]) {
  const q = new THREE.Quaternion();
  if (axis === 'z') return sign === '+' ? q : q.setFromAxisAngle(AXES.x, Math.PI);
  q.setFromUnitVectors(AXES[axis].clone().multiplyScalar(sign === '+' ? 1 : -1), UP);
  // about the vertical, so its top is seen: the position stays the same
  const top = AXES.z.clone().applyQuaternion(q);
  return q.premultiply(new THREE.Quaternion().setFromAxisAngle(UP, FACING + ASKEW - Math.atan2(top.x, top.z)));
}

const canvas = ref(null);
const failed = ref(false);
let renderer = null, frame = 0, gone = false, target = poseOf(props.position);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, 0.1, 30), plane = new THREE.Group();
plane.quaternion.copy(target);
camera.position.copy(EYE);
camera.lookAt(0, -0.15, 0);
const sun = new THREE.DirectionalLight('#fff3dc', 1.6);
sun.position.set(-1, 3, 2);
const table = new THREE.Mesh(new THREE.CircleGeometry(1.7, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7f97a8', transparent: true, opacity: 0.22 }));
table.position.y = -2;
scene.add(plane, table, sun, new THREE.AmbientLight('#dfeaf5', 1.3));

let last = 0;
function draw(now) {
  const dt = Math.min(0.1, (now - (last || now)) / 1000);
  last = now;
  plane.quaternion.slerp(target, 1 - Math.exp(-TURN_RATE * dt));
  const { clientWidth: w, clientHeight: h } = canvas.value;
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  if (w && h) {
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  renderer.render(scene, camera);
  frame = plane.quaternion.angleTo(target) > 0.002 ? requestAnimationFrame(draw) : 0;
}
// drawn while it turns, then left still
function wake() {
  if (!renderer || frame) return;
  last = 0;
  frame = requestAnimationFrame(draw);
}
watch(() => props.position, (p) => { target = poseOf(p); wake(); });

onMounted(async () => {
  try {
    const gltf = await new GLTFLoader().loadAsync('/models/airplane.glb');
    if (gone) return;
    gltf.scene.traverse((o) => {
      if (!o.isMesh) return;
      const { map } = o.material;
      map.colorSpace = THREE.NoColorSpace;
      o.material = new THREE.MeshLambertMaterial({ map, emissiveMap: map, emissive: '#ffffff', emissiveIntensity: GLOW });
    });
    plane.add(gltf.scene);
    renderer = new THREE.WebGLRenderer({ canvas: canvas.value, antialias: true, alpha: true });
    renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  } catch {
    failed.value = true; // the words still say what to do
    return;
  }
  addEventListener('resize', wake);
  wake();
});
onBeforeUnmount(() => {
  gone = true;
  cancelAnimationFrame(frame);
  removeEventListener('resize', wake);
  scene.traverse((o) => {
    o.geometry?.dispose();
    o.material?.map?.dispose();
    o.material?.dispose();
  });
  renderer?.dispose();
});
</script>

<template>
  <canvas v-show="!failed" ref="canvas" class="block h-64 w-full sm:h-80" role="img" aria-label="The plane in the position to copy" />
</template>
