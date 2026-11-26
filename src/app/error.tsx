'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/primitives';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('HostelBites error boundary:', error);
  }, [error]);

  return (
    <div className="min-h-screen brutal-bg-grid flex items-center justify-center p-4">
      <div className="brutal-card max-w-md w-full p-6 space-y-4 text-center bg-[#FDF6EC]">
        <div className="inline-flex h-12 w-12 items-center justify-center bg-[#E6753E] border-[3px] border-[#000000] shadow-[3px_3px_0px_#000000] mx-auto">
          <AlertTriangle className="h-6 w-6 text-[#000000]" />
        </div>
        <h1 className="text-2xl font-black uppercase">Something Went Wrong</h1>
        <p className="text-sm font-medium text-[#3B332B]">
          {error.message || 'An unexpected error occurred while loading this page.'}
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Button onClick={reset}>
            <RotateCcw className="h-4 w-4" /> Try Again
          </Button>
          <Link href="/">
            <Button variant="secondary">Back Home</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

