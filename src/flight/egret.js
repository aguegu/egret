// A rough egret, still a stand-in, and its shadow.
import * as THREE from 'three';

export function createEgret() {
  const white = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#4f5a64', side: THREE.DoubleSide, flatShading: true, transparent: true });
  const dark = new THREE.MeshLambertMaterial({ color: '#2b3436', transparent: true });
  const bill = new THREE.MeshLambertMaterial({ color: '#f0a92c', emissive: '#6a4308', transparent: true });
  const bird = new THREE.Group();
  const add = (parent, geometry, material, [x, y, z], [sx, sy, sz] = [1, 1, 1], turn = [0, 0, 0]) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    mesh.rotation.set(...turn);
    parent.add(mesh);
    return mesh;
  };
  const ball = new THREE.SphereGeometry(1, 10, 8);
  add(bird, ball, white, [0, 0, 0], [0.85, 0.75, 2.5]); // it flies towards -z
  add(bird, ball, white, [0, 0.25, -2.5], [0.42, 0.55, 0.9]);
  add(bird, ball, white, [0, 0.55, -3.3], [0.4, 0.38, 0.62]);
  add(bird, new THREE.ConeGeometry(0.14, 1.7, 6), bill, [0, 0.5, -4.6], [1, 1, 1], [-Math.PI / 2, 0, 0]);
  for (const x of [-0.22, 0.22]) add(bird, new THREE.CylinderGeometry(0.07, 0.07, 2.6, 5), dark, [x, -0.1, 3.7], [1, 1, 1], [Math.PI / 2, 0, 0]);
  add(bird, new THREE.ConeGeometry(0.75, 1.5, 4), white, [0, 0, 2.6], [1, 1, 0.25], [Math.PI / 2, 0, 0]);

  const panel = (points) => {
    const g = new THREE.BufferGeometry();
    const index = [];
    for (let i = 1; i + 1 < points.length; i++) index.push(0, i, i + 1);
    g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
    g.setIndex(index);
    g.computeVertexNormals();
    return g;
  };
  const wings = [-1, 1].map((side) => {
    const inner = new THREE.Group(), outer = new THREE.Group();
    inner.add(new THREE.Mesh(panel([[0, 0.2, -1.2], [side * 3.6, 0.2, -1.9], [side * 3.6, 0.1, 0.9], [0, 0.1, 1.5]]), white));
    outer.add(new THREE.Mesh(panel([[0, 0, -1.9], [side * 2.6, 0, -1.2], [side * 4.3, 0, 0.5], [side * 2.2, 0, 1], [0, -0.1, 0.9]]), white));
    outer.position.set(side * 3.6, 0.2, 0);
    inner.add(outer);
    bird.add(inner);
    return { side, inner, outer };
  });

  // beat: 0 gliding to 1 flapping
  function update(time, beat) {
    const a = Math.sin(time * 7), b = Math.sin(time * 7 - 0.9);
    for (const { side, inner, outer } of wings) {
      inner.rotation.z = side * (0.12 + 0.42 * beat * a);
      outer.rotation.z = side * (-0.14 + 0.5 * beat * b);
    }
  }

  // flat on the ground, seen through what stands there; drawn before the bird
  const shadow = new THREE.Mesh(
    panel([[0, 0, -4.4], [1, 0, -1.6], [3.6, 0, -1.9], [7.4, 0, 0.6], [3.6, 0, 0.9], [0.8, 0, 1.6], [0, 0, 4], [-0.8, 0, 1.6], [-3.6, 0, 0.9], [-7.4, 0, 0.6], [-3.6, 0, -1.9], [-1, 0, -1.6]]),
    new THREE.MeshBasicMaterial({ color: '#16283a', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthTest: false, depthWrite: false }),
  );
  shadow.renderOrder = 1;
  bird.traverse((o) => { o.renderOrder = 2; });
  return { object: bird, shadow, update };
}
