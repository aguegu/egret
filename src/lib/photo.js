// A photo of the flight: the scene's picture, the instruments and the map over
// it where they are on the page, the name in a corner, the map data's credit in another,
// shared from a phone or tablet, saved as a file elsewhere.
const SPACE = '#020617'; // behind the scene, calibrating: App.vue's bg-slate-950
const NAME = 'Meshmass Egret';

const two = (n) => String(n).padStart(2, '0');
export const nameAt = (d) => `egret-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`;

// a piece of the page as an SVG, for the photo: el, where it is; inner, in the
// view box's units
export const pieceOf = (el, [x, y, w, h], inner) => ({
  box: el.getBoundingClientRect(),
  svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w * 4}" height="${h * 4}" color="white" font-family="system-ui, sans-serif">${inner}</svg>`,
});

async function paste(g, scale, { box, svg }) {
  if (!box.width) return; // hidden
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await img.decode();
  g.drawImage(img, box.x * scale, box.y * scale, box.width * scale, box.height * scale);
}

// canvas: the scene over the whole page, just drawn, its picture still there:
// copied at once; a PNG to come
export async function develop(canvas, pieces = [], credit = '') {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const g = copy.getContext('2d'), size = Math.round(Math.min(copy.width, copy.height) / 28);
  g.fillStyle = SPACE;
  g.fillRect(0, 0, copy.width, copy.height);
  g.drawImage(canvas, 0, 0);
  for (const piece of pieces) await paste(g, canvas.width / canvas.clientWidth, piece);
  g.font = `800 ${size}px system-ui, sans-serif`;
  g.textAlign = 'right';
  g.shadowColor = 'rgb(2 6 23 / 0.6)';
  g.shadowBlur = size / 3;
  g.fillStyle = 'white';
  g.fillText(NAME, copy.width - size, copy.height - size);
  g.font = `500 ${size * 0.5}px system-ui, sans-serif`;
  g.textAlign = 'left';
  g.fillText(credit, size / 2, copy.height - size / 2);
  return new Promise((resolve) => { copy.toBlob(resolve, 'image/png'); });
}

export async function keep(blob) {
  const file = new File([blob], nameAt(new Date()), { type: blob.type });
  if (matchMedia('(pointer: coarse)').matches && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return; // changed their mind
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); }, 10000);
}
