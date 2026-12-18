'use client';

/**
 * Clip tự chạy trên thẻ mẫu (chủ shop 17/12/2026): khách lướt tới thì phát từ
 * đầu, tắt tiếng, lặp lại; lướt qua thì dừng. File mp4 do shop up bên app (Vercel
 * Blob). `preload="none"` + mờ sẵn: chưa phát được thì khách vẫn thấy ảnh, và
 * clip chỉ tải khi thẻ vào màn hình (đỡ tốn dung lượng của khách lẫn phí tải).
 *
 * Có clip 2 (chủ shop 18/12/2026): phát hết clip 1 rồi tới clip 2, rồi quay lại
 * clip 1. Hai thẻ <video> chồng nhau thay vì đổi `src` của một thẻ: đổi `src` là
 * nháy trắng lúc tải. Clip đang hiện chỉ nhường chỗ khi clip kia đã chạy thật,
 * nên lúc chuyển khách vẫn thấy khung cuối của clip trước. Clip 2 bắt đầu tải
 * khi clip 1 đã chạy, để lúc nối không phải chờ.
 */

import { useEffect, useRef, useState } from 'react';

export function ClipTuChay({ src, src2 }: { src: string; src2?: string | null }) {
  const nguon = src2 ? [src, src2] : [src];
  const refs = useRef<(HTMLVideoElement | null)[]>([]);
  // Clip đang phát; ref để sự kiện `ended` cũ (vd lướt qua giữa chừng) không chen vào.
  const dangPhat = useRef(0);
  // Clip đang hiện; `null` = chưa clip nào chạy, khách thấy ảnh.
  const [hien, setHien] = useState<number | null>(null);
  const coHai = nguon.length > 1;

  function phat(i: number) {
    const el = refs.current[i];
    if (!el) return;
    dangPhat.current = i;
    el.currentTime = 0;
    // Trình duyệt chặn tự phát (vd tiết kiệm pin) thì vẫn còn ảnh.
    el.play().catch(() => {});
  }

  useEffect(() => {
    const ds = refs.current.filter((v): v is HTMLVideoElement => Boolean(v));
    const dau = ds[0];
    if (!dau) return;
    // Khách bật "giảm chuyển động" thì giữ nguyên ảnh.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // React không luôn gắn thuộc tính này; thiếu là bị chặn tự phát.
    for (const v of ds) v.muted = true;
    const xem = new IntersectionObserver(
      ([muc]) => {
        if (muc.isIntersecting) {
          // Vào màn hình lần nào cũng chạy từ đầu clip 1.
          for (const v of ds) if (v !== dau) v.pause();
          phat(0);
        } else for (const v of ds) v.pause();
      },
      { threshold: 0.6 },
    );
    xem.observe(dau);
    return () => xem.disconnect();
  }, [src, src2]);

  return (
    <>
      {nguon.map((s, i) => (
        <video
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          src={s}
          muted
          loop={!coHai}
          playsInline
          preload="none"
          aria-hidden
          onPlaying={() => {
            if (dangPhat.current !== i) return;
            setHien(i);
            // Clip 1 đã chạy: tải sẵn clip 2.
            const sau = refs.current[i + 1];
            if (sau && sau.preload === 'none') sau.preload = 'auto';
          }}
          onEnded={() => {
            if (dangPhat.current !== i) return;
            phat((i + 1) % nguon.length);
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-500 ${
            hien === i ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
    </>
  );
}
