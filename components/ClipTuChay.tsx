'use client';

/**
 * Clip tự chạy trên thẻ mẫu (chủ shop 17/12/2026): khách lướt tới thì phát từ
 * đầu, tắt tiếng, lặp lại; lướt qua thì dừng. File mp4 do shop up bên app (Vercel
 * Blob). `preload="none"` + mờ sẵn: chưa phát được thì khách vẫn thấy ảnh, và
 * clip chỉ tải khi thẻ vào màn hình (đỡ tốn dung lượng của khách lẫn phí tải).
 *
 * Có clip 2 (chủ shop 18/12/2026): clip 1 -> clip 2 -> clip 1… Hai thẻ <video>
 * chồng nhau thay vì đổi `src` của một thẻ: đổi `src` là nháy trắng lúc tải.
 * Clip 2 bắt đầu tải khi clip 1 đã chạy, để lúc nối không phải chờ.
 *
 * Chuyển cảnh (chủ shop 19/12/2026): clip sau bắt đầu chạy khi clip trước còn
 * `CHONG` giây, rồi hiện dần lên TRÊN clip trước (thu nhẹ từ 1.04 về 1) trong
 * lúc cả hai cùng chạy — không có khung đứng hình. Clip trước giữ nguyên độ rõ
 * bên dưới tới khi clip sau rõ hẳn, nên giữa chừng không lộ ảnh tĩnh phía sau.
 */

import { useEffect, useRef, useState } from 'react';

/** Giây chồng 2 clip lúc chuyển; khớp `duration-700` bên dưới (+ dư cho `timeupdate` ~4 lần/giây). */
const CHONG = 0.9;
const CHUYEN_MS = 700;

export function ClipTuChay({ src, src2 }: { src: string; src2?: string | null }) {
  const nguon = src2 ? [src, src2] : [src];
  const refs = useRef<(HTMLVideoElement | null)[]>([]);
  // Clip đang phát; ref để sự kiện của clip cũ (vd lướt qua giữa chừng) không chen vào.
  const dangPhat = useRef(0);
  // Clip đang hiện trên cùng; `null` = chưa clip nào chạy, khách thấy ảnh.
  const [hien, setHien] = useState<number | null>(null);
  const hienRef = useRef<number | null>(null);
  // Clip vừa nhường chỗ: vẫn rõ, nằm dưới, tới khi clip mới hiện hẳn.
  const [truoc, setTruoc] = useState<number | null>(null);
  const hen = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const coHai = nguon.length > 1;

  function phat(i: number) {
    const el = refs.current[i];
    if (!el) return;
    dangPhat.current = i;
    el.currentTime = 0;
    // Trình duyệt chặn tự phát (vd tiết kiệm pin) thì vẫn còn ảnh/clip trước.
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
    return () => {
      xem.disconnect();
      clearTimeout(hen.current);
    };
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
            const cu = hienRef.current;
            if (cu !== null && cu !== i) {
              setTruoc(cu);
              clearTimeout(hen.current);
              hen.current = setTimeout(() => setTruoc(null), CHUYEN_MS);
            }
            hienRef.current = i;
            setHien(i);
            // Clip 1 đã chạy: tải sẵn clip 2.
            const sau = refs.current[i + 1];
            if (sau && sau.preload === 'none') sau.preload = 'auto';
          }}
          onTimeUpdate={(e) => {
            const v = e.currentTarget;
            if (!coHai || dangPhat.current !== i || !v.duration) return;
            // Còn CHONG giây thì cho clip sau chạy để 2 clip hoà vào nhau.
            if (v.duration - v.currentTime <= CHONG) phat((i + 1) % nguon.length);
          }}
          onEnded={() => {
            // Lưới an toàn: clip ngắn quá hoặc `timeupdate` không kịp bắn.
            if (dangPhat.current === i) phat((i + 1) % nguon.length);
          }}
          className={`absolute inset-0 h-full w-full object-cover transition-[opacity,transform] duration-700 ease-out ${
            hien === i
              ? 'z-[1] scale-100 opacity-100'
              : truoc === i
                ? 'z-0 scale-100 opacity-100'
                : 'z-0 scale-[1.04] opacity-0'
          }`}
        />
      ))}
    </>
  );
}
