'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { copy } from '@/lib/copy';
import { listedPieces, useSaving, useStore } from '@/lib/storage';

/** "Your writing" in the header, once the student has pieces. */
export function SiteNav() {
  const store = useStore();
  const pathname = usePathname();
  if (!store || listedPieces(store).length === 0) return null;
  return (
    <nav aria-label="Main">
      <Link href="/" className="font-bold" aria-current={pathname === '/' ? 'page' : undefined}>
        {copy.yourWriting}
      </Link>
    </nav>
  );
}

/** Shown when the browser won't save (D4). The page keeps working for this visit. */
export function StorageNotice() {
  const saving = useSaving();
  if (saving) return null;
  return <p className="message message--alert mb-8">{copy.storageNotWorking}</p>;
}
