'use client';

/**
 * Clip tự chạy trên thẻ mẫu (chủ shop 17/12/2026): khách lướt tới thì phát từ
 * đầu, tắt tiếng, lặp lại; lướt qua thì dừng. File mp4 do shop up bên app (Vercel
 * Blob). `preload="none"` + mờ sẵn: chưa phát được thì khách vẫn thấy ảnh, và
 * clip chỉ tải khi thẻ vào màn hình (đỡ tốn dung lượng của khách lẫn phí tải).
 */

import { useEffect, useRef, useState } from 'react';

export function ClipTuChay({ src }: { src: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [dangChay, setDangChay] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Khách bật "giảm chuyển động" thì giữ nguyên ảnh.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    el.muted = true; // React không luôn gắn thuộc tính này; thiếu là bị chặn tự phát.
    const xem = new IntersectionObserver(
      ([muc]) => {
        if (muc.isIntersecting) {
          el.currentTime = 0; // Vào màn hình lần nào cũng chạy từ đầu.
          // Trình duyệt chặn tự phát (vd tiết kiệm pin) thì vẫn còn ảnh.
          el.play().catch(() => {});
        } else el.pause();
      },
      { threshold: 0.6 },
    );
    xem.observe(el);
    return () => xem.disconnect();
  }, [src]);

  return (
    <video
      ref={ref}
      src={src}
      muted
      loop
      playsInline
      preload="none"
      aria-hidden
      onPlaying={() => setDangChay(true)}
      className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
        dangChay ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
}
