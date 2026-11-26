'use client';

import React from 'react';
import './burrito-toggle.css';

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
      className="hb-bt-root"
      style={{ '--bt-scale': scale } as React.CSSProperties}
    >
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => onChange(e.target.checked)}
        className="hb-bt-input"
      />
      <span className="hb-bt-wrap" aria-hidden="true">
        <span className="hb-bt-wrapper">
          <span className="hb-bt-tortilla">
            <span className="hb-bt-roll" />
          </span>
          <span className="hb-bt-tortilla">
            <span className="hb-bt-roll" />
          </span>
          <span className="hb-bt-beans" />
          <span className="hb-bt-cheese">
            {CHEESE_SHREDS.map((i) => (
              <span
                key={i}
                className="hb-bt-shred"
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
          <span className="hb-bt-lettuce">
            {LETTUCE_SHREDS.map((i) => (
              <span
                key={i}
                className="hb-bt-shred"
                style={{
                  top: `${i * 3}px`,
                  marginLeft: `${i / 2}px`,
                  animationDelay: `${i / 40}s`,
                }}
              />
            ))}
          </span>
          <span className="hb-bt-tomatoes">
            {TOMATOES.map((i) => (
              <span key={i} className="hb-bt-tomato" />
            ))}
          </span>
        </span>
      </span>
    </span>
  );
}
