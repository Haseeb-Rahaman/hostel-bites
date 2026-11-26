'use client';

import React from 'react';
import styles from './burrito-toggle.module.css';

const CHEESE_SHREDS = Array.from({ length: 35 }, (_, i) => i + 1);
const LETTUCE_SHREDS = Array.from({ length: 35 }, (_, i) => i + 1);
const TOMATOES = [1, 2, 3, 4, 5];

export function BurritoToggle({
  checked,
  onChange,
  disabled = false,
  ariaLabel = 'Toggle option',
  scale = 0.34,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  ariaLabel?: string;
  scale?: number;
}) {
  return (
    <span
      className={styles.root}
      style={{ '--bt-scale': scale } as React.CSSProperties}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
        className={styles.input}
      />
      <span className={styles.wrap} aria-hidden="true">
        <span className={styles.wrapper}>
          <span className={styles.tortilla}>
            <span className={styles.roll} />
          </span>
          <span className={styles.tortilla}>
            <span className={styles.roll} />
          </span>
          <span className={styles.beans} />
          <span className={styles.cheese}>
            {CHEESE_SHREDS.map((i) => (
              <span
                key={i}
                className={styles.shred}
                style={
                  i <= 25
                    ? {
                        top: `calc(20% + ${i * 1.5}px)`,
                        marginLeft: `calc(50% - ${i * 2}px)`,
                        animationDelay: `${i / 40}s`,
                      }
                    : undefined
                }
              />
            ))}
          </span>
          <span className={styles.lettuce}>
            {LETTUCE_SHREDS.map((i) => (
              <span
                key={i}
                className={styles.shred}
                style={{
                  top: `${i * 3}px`,
                  marginLeft: `${i / 2}px`,
                  animationDelay: `${i / 40}s`,
                }}
              />
            ))}
          </span>
          <span className={styles.tomatoes}>
            {TOMATOES.map((i) => (
              <span key={i} className={styles.tomato} />
            ))}
          </span>
        </span>
      </span>
    </span>
  );
}

