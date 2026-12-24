
import Image from 'next/image';

export function Logo() {
  return (
    <div className="flex w-full items-center justify-between gap-3">
      {/* Left group */}
      <div className="flex shrink-0 items-center gap-2 sm:gap-3">
        
        <Image
          src="/images/logo.jpg"
          alt="V.O. Chidambaranar Port Authority official multilingual logo"
          width={504}
          height={222}
          priority
          className="h-auto w-[105px] object-contain sm:w-[125px] lg:w-[145px]"
        />
      </div>

      
    </div>
  );
}