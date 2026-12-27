// A photo of the flight: the scene's picture with the name in a corner,
// shared from a phone or tablet, saved as a file elsewhere.
const SPACE = '#020617'; // behind the scene, calibrating: App.vue's bg-slate-950
const NAME = 'Meshmass Egret';

const two = (n) => String(n).padStart(2, '0');
export const nameAt = (d) => `egret-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}.png`;

// canvas: just drawn, its picture still there. Copied at once; a PNG to come
export function develop(canvas) {
  const copy = document.createElement('canvas');
  copy.width = canvas.width;
  copy.height = canvas.height;
  const g = copy.getContext('2d'), size = Math.round(Math.min(copy.width, copy.height) / 28);
  g.fillStyle = SPACE;
  g.fillRect(0, 0, copy.width, copy.height);
  g.drawImage(canvas, 0, 0);
  g.font = `800 ${size}px system-ui, sans-serif`;
  g.textAlign = 'right';
  g.shadowColor = 'rgb(2 6 23 / 0.6)';
  g.shadowBlur = size / 3;
  g.fillStyle = 'white';
  g.fillText(NAME, copy.width - size, copy.height - size);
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
