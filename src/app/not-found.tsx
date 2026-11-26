import Link from 'next/link';
import { Button } from '@/components/ui/primitives';

export default function NotFoundPage() {
  return (
    <div className="min-h-screen brutal-bg-grid flex items-center justify-center p-4">
      <div className="brutal-card max-w-md w-full p-8 text-center space-y-4 bg-[#FDF6EC]">
        <div className="inline-block bg-[#F1B84A] border-[3px] border-[#000000] shadow-[4px_4px_0px_#000000] px-4 py-1 text-3xl font-black font-mono">
          404
        </div>
        <h1 className="text-2xl font-black uppercase">Page Not Found</h1>
        <p className="text-sm font-medium text-[#3B332B]">
          Looks like this hostel room doesn’t exist or the snack stall moved.
        </p>
        <div className="flex justify-center gap-3 pt-2">
          <Link href="/">
            <Button>Go Home</Button>
          </Link>
          <Link href="/explore">
            <Button variant="secondary">Explore Stores</Button>
          </Link>
        </div>
      </div>
    </div>
  );
}

