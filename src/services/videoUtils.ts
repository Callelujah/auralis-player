export async function extractVideoMetadataAndThumbnail(file: File): Promise<{
  duration: number;
  width: number;
  height: number;
  thumbnail?: string;
}> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    video.preload = 'metadata';
    video.muted = true;
    video.playsInline = true;

    let finished = false;
    const finish = (res: { duration: number; width: number; height: number; thumbnail?: string }) => {
      if (finished) return;
      finished = true;
      window.clearTimeout(timer);
      video.src = '';
      URL.revokeObjectURL(url);
      resolve(res);
    };

    const timer = window.setTimeout(() => {
      finish({ duration: video.duration || 0, width: video.videoWidth || 0, height: video.videoHeight || 0 });
    }, 5500);

    video.onerror = () => finish({ duration: 0, width: 0, height: 0 });

    video.onloadedmetadata = () => {
      const target = Math.min(Math.max(video.duration * 0.15, 0.5), 10);
      if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = target;
      } else {
        finish({ duration: 0, width: video.videoWidth || 0, height: video.videoHeight || 0 });
      }
    };

    video.onseeked = () => {
      try {
        const w = video.videoWidth || 320;
        const h = video.videoHeight || 180;
        const scale = Math.min(1, 480 / Math.max(w, h, 1));
        const cw = Math.max(1, Math.round(w * scale));
        const ch = Math.max(1, Math.round(h * scale));
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, cw, ch);
          const thumbnail = canvas.toDataURL('image/jpeg', 0.78);
          finish({ duration: video.duration || 0, width: w, height: h, thumbnail });
          return;
        }
      } catch {
        // ignore CORS/canvas error
      }
      finish({ duration: video.duration || 0, width: video.videoWidth || 0, height: video.videoHeight || 0 });
    };

    video.src = url;
  });
}
