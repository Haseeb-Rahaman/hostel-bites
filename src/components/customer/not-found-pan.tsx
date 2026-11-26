'use client';

import React from 'react';
import Link from 'next/link';
import { Satisfy } from 'next/font/google';
import { Button } from '@/components/ui/primitives';
import './not-found-pan.css';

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
    <div className={`hb-nf-page ${embedded ? 'hb-nf-embedded' : ''}`}>
      <div className="hb-nf-container">
        <div className="hb-nf-caption">
          <div className="hb-nf-hat-cont" aria-hidden="true">
            <div className="hb-nf-lines" />
            <div className="hb-nf-hat" />
            <div className="hb-nf-left" />
            <div className="hb-nf-top" />
            <div className="hb-nf-left-opp" />
          </div>
          <h1 className={`hb-nf-head-text ${satisfy.className}`}>{title}</h1>
        </div>

        <div className={`hb-nf-head ${satisfy.className}`} aria-label="404">
          <div className="hb-nf-pan-wrapper">
            <div className="hb-nf-center">
              <div className="hb-nf-sub-center">
                <div className="hb-nf-egg">
                  <div className="hb-nf-yolk" />
                </div>
              </div>
            </div>
            <div className="hb-nf-handle" />
            <div className="hb-nf-handle-sub" />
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
