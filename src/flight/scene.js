// What a flight looks like: the city, the egret and the camera behind it.
import * as THREE from 'three';
import { createCity } from '../city/draw.js';
import { groundAt } from '../city/format.js';
import { LOOKS } from '../city/looks.js';
import { createEgret } from './egret.js';

const SIZE = 5.2; // the bird, much larger than life
const MOST_BANK = 0.8; // rad
const AHEAD = 500; // m: the haze and the drawn buildings centre here
const MOST_PIXELS = 4.4e6;
const LABEL_WITHIN = 2300; // m

export function createScene(canvas, city) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the colours are the screen's already
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(42, 1, 5, 9000);
  const egret = createEgret();
  egret.object.scale.setScalar(SIZE);
  egret.shadow.scale.setScalar(SIZE);
  const sun = new THREE.DirectionalLight('#fff3dc', 1.5);
  sun.position.set(0.62, 1.1, 0.78);
  scene.add(egret.object, egret.shadow, sun, new THREE.AmbientLight('#dfeaf5', 1.2));
  let drawn = null, view = null;
  const point = new THREE.Vector3();

  function dress(dark) {
    const look = LOOKS[dark ? 'night' : 'day'];
    if (drawn) {
      scene.remove(drawn.object);
      drawn.dispose();
    }
    drawn = createCity(city, look);
    scene.background = new THREE.Color(look.haze);
    scene.add(drawn.object);
  }

  function resize(width, height) {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2, Math.sqrt(MOST_PIXELS / (width * height))));
    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  // whole: every near building now, not a few cells a frame
  function draw(bird, time, dt, whole = false) {
    view = view === null ? bird.heading : view + Math.atan2(Math.sin(bird.heading - view), Math.cos(bird.heading - view)) * (1 - Math.exp(-2.4 * dt));
    const sin = Math.sin(view), cos = Math.cos(view);
    const wide = Math.max(1, 1.1 / camera.aspect); // a phone held upright: further back
    const back = (150 + bird.y * 0.6) * wide, up = (70 + bird.y * 0.38) * wide;
    camera.position.set(bird.x - sin * back, bird.y + up, bird.z + cos * back);
    camera.lookAt(bird.x + sin * 260, bird.y - 25 - bird.y * 0.15, bird.z - cos * 260);
    camera.rotateZ(-bird.bank * 0.1);
    egret.object.position.set(bird.x, bird.y, bird.z);
    egret.object.rotation.set(bird.climb * 0.008, -bird.heading, -bird.bank * MOST_BANK, 'YXZ');
    // where the sun casts it, over ground taken as level
    const drop = (bird.y - groundAt(city, bird.x, bird.z)) / sun.position.y;
    const sx = bird.x - sun.position.x * drop, sz = bird.z - sun.position.z * drop;
    egret.shadow.position.set(sx, groundAt(city, sx, sz) + 1, sz);
    egret.shadow.rotation.y = -bird.heading;
    egret.update(time, Math.min(1, 0.15 + Math.max(0, bird.climb / 30) + 0.6 * Math.max(0, Math.sin(time * 0.6))));
    drawn.update(time, bird.x + sin * AHEAD, bird.z - cos * AHEAD, whole);
    renderer.render(scene, camera);
  }

  // where a place's label goes on the screen, 0-1 across and down; null: unseen
  function labelAt(place, bird) {
    if (Math.hypot(place.x - bird.x, place.z - bird.z) > LABEL_WITHIN) return null;
    point.set(place.x, groundAt(city, place.x, place.z) + 45, place.z).project(camera);
    if (point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1) return null;
    return { x: (point.x + 1) / 2, y: (1 - point.y) / 2 };
  }

  function dispose() {
    drawn?.dispose();
    renderer.dispose();
  }
  return { dress, resize, draw, labelAt, dispose };
}
