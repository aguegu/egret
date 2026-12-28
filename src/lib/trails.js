// The air at the wing tips: a ribbon streaming back from each, faint in level
// flight, stronger in a turn or a climb. It drifts back slower than the plane
// flies, for the turns to be seen drawn in it.
import * as THREE from 'three';

const POINTS = 44, LASTS_S = 1.15; // of each ribbon
const DRIFT = 8; // m/s
const THIN = 0.025, WIDE = 0.11; // m, half across: at the tip, at its end
const LEVEL = 0.16, MOST = 0.75; // how white
const FULL_ROLL = 0.6, FULL_CLIMB = 18; // rad, m/s: for the most

export const strength = ({ roll, climb }) => LEVEL + (MOST - LEVEL) * Math.min(1, Math.hypot(roll / FULL_ROLL, climb / FULL_CLIMB));

// tip: the right one's, in the plane's axes
export function createTrails([x, y, z]) {
  const ribbons = [z, -z].map((side) => ({ tip: new THREE.Vector3(x, y, side), points: [] })); // newest first: { at, age, strong }
  const count = POINTS * 2 * ribbons.length, position = new Float32Array(count * 3), alpha = new Float32Array(count), index = [];
  ribbons.forEach((_, r) => {
    for (let i = 0; i < POINTS - 1; i++) {
      const o = (r * POINTS + i) * 2;
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  });
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.BufferAttribute(position, 3));
  shape.setAttribute('alpha', new THREE.BufferAttribute(alpha, 1));
  shape.setAttribute('edge', new THREE.BufferAttribute(Float32Array.from({ length: count }, (_, i) => (i % 2 ? -1 : 1)), 1));
  shape.setIndex(index);
  const mesh = new THREE.Mesh(shape, new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    // white, blue at its edges: to be seen over a pale map as over the sea
    vertexShader: 'attribute float alpha, edge; varying float a, e; void main() { a = alpha; e = edge; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float a, e; void main() { float s = abs(e); gl_FragColor = vec4(mix(vec3(1.0), vec3(0.30, 0.58, 0.82), smoothstep(0.35, 0.75, s)), a * (1.0 - smoothstep(0.75, 1.0, s))); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  const along = new THREE.Vector3(), across = new THREE.Vector3();
  return {
    mesh,
    // body: the plane, in the scene; dt: s, 0 while it waits; eye: the camera's place
    update(body, flight, dt, eye) {
      const strong = strength(flight), back = DRIFT * dt;
      body.updateMatrixWorld();
      ribbons.forEach(({ tip, points }, r) => {
        for (const p of points) {
          p.age += dt;
          p.at.x -= Math.cos(flight.heading) * back;
          p.at.z -= Math.sin(flight.heading) * back;
          p.at.y -= flight.climb * dt * DRIFT / flight.speed;
        }
        const now = tip.clone().applyMatrix4(body.matrixWorld);
        if (dt && (!points[1] || points[1].age > LASTS_S / (POINTS - 2))) points.unshift({ at: now, age: 0, strong });
        else if (points[0]) Object.assign(points[0], { at: now, age: 0, strong }); // the newest stays at the tip
        while (points.length > POINTS || points.at(-1)?.age > LASTS_S) points.pop();
        for (let i = 0; i < POINTS; i++) {
          const o = (r * POINTS + i) * 2, p = points[Math.min(i, points.length - 1)];
          if (!p) continue;
          const old = p.age / LASTS_S, half = THIN + (WIDE - THIN) * old;
          along.subVectors(points[Math.max(0, Math.min(i, points.length - 1) - 1)].at, points[Math.min(i + 1, points.length - 1)].at);
          across.subVectors(p.at, eye).cross(along).setLength(half); // facing the eye
          p.at.clone().add(across).toArray(position, o * 3);
          p.at.clone().sub(across).toArray(position, o * 3 + 3);
          alpha[o] = alpha[o + 1] = i < points.length ? p.strong * (1 - old) ** 1.5 : 0;
        }
      });
      shape.attributes.position.needsUpdate = shape.attributes.alpha.needsUpdate = true;
    },
    clear() { for (const r of ribbons) r.points.length = 0; },
  };
}
