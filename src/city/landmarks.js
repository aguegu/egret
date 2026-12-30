// The city's landmarks: a sign on a pole over each, its name in both
// languages, the same size on the page near or far. In the scene, not the
// page, so photos have them too.
import { CanvasTexture, CylinderGeometry, Group, LinearFilter, Mesh, MeshBasicMaterial, Sprite, SpriteMaterial } from 'three';

const TALL_PX = 44; // a sign's height on the page
const SHARP = 3; // the picture's px to a page's
const OVER = 45, POLE_M = 1.2; // m: a sign's height over what's there; the pole's radius
const SEEN_FROM = 2700, SEEN_M = 2100; // m: it comes out of the mist between the two
const NEAR_M = 60, CLOSE_M = 160; // and thins out again, flown into
const LOCAL = '800 19px system-ui, sans-serif', NAME = '600 12px system-ui, sans-serif';

const between = (from, to, v) => Math.min(1, Math.max(0, (v - from) / (to - from)));

function sign({ name, local }) {
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d');
  g.font = LOCAL;
  const first = g.measureText(local).width;
  g.font = NAME;
  const wide = Math.ceil(Math.max(first, g.measureText(name).width)) + 24;
  canvas.width = wide * SHARP;
  canvas.height = TALL_PX * SHARP;
  g.scale(SHARP, SHARP);
  g.fillStyle = 'rgb(15 23 42 / 0.85)';
  g.beginPath();
  g.roundRect(0, 0, wide, TALL_PX, 12);
  g.fill();
  g.textAlign = 'center';
  g.fillStyle = '#fcd34d';
  g.font = LOCAL;
  g.fillText(local, wide / 2, 21);
  g.fillStyle = 'white';
  g.font = NAME;
  g.fillText(name, wide / 2, 36);
  const map = new CanvasTexture(canvas);
  map.minFilter = LinearFilter;
  map.generateMipmaps = false;
  return { map, wide };
}

// in the city's axes; a child of what draw.js gives; top(x, z): m, of what
// stands there
export function createLandmarks(city, top = () => 0) {
  const object = new Group(), pole = new CylinderGeometry(POLE_M, POLE_M, 1, 6).translate(0, 0.5, 0);
  const all = city.places.map((p) => {
    const { map, wide } = sign(p), high = top(p.x, p.z) + OVER;
    const face = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false, sizeAttenuation: false, fog: false }));
    face.center.set(0.5, 0);
    face.position.set(p.x, high, p.z);
    face.renderOrder = 4;
    const stick = new Mesh(pole, new MeshBasicMaterial({ color: '#fcd34d', transparent: true, depthWrite: false, fog: false }));
    stick.position.set(p.x, 0, p.z);
    stick.scale.y = high;
    stick.renderOrder = 3;
    object.add(stick, face);
    return { p, high, face, stick, wide };
  });
  return {
    object,
    // x, z, y: the plane, in the city's axes; tan: of half the camera's angle; h: the page's height, px
    update(x, z, y, tan, h) {
      const size = (2 * tan) / h;
      for (const { p, high, face, stick, wide } of all) {
        const far = Math.hypot(p.x - x, p.z - z, high - y);
        const seen = (1 - between(SEEN_M, SEEN_FROM, far)) * between(NEAR_M, CLOSE_M, far);
        face.visible = stick.visible = seen > 0;
        face.material.opacity = seen;
        stick.material.opacity = seen * 0.8;
        face.scale.set(wide * size, TALL_PX * size, 1);
      }
    },
    dispose() {
      pole.dispose();
      for (const { face, stick } of all) {
        face.material.map.dispose();
        face.material.dispose();
        stick.material.dispose();
      }
    },
  };
}
