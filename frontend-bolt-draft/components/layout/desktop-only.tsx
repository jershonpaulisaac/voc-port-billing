
'use client';

import { useEffect, useState } from 'react';
import { Monitor } from 'lucide-react';

export function DesktopOnly({ children }: { children: React.ReactNode }) {
  const [isMobile, setIsMobile] = useState(false);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    const mediaQuery = window.matchMedia('(max-width: 767px)');

    const checkScreen = () => {
      setIsMobile(mediaQuery.matches);
      setChecked(true);
    };

    checkScreen();
    mediaQuery.addEventListener('change', checkScreen);

    return () => mediaQuery.removeEventListener('change', checkScreen);
  }, []);

  if (!checked) {
    return <div className="min-h-screen bg-white" />;
  }

  if (isMobile) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#0c2133] px-6 py-12 text-white">
        <section className="w-full max-w-md border border-white/15 bg-white/[0.06] p-8 text-center shadow-xl">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-white/10">
            <Monitor className="h-8 w-8 text-teal-200" />
          </div>

          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-teal-200">
            VOC Port Authority
          </p>

          <h1 className="text-2xl font-semibold tracking-tight">
            Desktop access required
          </h1>

          <p className="mt-4 text-sm leading-7 text-slate-300">
            This system is designed for desktop and laptop use.
            Please open this website on a computer to continue.
          </p>
        </section>
      </main>
    );
  }

  return <>{children}</>;
}
