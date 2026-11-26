'use client';

export function prepareImage(file: File, maxEdge = 1200) {
  return new Promise<string>((resolve, reject) => {
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      reject(new Error('Choose a JPG, PNG, or WEBP image.'));
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      reject(new Error('Choose an image smaller than 15 MB.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('We could not read that image.'));
    reader.onload = () => {
      const source = new window.Image();
      source.onerror = () => reject(new Error('That image could not be processed.'));
      source.onload = () => {
        const scale = Math.min(1, maxEdge / Math.max(source.width, source.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(source.width * scale));
        canvas.height = Math.max(1, Math.round(source.height * scale));
        const context = canvas.getContext('2d');
        if (!context) return reject(new Error('Image processing is not supported in this browser.'));
        context.fillStyle = '#f7f5ef';
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(source, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      source.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
