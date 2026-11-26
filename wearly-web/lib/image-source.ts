// Raster data URLs, repository assets, or explicitly supplied remote photos.
export const isImageSource = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^(\/(?!\/)|https?:\/\/|data:image\/(jpeg|png|webp);base64,)/i.test(value);
