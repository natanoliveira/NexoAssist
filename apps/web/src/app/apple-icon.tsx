import { ImageResponse } from 'next/og';
import { markSvg } from '@/components/brand/nexo-mark';

export const size = { width: 180, height: 180 };
export const contentType = 'image/png';

export default function AppleIcon() {
  const src = `data:image/svg+xml,${encodeURIComponent(markSvg('#ffffff', '#0285f7', 120))}`;
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#1b2431' }}>
        <img src={src} width={120} height={120} alt="" />
      </div>
    ),
    size,
  );
}
