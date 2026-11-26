'use client';

import React, { useState } from 'react';
import { Image as ImageIcon, X } from 'lucide-react';
import { isSafeImageUrl } from '@/lib/security';

export function PaymentProofViewer({
  url,
  label = 'View Payment Screenshot',
  showThumbnail = false,
}: {
  url: string;
  label?: string;
  showThumbnail?: boolean;
}) {
  const [open, setOpen] = useState(false);

  if (!url || !isSafeImageUrl(url)) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={
          showThumbnail
            ? 'mt-2 inline-flex items-center gap-2 border-2 border-[#000000] bg-[#F5DECD] p-1.5 text-xs font-bold hover:bg-[#F1B84A] cursor-pointer text-left'
            : 'inline-flex items-center gap-1 underline font-bold text-[#000000] cursor-pointer'
        }
      >
        {showThumbnail ? (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={url}
              alt="UPI payment proof"
              className="h-12 w-12 object-cover border border-[#000000]"
            />
            <span>{label}</span>
          </>
        ) : (
          <>
            <ImageIcon className="h-3.5 w-3.5" />
            <span>{label}</span>
          </>
        )}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="brutal-card bg-[#FDF6EC] max-w-2xl w-full p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b-2 border-[#000000] pb-2">
              <span className="font-black uppercase text-sm text-[#000000]">
                Payment Screenshot
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex items-center gap-1 border-2 border-[#000000] bg-[#E6753E] px-2 py-1 text-xs font-black uppercase text-[#000000] cursor-pointer"
              >
                <X className="h-3.5 w-3.5" /> Close
              </button>
            </div>
            <div className="flex justify-center bg-[#222222] border-2 border-[#000000] p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt="Submitted UPI payment screenshot"
                className="max-h-[75vh] w-auto object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

