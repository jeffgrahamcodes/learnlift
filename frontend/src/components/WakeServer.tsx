'use client';

import { useEffect } from 'react';
import { wake } from '@/lib/api';

let woken = false;

/** Calls GET /api/health once when the page opens, so the server is awake by the time the
 *  student asks for feedback (E1). */
export default function WakeServer() {
  useEffect(() => {
    if (woken) return;
    woken = true;
    void wake();
  }, []);
  return null;
}
