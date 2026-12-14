import { supabase } from '@/lib/supabase';

export async function processStudioImage(file: File): Promise<{
  previewUrl: string;
  uploadUrl: string;
}> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('تعذر قراءة الصورة من الاستوديو'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('الملف المختار ليس صورة صالحة'));
    image.src = dataUrl;
  });

  const maxSize = 900;
  let { width, height } = img;
  if (width > maxSize || height > maxSize) {
    if (width > height) {
      height = Math.round((height * maxSize) / width);
      width = maxSize;
    } else {
      width = Math.round((width * maxSize) / height);
      height = maxSize;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { previewUrl: dataUrl, uploadUrl: dataUrl };
  }

  ctx.drawImage(img, 0, 0, width, height);
  const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.8);

  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), 'image/jpeg', 0.8);
  });

  if (blob) {
    const safeName = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.jpg`;
    const filePath = `products/${safeName}`;
    const { error } = await supabase.storage
      .from('product-images')
      .upload(filePath, blob, {
        contentType: 'image/jpeg',
        upsert: false,
      });

    if (!error) {
      const { data } = supabase.storage.from('product-images').getPublicUrl(filePath);
      if (data?.publicUrl) {
        return {
          previewUrl: data.publicUrl,
          uploadUrl: data.publicUrl,
        };
      }
    }
  }

  return {
    previewUrl: compressedDataUrl,
    uploadUrl: compressedDataUrl,
  };
}
