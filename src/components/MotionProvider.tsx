'use client';

import { LazyMotion } from 'framer-motion';

const loadFeatures = () => import('@/lib/motionFeatures').then((mod) => mod.default);

/**
 * Wraps the app in LazyMotion so components use the lightweight `m` component
 * and the animation features are fetched asynchronously after first paint.
 * `strict` throws in dev if a full `motion` component sneaks back in.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      {children}
    </LazyMotion>
  );
}
