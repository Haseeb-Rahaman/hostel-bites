'use client';

import React, { useState } from 'react';
import { Check, Copy, ExternalLink, ImagePlus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Input } from '@/components/ui/primitives';
import { processImageFileToDataUrl } from '@/lib/image-upload';
import { formatINR } from '@/lib/utils';

export function UpiPaymentPanel({
  payeeName,
  upiId,
  qrImageUrl,
  amountInr,
  paymentNote,
  upiReference,
  onUpiReferenceChange,
  paymentProofUrl,
  onPaymentProofChange,
  proofRequired = true,
  proofLabel = 'Payment Screenshot *',
  qrAlt = 'UPI QR Code',
}: {
  payeeName: string;
  upiId?: string;
  qrImageUrl?: string;
  amountInr: number;
  paymentNote: string;
  upiReference: string;
  onUpiReferenceChange: (val: string) => void;
  paymentProofUrl: string;
  onPaymentProofChange: (val: string) => void;
  proofRequired?: boolean;
  proofLabel?: string;
  qrAlt?: string;
}) {
  const [copiedUpi, setCopiedUpi] = useState(false);
  const [uploadingProof, setUploadingProof] = useState(false);

  const cleanUpi = (upiId || '').trim();
  const cleanQr = (qrImageUrl || '').trim();
  const upiDeepLink = cleanUpi
    ? `upi://pay?pa=${encodeURIComponent(cleanUpi)}&pn=${encodeURIComponent(payeeName || 'Seller')}&am=${amountInr}&cu=INR&tn=${encodeURIComponent(paymentNote)}`
    : '';

  const copyUpi = async () => {
    if (!cleanUpi) return;
    try {
      await navigator.clipboard.writeText(cleanUpi);
      setCopiedUpi(true);
      toast.success('UPI ID copied');
      setTimeout(() => setCopiedUpi(false), 2000);
    } catch {
      toast.error('Copy failed');
    }
  };

  const handleProofUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingProof(true);
    try {
      const dataUrl = await processImageFileToDataUrl(file, {
        maxDataUrlLength: 1_450_000,
        primaryDim: 1200,
        primaryQuality: 0.8,
        fallbackDim: 900,
        fallbackQuality: 0.55,
      });
      onPaymentProofChange(dataUrl);
      toast.success('Payment screenshot attached');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not process screenshot');
    } finally {
      setUploadingProof(false);
      e.target.value = '';
    }
  };

  return (
    <div className="border-2 border-[#000000] bg-[#FFF9EB] p-3.5 space-y-3">
      <div className="flex items-center justify-between text-xs font-black">
        <span>Total Payable via UPI:</span>
        <span className="font-mono text-base">{formatINR(amountInr)}</span>
      </div>

      {(cleanQr || cleanUpi) && (
        <div className="flex flex-col sm:flex-row items-center gap-3 border-2 border-[#000000] bg-[#FDF6EC] p-3">
          {cleanQr && (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={cleanQr}
                alt={qrAlt}
                className="h-36 w-36 object-contain border-2 border-[#000000] bg-[#FFFFFF] p-1 shrink-0"
              />
            </>
          )}
          <div className="space-y-2 text-xs min-w-0 flex-1 text-center sm:text-left">
            <div className="font-black uppercase text-[#000000]">
              {cleanQr
                ? `Scan & Pay ${formatINR(amountInr)} via Any UPI App`
                : `Pay ${formatINR(amountInr)} to ${payeeName}`}
            </div>
            <p className="text-[11px] text-[#3B332B]">
              Works with GPay, PhonePe, Paytm, BHIM, or any UPI app. Upload your payment screenshot
              below so the seller can verify receipt.
            </p>
            {cleanUpi && (
              <div className="space-y-1.5 pt-1">
                <div className="flex items-center justify-between gap-2 border-2 border-[#000000] bg-[#FFF9EB] px-2.5 py-1 text-xs">
                  <span className="font-mono font-bold truncate">{cleanUpi}</span>
                  <button
                    type="button"
                    onClick={copyUpi}
                    className="inline-flex items-center gap-1 font-black uppercase text-[11px] shrink-0 cursor-pointer hover:underline"
                  >
                    {copiedUpi ? (
                      <Check className="h-3.5 w-3.5" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedUpi ? 'Copied' : 'Copy'}
                  </button>
                </div>
                <a
                  href={upiDeepLink}
                  className="inline-flex items-center gap-1.5 border-2 border-[#000000] bg-[#62CEB9] px-3 py-1.5 text-xs font-black uppercase text-[#000000] shadow-[2px_2px_0px_#000000] hover:bg-[#F1B84A]"
                >
                  Pay {formatINR(amountInr)} in UPI App{' '}
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            )}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <label className="block text-xs font-bold text-[#000000]">
          {proofLabel}{' '}
          <span className="font-normal text-[#3B332B]">
            ({proofRequired ? 'Required for verification' : 'Optional'})
          </span>
        </label>
        {!paymentProofUrl ? (
          <label className="flex items-center justify-center gap-2 border-[2px] border-dashed border-[#000000] bg-[#FDF6EC] px-4 py-3 text-xs font-bold uppercase text-[#000000] cursor-pointer hover:bg-[#F1B84A] transition-colors">
            <ImagePlus className="h-4 w-4" />
            <span>
              {uploadingProof
                ? 'Processing...'
                : `Upload UPI Payment Screenshot${proofRequired ? ' *' : ''}`}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              onChange={handleProofUpload}
              disabled={uploadingProof}
              className="sr-only"
            />
          </label>
        ) : (
          <div className="border-2 border-[#000000] bg-[#FDF6EC] p-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={paymentProofUrl}
                alt="Uploaded UPI payment screenshot"
                className="h-14 w-14 object-cover border border-[#000000] shrink-0"
              />
              <div className="text-xs min-w-0">
                <div className="font-bold text-[#000000]">Screenshot Attached</div>
                <div className="text-[#3B332B] truncate">Ready for seller verification</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onPaymentProofChange('')}
              className="inline-flex items-center gap-1 border-2 border-[#000000] bg-[#E6753E] px-2.5 py-1 text-xs font-bold uppercase text-[#000000] cursor-pointer shrink-0"
            >
              <Trash2 className="h-3.5 w-3.5" /> Remove
            </button>
          </div>
        )}
      </div>

      <div>
        <label className="block text-[11px] text-[#3B332B] mb-1">
          UPI Reference / UTR (optional)
        </label>
        <Input
          value={upiReference}
          onChange={(e) => onUpiReferenceChange(e.target.value)}
          placeholder="e.g. 429188273612 (optional)"
        />
      </div>
    </div>
  );
}

