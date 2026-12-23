import Image from 'next/image';
import Link from 'next/link';

export function Logo() {
  return (
    <Link
      href="/"
      className="inline-flex shrink-0 items-center rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-[#17445c] focus-visible:ring-offset-4"
      aria-label="V.O. Chidambaranar Port Authority home"
    >
      <Image
        src="/images/logo.jpg"
        alt="V.O. Chidambaranar Port Authority official logo"
        width={604}
        height={322}
        priority
        className="h-auto w-[115px] object-contain sm:w-[130px] lg:w-[145px]"
      />
    </Link>
  );
}