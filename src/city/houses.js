// The buildings on a city's map, as blocks: plain walls and flat roofs, by
// blocks.js's cells, the near ones only.
import * as THREE from 'three';
import { AIR } from './air.js';

export const TALL_MIST = 3600; // m from the eye's focus: all is mist, nearer than over the flat map, so fewer are drawn
const NEAR = TALL_MIST + 300; // drawn within: a cell's middle may be this much farther than its nearest
const KEEP = NEAR + 300; // and dropped beyond
const CELLS_A_FRAME = 4;
const SUN = new THREE.Vector2(0.62, 0.78); // where it shines from, x and z: south-east
const ROOF = 2; // instead of how lit a wall is, 0-1

const list = (hexes) => hexes.map((h) => new THREE.Vector3(...new THREE.Color(h)));

function paint(look, air) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, walls: { value: list(look.walls) }, roofs: { value: list(look.roofs) }, dark: { value: list([look.shade])[0] } },
    vertexShader: /* glsl */`
      attribute vec2 face; // which of the colours; how lit, or a roof
      uniform vec3 walls[${look.walls.length}];
      uniform vec3 roofs[${look.roofs.length}];
      uniform vec3 dark;
      varying vec3 at;
      varying vec3 colour;
      void main() {
        at = position;
        int k = int(face.x + 0.5);
        colour = face.y > 1.5 ? roofs[k] : walls[k] * mix(mix(dark, vec3(1.0), 0.42), vec3(1.0), face.y);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`
      ${AIR}
      varying vec3 colour;
      void main() {
        gl_FragColor = vec4(air(colour * (0.86 + 0.14 * smoothstep(0.0, 9.0, at.y))), 1.0); // darker at the foot
      }`,
  });
}

// one cell's buildings as one mesh
function build({ buildings }, material) {
  const position = [], face = [], index = [];
  const put = (x, y, z, look, lit) => {
    position.push(x, y, z);
    face.push(look, lit);
    return face.length / 2 - 1;
  };
  for (const { height, look, ring } of buildings) {
    const outline = ring.map(([x, z]) => new THREE.Vector2(x, z));
    if (THREE.ShapeUtils.isClockWise(outline)) outline.reverse();
    const first = face.length / 2;
    for (const { x, y: z } of outline) put(x, height, z, look, ROOF);
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, [])) index.push(first + a, first + c, first + b);
    outline.forEach((a, i) => {
      const b = outline[(i + 1) % outline.length], d = a.distanceTo(b);
      if (!d) return;
      const lit = Math.max(0, 0.42 + 0.58 * (((b.y - a.y) * SUN.x - (b.x - a.x) * SUN.y) / d));
      const o = put(a.x, 0, a.y, look, lit);
      put(b.x, 0, b.y, look, lit);
      put(b.x, height, b.y, look, lit);
      put(a.x, height, a.y, look, lit);
      index.push(o, o + 2, o + 1, o, o + 3, o + 2);
    });
  }
  const shape = new THREE.BufferGeometry();
  shape.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  shape.setAttribute('face', new THREE.Float32BufferAttribute(face, 2));
  shape.setIndex(index);
  return new THREE.Mesh(shape, material);
}

// in the city's axes
export function createHouses(blocks, look, air) {
  const object = new THREE.Group(), material = paint(look, air);
  const cells = blocks.cells.map((cell) => ({ ...cell, mesh: null }));
  let begun = false;
  return {
    object,
    // x, z: what's looked at. All that's near at first, then a few a frame
    update(x, z) {
      const wanted = [];
      for (const cell of cells) {
        const d = Math.hypot(cell.x - x, cell.z - z);
        if (cell.mesh && d > KEEP) {
          object.remove(cell.mesh);
          cell.mesh.geometry.dispose();
          cell.mesh = null;
        } else if (!cell.mesh && d < NEAR) wanted.push([d, cell]);
      }
      wanted.sort((a, b) => a[0] - b[0]);
      for (const [, cell] of begun ? wanted.slice(0, CELLS_A_FRAME) : wanted) {
        cell.mesh = build(cell, material);
        object.add(cell.mesh);
      }
      begun = true;
    },
    dispose() {
      for (const { mesh } of cells) mesh?.geometry.dispose();
      material.dispose();
    },
  };
}
