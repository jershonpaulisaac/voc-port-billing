
import './globals.css';
import type { Metadata } from 'next';
import localFont from 'next/font/local';
import { Toaster } from '@/components/ui/sonner';
import { DesktopOnly } from '@/components/layout/desktop-only';

const ibmPlexSans = localFont({
  src: [
    { path: '../public/fonts/ibm-plex-sans-regular.ttf', weight: '400', style: 'normal' },
    { path: '../public/fonts/ibm-plex-sans-medium.ttf', weight: '500', style: 'normal' },
    { path: '../public/fonts/ibm-plex-sans-semibold.ttf', weight: '600', style: 'normal' },
  ],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'VOC Port Authority | Invoice Tracking',
  description: 'A centralised workspace for invoice registration, processing and tracking.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="h-full">
      <body className={`${ibmPlexSans.className} min-h-full antialiased`}>
        <DesktopOnly>
          {children}
        </DesktopOnly>
        <Toaster richColors position="top-right" />
      </body>
    </html>
  );
}
