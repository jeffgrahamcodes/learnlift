'use client';

import { motion } from 'framer-motion';
import { useSyncExternalStore } from 'react';
import { copy } from '@/lib/copy';
import type { Feedback } from '@/lib/storage';

const REDUCE = '(prefers-reduced-motion: reduce)';

// Read on each render rather than cached once per page, so a change in the device setting
// (and each test) is picked up
function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(REDUCE);
      query.addEventListener?.('change', onChange);
      return () => query.removeEventListener?.('change', onChange);
    },
    () => window.matchMedia(REDUCE).matches,
    () => false,
  );
}

/** The three labeled parts, always in this order (F1). When feedback has just arrived they
 *  fade in and rise 8px, 200ms each and 120ms apart, once; with reduced motion they appear
 *  at once (A7). */
export default function FeedbackParts({
  feedback,
  animate = false,
}: {
  feedback: Feedback;
  animate?: boolean;
}) {
  const reduce = usePrefersReducedMotion();
  const play = animate && !reduce;
  const part = (index: number) => ({
    initial: play ? { opacity: 0, y: 8 } : false,
    animate: { opacity: 1, y: 0 },
    transition: { duration: 0.2, delay: index * 0.12, ease: 'easeOut' as const },
  });

  return (
    <div className="space-y-5" data-testid="feedback">
      <motion.div className="part part--working" {...part(0)}>
        <h3 className="part-label">{copy.whatsWorking}</h3>
        <ul className="strengths space-y-2.5">
          {feedback.whatsWorking.map((strength, i) => (
            <li key={i}>
              <q>{strength.quote}</q> {strength.why}
            </li>
          ))}
        </ul>
      </motion.div>
      <motion.div className="part part--fix" {...part(1)}>
        <h3 className="part-label">{copy.oneThingToFix}</h3>
        <p>{feedback.oneThingToFix}</p>
      </motion.div>
      <motion.div className="part part--next" {...part(2)}>
        <h3 className="part-label">{copy.aNextStep}</h3>
        <p>{feedback.nextStep}</p>
      </motion.div>
    </div>
  );
}
