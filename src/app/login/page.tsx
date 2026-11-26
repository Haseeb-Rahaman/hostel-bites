'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { LogIn } from 'lucide-react';
import { toast } from 'sonner';
import { CustomerShell } from '@/components/customer/customer-shell';
import { useAuth } from '@/components/providers/app-providers';
import { Button, Input } from '@/components/ui/primitives';
import { safeRedirectPath } from '@/lib/security';

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth, hasPlatformAdmin, loading: authLoading } = useAuth();
  const redirectParam = searchParams.get('redirect');
  const redirect = redirectParam ? safeRedirectPath(redirectParam, '') : null;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const performLogin = async (targetEmail: string, targetPassword: string, fallbackRedirect?: string) => {
    setLoading(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: targetEmail, password: targetPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Login failed');
        setLoading(false);
        return;
      }

      await refreshAuth();
      toast.success(`Signed in as ${data.user?.full_name || targetEmail}`);

      if (redirect) {
        router.push(redirect);
      } else if (fallbackRedirect) {
        router.push(fallbackRedirect);
      } else if (data.user?.role === 'platform_admin') {
        router.push('/platform');
      } else if (data.user?.role === 'seller') {
        router.push('/seller');
      } else {
        router.push('/');
      }
    } catch (err) {
      toast.error(err instanceof Error ? `Sign-in error: ${err.message}` : 'Network error during sign in');
      setLoading(false);
    }
  };

  return (
    <CustomerShell>
      <div className="mx-auto max-w-md px-4 py-12 space-y-6">
        <div className="brutal-card brutal-shadow-lime p-6 space-y-5 bg-[#FDF6EC]">
          <div>
            <h1 className="text-2xl font-black tracking-tight">Sign In to HostelBites</h1>
            <p className="text-xs text-[#3B332B] mt-1">
              Access student ordering, your seller store, or platform admin.
            </p>
          </div>

          {!authLoading && hasPlatformAdmin === false && (
            <div className="border-2 border-[#000000] bg-[#F1B84A] p-3 space-y-2 text-xs text-[#000000]">
              <div className="font-black uppercase">No Admin Configured Yet</div>
              <p>
                On a fresh Netlify deployment, set <code>ADMIN_EMAIL</code> &amp;{' '}
                <code>ADMIN_PASSWORD</code> in Netlify Env Vars or create the initial admin now.
              </p>
              <Link
                href="/platform"
                className="inline-block border-2 border-[#000000] bg-[#FDF6EC] px-2.5 py-1 font-black uppercase hover:bg-[#62CEB9]"
              >
                Set Up Platform Admin →
              </Link>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              performLogin(email, password);
            }}
            className="space-y-4"
          >
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Email</label>
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@campus.edu"
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Password</label>
              <Input
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
              />
            </div>
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              <LogIn className="h-4 w-4" />
              {loading ? 'Signing in...' : 'Sign In'}
            </Button>
          </form>

          <div className="text-center text-xs text-[#3B332B]">
            New to HostelBites?{' '}
            <Link href="/register" className="text-[#000000] font-bold hover:underline">
              Create an account
            </Link>
          </div>
        </div>
      </div>
    </CustomerShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-[#3B332B]">Loading login...</div>}>
      <LoginContent />
    </Suspense>
  );
}

