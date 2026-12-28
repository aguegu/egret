// Filling shapes into a square one-byte picture, in pixels.
export class Picture {
  constructor(size) {
    this.size = size;
    this.pixels = new Uint8Array(size * size);
  }

  // rings: [[[x, y], …], …]: the first the outline, others holes (even-odd)
  fill(rings, value) {
    const { size, pixels } = this;
    let top = Infinity, bottom = -Infinity;
    for (const ring of rings) for (const [, y] of ring) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    for (let y = Math.max(0, Math.ceil(top - 0.5)); y <= Math.min(size - 1, Math.floor(bottom - 0.5)); y++) {
      const mid = y + 0.5, cuts = [];
      for (const ring of rings) {
        for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
          const [ax, ay] = ring[j], [bx, by] = ring[i];
          if ((ay > mid) !== (by > mid)) cuts.push(ax + ((mid - ay) * (bx - ax)) / (by - ay));
        }
      }
      cuts.sort((a, b) => a - b);
      for (let i = 0; i + 1 < cuts.length; i += 2) {
        const from = Math.max(0, Math.ceil(cuts[i] - 0.5)), to = Math.min(size - 1, Math.ceil(cuts[i + 1] - 0.5) - 1);
        if (to >= from) pixels.fill(value, y * size + from, y * size + to + 1);
      }
    }
  }

}
