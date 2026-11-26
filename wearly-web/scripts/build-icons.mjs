// Rasterize the repository's vector mark for PWA compatibility.
import sharp from 'sharp';
for (const size of [192, 512])
  await sharp('public/brand/wearly-mark.svg')
    .resize(size, size)
    .png()
    .toFile(`public/brand/wearly-icon-${size}.png`);
console.log('PWA icons generated from the existing Wearly SVG mark.');
