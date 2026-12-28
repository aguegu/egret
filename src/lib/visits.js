// The landmarks reached: each once, till it's been left well behind.
const REACHED = 260, LEFT = 700; // m

export function createVisits() {
  const at = new Set();
  // x, z: the plane, in the city's axes; the place just reached, or null
  return (places, x, z) => {
    let reached = null;
    for (const p of places) {
      const far = Math.hypot(p.x - x, p.z - z);
      if (far > LEFT) at.delete(p);
      else if (far < REACHED && !at.has(p)) {
        at.add(p);
        reached = p;
      }
    }
    return reached;
  };
}
