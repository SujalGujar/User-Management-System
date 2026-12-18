import React, { useState, useCallback, useRef, useEffect } from 'react';
import Cropper, { type Area } from 'react-easy-crop';
import { supabase } from '../lib/supabase';

interface AvatarCropperProps {
  userId: string;
  currentUrl?: string;
  onUploaded: (publicUrl: string) => void;
}

async function getCroppedBlob(imageSrc: string, pixelCrop: Area): Promise<Blob> {
  const image = new Image();
  image.src = imageSrc;
  await new Promise((resolve) => {
    image.onload = resolve;
  });

  const canvas = document.createElement('canvas');
  canvas.width = pixelCrop.width;
  canvas.height = pixelCrop.height;
  const ctx = canvas.getContext('2d')!;

  ctx.drawImage(
    image,
    pixelCrop.x,
    pixelCrop.y,
    pixelCrop.width,
    pixelCrop.height,
    0,
    0,
    pixelCrop.width,
    pixelCrop.height
  );

  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Canvas crop failed'))),
      'image/webp',
      0.85
    );
  });
}

export const AvatarCropper: React.FC<AvatarCropperProps> = ({
  userId,
  currentUrl,
  onUploaded,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>(currentUrl ?? '');
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [uploading, setUploading] = useState(false);
  const [sizeError, setSizeError] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      if (imageSrc?.startsWith('blob:')) {
        URL.revokeObjectURL(imageSrc);
      }
    };
  }, [imageSrc]);

  const onSelectFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    setSizeError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setSizeError('Only image files are allowed.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (file.size > 500 * 1024) {
      setSizeError('Image must be under 500 KB.');
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }
    if (imageSrc?.startsWith('blob:')) {
      URL.revokeObjectURL(imageSrc);
    }
    setImageSrc(URL.createObjectURL(file));
  };

  const onCropComplete = useCallback((_: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const handleUpload = async () => {
    if (!imageSrc || !croppedAreaPixels) return;
    setUploading(true);
    try {
      const blob = await getCroppedBlob(imageSrc, croppedAreaPixels);
      const filePath = `${userId}/avatar-${Date.now()}.webp`;

      const { error } = await supabase.storage
        .from('avatars')
        .upload(filePath, blob, { contentType: 'image/webp', upsert: true });

      if (error) throw error;

      const { data } = supabase.storage.from('avatars').getPublicUrl(filePath);
      setPreviewUrl(data.publicUrl);
      onUploaded(data.publicUrl);
      setImageSrc(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      console.error('Avatar upload error:', err);
      alert('Failed to upload avatar. Ensure the "avatars" bucket is Public in Supabase Storage.');
    } finally {
      setUploading(false);
    }
  };

  const handleCancelUploaded = () => {
    setPreviewUrl('');
    onUploaded('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  return (
    <div className="mb-5 space-y-3">
      <div className="flex items-center gap-4">
        {previewUrl ? (
          <div className="relative">
            <img
              src={previewUrl}
              alt="Avatar preview"
              className="h-16 w-16 rounded-full border border-slate-200 object-cover"
            />
            <button
              type="button"
              onClick={handleCancelUploaded}
              title="Remove uploaded image"
              className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-rose-600 text-xs text-white hover:bg-rose-700"
            >
              ✕
            </button>
          </div>
        ) : (
          <div className="flex h-16 w-16 items-center justify-center rounded-full border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
            No Avatar
          </div>
        )}

        <div className="flex flex-col gap-1">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={onSelectFile}
            className="text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-indigo-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-indigo-700 hover:file:bg-indigo-100"
          />
          <span className="text-[11px] text-slate-400">Max 1 image, under 500 KB</span>
          {sizeError && <span className="text-xs text-rose-600">{sizeError}</span>}
        </div>
      </div>

      {imageSrc && (
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
          <div className="relative h-64 w-64 overflow-hidden rounded-lg bg-slate-900">
            <Cropper
              image={imageSrc}
              crop={crop}
              zoom={zoom}
              aspect={1}
              cropShape="round"
              onCropChange={setCrop}
              onZoomChange={setZoom}
              onCropComplete={onCropComplete}
            />
          </div>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={handleUpload}
              disabled={uploading}
              className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {uploading ? 'Uploading...' : 'Crop & Upload'}
            </button>
            <button
              type="button"
              onClick={() => {
                setImageSrc(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
