import Link from 'next/link';
import Image from 'next/image';

export function Brand({ compact = false }: { compact?: boolean }) {
  return (
    <Link className="brand" href="/" aria-label="Wearly home">
      <Image className="brand-mark" src="/brand/wearly-mark.svg" width={44} height={44} alt="" priority />
      {!compact && <span className="brand-name">wearly<span className="brand-period">.</span></span>}
    </Link>
  );
}
