import type { NextConfig } from 'next';
import { PHASE_PRODUCTION_BUILD } from 'next/constants';

export default function config(phase: string): NextConfig {
  if (phase === PHASE_PRODUCTION_BUILD && !process.env.NEXT_PUBLIC_API_URL) {
    throw new Error(
      'NEXT_PUBLIC_API_URL is not set. Set it to the API address before building (see frontend/.env.example).',
    );
  }
  return {
    // The e2e tests build into their own folder so they don't overwrite a running dev server's .next
    distDir: process.env.NEXT_DIST_DIR || '.next',
  };
}
