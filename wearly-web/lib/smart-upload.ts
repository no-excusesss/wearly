import { prepareImage } from './prepare-image';
import type { ClothingCategory } from './types';
const palette: Array<[string, number, number, number]> = [
  ['Black', 25, 25, 25],
  ['White', 245, 245, 240],
  ['Grey', 135, 135, 135],
  ['Cream', 225, 213, 185],
  ['Brown', 115, 75, 45],
  ['Navy', 30, 45, 80],
  ['Blue', 65, 115, 180],
  ['Green', 60, 110, 65],
  ['Red', 180, 45, 45],
  ['Pink', 220, 135, 160],
  ['Purple', 125, 75, 150],
  ['Yellow', 225, 195, 55],
  ['Orange', 220, 125, 40],
];
export function filenameMetadata(filename: string) {
  const name = filename
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100);
  const text = name.toLowerCase();
  const category: ClothingCategory =
    /shoe|sneaker|jordan|boot|loafer|dunk|trainer|sandal/.test(text)
      ? 'shoes'
      : /jacket|coat|blazer|cardigan|bomber/.test(text)
        ? 'jacket'
        : /dress|jumpsuit|gown/.test(text)
          ? 'dress'
          : /trouser|pant|jean|short|skirt|jogger|chino/.test(text)
            ? 'bottom'
            : /bag|hat|belt|watch|scarf|necklace|sunglass|clutch/.test(text)
              ? 'accessory'
              : 'top';
  const color = palette.find(([label]) =>
    new RegExp(`\\b${label}\\b`, 'i').test(text),
  )?.[0];
  return {
    name: name || 'New piece',
    category,
    color,
    style: /sport|gym|athletic|training/.test(text)
      ? 'Sporty'
      : /formal|oxford|suit/.test(text)
        ? 'Formal'
        : 'Casual',
  };
}
export async function analyseUpload(file: File, removeBackground: boolean) {
  const uri = await prepareImage(file, 640);
  const source = new Image();
  source.src = uri;
  await source.decode();
  const canvas = document.createElement('canvas');
  canvas.width = source.width;
  canvas.height = source.height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Image processing is unavailable.');
  ctx.drawImage(source, 0, 0);
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const data = image.data;
  const width = canvas.width,
    height = canvas.height;
  const corners = [0, width - 1, (height - 1) * width, width * height - 1].map(
    (i) => [data[i * 4], data[i * 4 + 1], data[i * 4 + 2]],
  );
  const background = corners[0];
  const close = (rgb: number[], tolerance: number) =>
    rgb.every(
      (value, channel) => Math.abs(value - background[channel]) < tolerance,
    );
  const plain =
    corners.every((rgb) => close(rgb, 24)) &&
    Math.max(...background) - Math.min(...background) < 30 &&
    background[0] > 170;
  let removed = false;
  if (removeBackground && plain) {
    const visited = new Uint8Array(width * height);
    const queue = new Uint32Array(width * height);
    let head = 0,
      tail = 0;
    const enqueue = (pixel: number) => {
      if (pixel < 0 || pixel >= visited.length || visited[pixel]) return;
      visited[pixel] = 1;
      if (
        close([data[pixel * 4], data[pixel * 4 + 1], data[pixel * 4 + 2]], 30)
      )
        queue[tail++] = pixel;
    };
    for (let x = 0; x < width; x++) {
      enqueue(x);
      enqueue((height - 1) * width + x);
    }
    for (let y = 0; y < height; y++) {
      enqueue(y * width);
      enqueue(y * width + width - 1);
    }
    while (head < tail) {
      const pixel = queue[head++];
      data[pixel * 4 + 3] = 0;
      if (pixel % width) enqueue(pixel - 1);
      if (pixel % width < width - 1) enqueue(pixel + 1);
      enqueue(pixel - width);
      enqueue(pixel + width);
    }
    removed = tail > width * height * 0.03 && tail < width * height * 0.85;
    if (removed) ctx.putImageData(image, 0, 0);
  }
  const counts = new Map<string, number>();
  for (let y = Math.floor(height * 0.2); y < height * 0.8; y += 4)
    for (let x = Math.floor(width * 0.2); x < width * 0.8; x += 4) {
      const i = (y * width + x) * 4;
      if (data[i + 3] < 128) continue;
      if (plain && close([data[i], data[i + 1], data[i + 2]], 30)) continue;
      const ranked = palette
        .map(([name, r, g, b]) => ({
          name,
          distance:
            (r - data[i]) ** 2 +
            (g - data[i + 1]) ** 2 +
            (b - data[i + 2]) ** 2,
        }))
        .sort((a, b) => a.distance - b.distance);
      const color = ranked[0].name;
      counts.set(color, (counts.get(color) ?? 0) + 1);
    }
  const metadata = filenameMetadata(file.name);
  const bytes = await crypto.subtle.digest('SHA-256', await file.arrayBuffer());
  return {
    ...metadata,
    color:
      metadata.color ??
      [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ??
      'Unknown',
    imageUri: removed ? canvas.toDataURL('image/png') : uri,
    removed,
    fingerprint: Array.from(new Uint8Array(bytes))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join(''),
  };
}
