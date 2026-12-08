'use client';

import { useEffect, useState } from 'react';
import { siteConfig } from '@/lib/site-config';

const phut = (hhmm: string) => {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
};

/** "2 giờ 5 phút", "40 phút". */
function khoang(n: number): string {
  const h = Math.floor(n / 60);
  const m = n % 60;
  if (h === 0) return `${m} phút`;
  return m === 0 ? `${h} giờ` : `${h} giờ ${m} phút`;
}

/** Thứ trong tuần (0 = Chủ nhật) và phút trong ngày theo giờ Việt Nam, dù máy khách đặt múi giờ nào. */
function bayGioVN(): { thu: number; now: number } {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date());
  const lay = (t: string) => parts.find((p) => p.type === t)?.value ?? '0';
  return {
    thu: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(lay('weekday')),
    now: Number(lay('hour')) * 60 + Number(lay('minute')),
  };
}

/** Khung giờ của một thứ: cuối tuần mở sớm hơn ngày thường. */
function khungGio(thu: number) {
  const { opens, closes, cuoiTuan } = siteConfig.openingHours;
  return thu === 0 || thu === 6 ? cuoiTuan : { opens, closes };
}

/** "09:30" → "9:30" khi hiện cho khách. */
const gon = (hhmm: string) => hhmm.replace(/^0/, '');

function cauTrangThai(): string {
  const { thu, now } = bayGioVN();
  const { opens, closes } = khungGio(thu);
  const mo = phut(opens);
  const dong = phut(closes);
  if (now < mo) return `Hôm nay mở cửa lúc ${gon(opens)}, còn ${khoang(mo - now)}`;
  if (now < dong) return `Đang mở cửa, đóng lúc ${closes} (còn ${khoang(dong - now)})`;
  return `Đã đóng cửa, mở lại ${gon(khungGio((thu + 1) % 7).opens)} ngày mai`;
}

/**
 * Tiệm đang mở hay đóng ngay lúc này, tính theo giờ mở cửa trong site-config.
 * Lúc render ở máy chủ (và khi chưa chạy JS) chỉ ghi khung giờ cố định, để
 * trang lưu cache không bao giờ báo sai "đang mở".
 */
export function TrangThaiMoCua({ className = '' }: { className?: string }) {
  const [cau, setCau] = useState<string | null>(null);

  useEffect(() => {
    setCau(cauTrangThai());
    const id = window.setInterval(() => setCau(cauTrangThai()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <span className={className} aria-live="polite">
      {cau ?? `Mở cửa ${siteConfig.openingHours.text}`}
    </span>
  );
}
