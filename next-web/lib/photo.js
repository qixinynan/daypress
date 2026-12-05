const DATA = /^data:image\/(jpeg|png|webp);base64,[a-zA-Z0-9+/=]+$/;
export function isPhoto(value) { return typeof value === 'string' && value.length <= 800000 && DATA.test(value); }

export async function compressPhoto(file) {
  if (!file.type || !/^image\/(jpeg|png|webp|avif|gif|heic|heif)$/i.test(file.type)) throw new Error('请选择 JPEG、PNG、WebP 等图片，不支持 SVG。');
  if (file.size > 20 * 1024 * 1024) throw new Error('照片最大 20 MB，请先缩小图片。');
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    try { await image.decode(); }
    catch { throw new Error('此浏览器打不开这张照片。可以试试转换成 JPEG 或 PNG。'); }
    if (!image.naturalWidth || !image.naturalHeight) throw new Error('图片宽高无效。');
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) throw new Error('当前浏览器无法处理照片。');
    for (const [max, quality] of [[1080, 0.78], [780, 0.72], [520, 0.67], [380, 0.61]]) {
      const scale = Math.min(1, max / Math.max(image.naturalWidth, image.naturalHeight));
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      const data = canvas.toDataURL('image/jpeg', quality);
      if (data.length <= 155000 && isPhoto(data)) return data;
    }
    throw new Error('照片压缩后仍太大，请换一张。');
  } finally { URL.revokeObjectURL(url); }
}
