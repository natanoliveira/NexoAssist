import type { Metadata } from 'next';
import { IBM_Plex_Mono, Instrument_Sans, Space_Grotesk } from 'next/font/google';
import type { ReactNode } from 'react';
import { TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import './globals.css';

const ui = Instrument_Sans({ subsets: ['latin'], variable: '--font-ui' });
const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display' });
const data = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '500'], variable: '--font-data' });

export const metadata: Metadata = {
  title: 'Nexo Assist',
  description: 'Service desk de TI da Nexo',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="pt-BR" className={cn(ui.variable, display.variable, data.variable)}>
      {/* Extensões do navegador (ex.: ColorZilla) injetam atributos no body antes da hidratação. */}
      <body suppressHydrationWarning>
        <TooltipProvider>{children}</TooltipProvider>
      </body>
    </html>
  );
}
