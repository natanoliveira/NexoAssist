import { ImageResponse } from 'next/og';
import { markSvg } from '@/components/brand/nexo-mark';

export const alt = 'Nexo Assist · service desk de TI resolvido na conversa';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const svg = (first: string, second: string, px: number) => `data:image/svg+xml,${encodeURIComponent(markSvg(first, second, px))}`;

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: '#1b2431', color: '#fff', padding: '72px 80px', position: 'relative' }}>
        <img src={svg('#ffffff', '#ffffff', 620)} width={620} height={620} alt="" style={{ position: 'absolute', right: -90, bottom: -150, opacity: 0.1 }} />
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, fontSize: 44, fontWeight: 700, letterSpacing: -1 }}>
          <img src={svg('#ffffff', '#0285f7', 64)} width={64} height={64} alt="" />
          <span>nexo</span><span style={{ color: '#8a94a3' }}>assist</span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div style={{ fontSize: 64, fontWeight: 700, letterSpacing: -2, lineHeight: 1.1, maxWidth: 820 }}>Seu service desk de TI, resolvido na conversa.</div>
          <div style={{ fontSize: 28, color: '#a9b2c0' }}>Dúvidas, chamados e analistas em um só lugar · Natan Sousa Tech</div>
        </div>
      </div>
    ),
    size,
  );
}
