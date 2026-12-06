import type { Metadata } from 'next';
import {
  Atkinson_Hyperlegible_Mono,
  Atkinson_Hyperlegible_Next,
  Shantell_Sans,
} from 'next/font/google';
import Link from 'next/link';
import { SiteNav, StorageNotice } from '@/components/SiteChrome';
import WakeServer from '@/components/WakeServer';
import { copy } from '@/lib/copy';
import './globals.css';

const body = Atkinson_Hyperlegible_Next({ subsets: ['latin'], variable: '--font-body' });
const coachHand = Shantell_Sans({ subsets: ['latin'], variable: '--font-coach-hand' });
const counter = Atkinson_Hyperlegible_Mono({ subsets: ['latin'], variable: '--font-counter' });

export const metadata: Metadata = {
  title: 'LearnLift',
  description:
    "A writing coach for students in grades 6 through 8: what's working, one thing to fix and a next step, then revise and see your writing improve.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${body.variable} ${coachHand.variable} ${counter.variable} antialiased`}>
        <WakeServer />
        <header className="pt-7 pb-2">
          <div className="wrap flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
              <Link
                href="/"
                className="text-[26px] font-extrabold tracking-[-0.01em] text-ink no-underline"
              >
                {copy.siteName}
              </Link>
              <span className="font-coach text-[20px] font-medium">{copy.tagline}</span>
            </div>
            <SiteNav />
          </div>
        </header>
        <main className="wrap pt-10 pb-2">
          <StorageNotice />
          {children}
        </main>
        <footer className="pt-10 pb-12 text-base text-quiet">
          <div className="wrap space-y-1">
            <p>{copy.aiNote}</p>
            <p>{copy.storageNote}</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
