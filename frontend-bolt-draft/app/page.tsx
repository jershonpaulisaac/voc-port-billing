
import Image from 'next/image';
import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { Logo } from '@/components/branding/logo';

export default function LandingPage() {
  return (
    <div className="relative isolate flex min-h-screen flex-col overflow-hidden bg-[#0c2133] text-white">

      {/* Background photograph */}
      <div className="absolute inset-0 -z-20 overflow-hidden" aria-hidden="true">
        <Image
          src="/images/voc-port-terminal.jpg"
          alt=""
          fill
          priority
          sizes="100vw"
          className="scale-105 object-cover object-[58%_center] blur-[3px] brightness-[0.78] saturate-[0.78]"
        />
      </div>

      {/* Navy photographic overlay */}
      <div
        className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(7,23,38,0.91)_0%,rgba(7,23,38,0.79)_48%,rgba(7,23,38,0.57)_100%)]"
        aria-hidden="true"
      />

      <div
        className="absolute inset-0 -z-10 bg-gradient-to-t from-[#071726]/65 via-transparent to-[#071726]/15"
        aria-hidden="true"
      />

      {/* Subtle film grain */}
      <div className="landing-grain" aria-hidden="true" />

      {/* White institutional header */}
{/* White institutional header */}

<header className="relative z-10 w-full border-b border-slate-200 bg-white">
  <div className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 px-3 py-2 sm:gap-5 sm:px-6 lg:px-10">
    {/* Left: Emblem of India and VOC Port logo */}
<div className="flex shrink-0 items-center gap-2 sm:gap-3">
  <Image
    src="/images/Emblem_of_India.svg"
    alt="Emblem of India"
    width={55}
    height={65}
    className="h-9 w-auto object-contain sm:h-12"
  />

  <Logo />
</div>

    {/* Centre: System title */}
    <div className="min-w-0 text-center">
      <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[#19364b] sm:text-sm sm:tracking-[0.16em]">
        Invoice Management System
      </p>
      <p className="mt-1 text-[8px] font-medium tracking-wide text-slate-500 sm:text-[10px]">
        V.O. Chidambaranar Port Authority
      </p>
    </div>

    {/* Right: Government initiative logos */}
    <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-4">
      <Image
        src="/images/swatchbharath.png"
        alt="Swachh Bharat"
        width={60}
        height={60}
        className="h-8 w-8 object-contain sm:h-11 sm:w-11"
      />
      <Image
        src="/images/sagarmala.jpg"
        alt="Sagarmala"
        width={100}
        height={60}
        className="h-8 w-14 object-contain sm:h-11 sm:w-20"
      />
    </div>
  </div>
</header>


      {/* Main content */}
      <main className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 items-center px-5 py-14 sm:px-8 sm:py-20 lg:px-12">
        <div className="grid w-full items-center gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(340px,440px)] lg:gap-20">

          <section
            className="landing-enter max-w-2xl"
            aria-labelledby="welcome-heading"
          >
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.24em] text-teal-200 sm:text-sm">
              V.O.Chidambaranar Port Authority
            </p>

            <h1
              id="welcome-heading"
              className="max-w-xl text-4xl font-semibold leading-[1.12] tracking-tight sm:text-5xl lg:text-6xl"
            >
              Billing tracking made Easy.
            </h1>

            <p className="mt-6 max-w-lg text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">
              A centralised workspace for invoice registration, processing and tracking.
            </p>
          </section>

          <section
            className="landing-enter landing-enter-delayed"
            aria-label="Choose your access"
          >
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.2em] text-white/65">
              Choose your access
            </p>

            <div className="divide-y divide-white/15 border-y border-white/20">
              <Link
                href="/login"
                className="group flex min-h-[112px] items-center justify-between gap-5 py-5 outline-none transition-colors hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-200 active:bg-white/10 sm:px-4"
              >
                <span>
                  <span className="block text-sm font-semibold uppercase tracking-[0.13em] text-white">
                    Staff access
                  </span>
                  <span className="mt-2 block text-sm text-slate-300">
                    For authorised port employees
                  </span>
                </span>

                <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/25 text-teal-200 transition-all group-hover:translate-x-1 group-hover:border-teal-200 group-hover:bg-teal-200 group-hover:text-[#102b3c]">
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </span>
              </Link>

              <Link
                href="/vendor/login"
                className="group flex min-h-[112px] items-center justify-between gap-5 py-5 outline-none transition-colors hover:bg-white/[0.06] focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-teal-200 active:bg-white/10 sm:px-4"
              >
                <span>
                  <span className="block text-sm font-semibold uppercase tracking-[0.13em] text-white">
                    Vendor access
                  </span>
                  <span
                    id="vendor-access-note"
                    className="mt-2 block max-w-xs text-sm leading-6 text-slate-300"
                  >
                    For registered vendors
                  </span>
                </span>

                <span className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/25 text-teal-200 transition-all group-hover:translate-x-1 group-hover:border-teal-200 group-hover:bg-teal-200 group-hover:text-[#102b3c]">
                  <ArrowUpRight className="h-5 w-5" aria-hidden="true" />
                </span>
              </Link>
            </div>

            <p className="mt-4 text-xs leading-5 text-white/60">
              This can be accessed by only the registered users.
            </p>
          </section>
        </div>
      </main>

      {/* Footer */}
      <footer className="relative z-10 mx-auto flex w-full max-w-7xl flex-col gap-3 border-t border-white/15 px-5 py-5 text-xs text-white/70 sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
        <p>V.O. Chidambaranar Port Authority</p>
        <p className="text-white/55">Designed &amp; Developed by Jershon</p>
      </footer>
    </div>
  );
}
