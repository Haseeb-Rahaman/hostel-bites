'use client';

import React from 'react';
import Link from 'next/link';
import { Satisfy } from 'next/font/google';
import { Button } from '@/components/ui/primitives';
import styles from './not-found-pan.module.css';

const satisfy = Satisfy({
  weight: '400',
  subsets: ['latin'],
});

export function NotFoundPan({
  title = 'Item Not Found !',
  subtitle = 'Looks like this hostel room or snack stall is off the menu.',
  embedded = false,
  actionLabel,
  onAction,
}: {
  title?: string;
  subtitle?: string;
  embedded?: boolean;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <div className={`${styles.page} ${embedded ? styles.embedded : ''}`}>
      <div className={styles.container}>
        <div className={styles.caption}>
          <div className={styles.hatCont} aria-hidden="true">
            <div className={styles.lines} />
            <div className={styles.hat} />
            <div className={styles.left} />
            <div className={styles.top} />
            <div className={styles.leftOpp} />
          </div>
          <h1 className={`${styles.headText} ${satisfy.className}`}>{title}</h1>
        </div>

        <div className={`${styles.head} ${satisfy.className}`} aria-label="404">
          <div className={styles.panWrapper}>
            <div className={styles.center}>
              <div className={styles.subCenter}>
                <div className={styles.egg}>
                  <div className={styles.yolk} />
                </div>
              </div>
            </div>
            <div className={styles.handle} />
            <div className={styles.handleSub} />
          </div>
        </div>

        <div className="mt-4 text-center space-y-4">
          <p className="text-sm font-bold text-[#232731] max-w-md mx-auto">{subtitle}</p>
          <div className="flex flex-wrap justify-center gap-3">
            {onAction && actionLabel && (
              <Button type="button" onClick={onAction}>
                {actionLabel}
              </Button>
            )}
            <Link href="/">
              <Button variant={onAction ? 'secondary' : 'primary'}>Go Home</Button>
            </Link>
            {!embedded && (
              <Link href="/explore">
                <Button variant="secondary">Explore Stores</Button>
              </Link>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
