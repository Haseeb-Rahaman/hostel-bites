'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ImagePlus, Store, Trash2, User, UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { CustomerShell } from '@/components/customer/customer-shell';
import { useAuth, useCampusLocation } from '@/components/providers/app-providers';
import { Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { processImageFileToDataUrl } from '@/lib/image-upload';
import { Campus, Hostel } from '@/types/domain';

function RegisterContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { refreshAuth } = useAuth();
  const { campusId: selectedCampusId, hostelId: selectedHostelId, setCampusId: setGlobalCampusId, setHostelId: setGlobalHostelId } =
    useCampusLocation();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [campusId, setCampusId] = useState(selectedCampusId);
  const [hostelId, setHostelId] = useState(selectedHostelId);

  const [accountType, setAccountType] = useState<'customer' | 'seller'>(
    searchParams.get('type') === 'seller' ? 'seller' : 'customer'
  );
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [storeName, setStoreName] = useState('');
  const [storeDescription, setStoreDescription] = useState('');
  const [pickupLocation, setPickupLocation] = useState('');
  const [upiId, setUpiId] = useState('');
  const [upiQrUrl, setUpiQrUrl] = useState('');
  const [uploadingQr, setUploadingQr] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleQrUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    try {
      const dataUrl = await processImageFileToDataUrl(file, {
        maxDataUrlLength: 1_450_000,
        primaryDim: 900,
        primaryQuality: 0.85,
        fallbackDim: 640,
        fallbackQuality: 0.65,
      });
      setUpiQrUrl(dataUrl);
      toast.success('UPI QR code attached');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not process QR image');
    } finally {
      setUploadingQr(false);
      e.target.value = '';
    }
  };

  useEffect(() => {
    fetch('/api/catalog', { cache: 'no-store' })
      .then((r) => r.json())
      .then((d) => {
        const loadedCampuses = (d.campuses || []) as Campus[];
        const loadedHostels = (d.hostels || []) as Hostel[];
        setCampuses(loadedCampuses);
        setHostels(loadedHostels);
        setCampusId((prev) =>
          loadedCampuses.length > 0 && !loadedCampuses.some((c) => c.id === prev)
            ? loadedCampuses[0].id
            : prev
        );
        setHostelId((prev) =>
          loadedHostels.length > 0 && !loadedHostels.some((h) => h.id === prev)
            ? loadedHostels[0].id
            : prev
        );
      })
      .catch(() => {});
  }, []);

  const campusHostels = hostels.filter((h) => !campusId || h.campus_id === campusId);
  const selectedHostelObj = campusHostels.find((h) => h.id === hostelId);

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          full_name: fullName,
          email,
          phone,
          password,
          account_type: accountType,
          campus_id: campusId || null,
          hostel_id: hostelId || null,
          store_name: storeName,
          store_description: storeDescription,
          pickup_location: pickupLocation,
          upi_id: upiId,
          upi_qr_url: upiQrUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast.error(data.error || 'Registration failed');
        setLoading(false);
        return;
      }
      if (campusId) setGlobalCampusId(campusId);
      if (hostelId) setGlobalHostelId(hostelId);
      await refreshAuth();
      if (accountType === 'seller') {
        if (data.store?.approval_status === 'approved') {
          toast.success('Seller store is live! Add menu items to start receiving orders.');
          router.push('/seller/products');
        } else {
          toast.success('Seller store created! Awaiting platform admin approval.');
          router.push('/seller');
        }
      } else {
        toast.success('Welcome to HostelBites!');
        router.push('/');
      }
    } catch {
      toast.error('Network error');
      setLoading(false);
    }
  };

  return (
    <CustomerShell campuses={campuses} hostels={hostels}>
      <div className="mx-auto max-w-lg px-4 py-10">
        <div className="brutal-card brutal-shadow-lime p-6 space-y-5 bg-[#FDF6EC]">
          <div>
            <h1 className="text-2xl font-black tracking-tight">Create HostelBites Account</h1>
            <p className="text-xs text-[#3B332B] mt-1">
              Join as a student buyer or apply to open your own hostel food store.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setAccountType('customer')}
              className={`p-3 rounded-none border-2 text-left cursor-pointer flex items-center gap-2 ${
                accountType === 'customer'
                  ? 'border-[#000000] bg-[#F1B84A]'
                  : 'border-[#000000] bg-[#F5DECD]'
              }`}
            >
              <User className="h-4 w-4 text-[#000000]" />
              <div>
                <div className="font-bold text-sm">Student</div>
                <div className="text-[11px] text-[#3B332B]">Order cravings</div>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setAccountType('seller')}
              className={`p-3 rounded-none border-2 text-left cursor-pointer flex items-center gap-2 ${
                accountType === 'seller'
                  ? 'border-[#000000] bg-[#F1B84A]'
                  : 'border-[#000000] bg-[#F5DECD]'
              }`}
            >
              <Store className="h-4 w-4 text-[#000000]" />
              <div>
                <div className="font-bold text-sm">Hostel Seller</div>
                <div className="text-[11px] text-[#3B332B]">Open a store</div>
              </div>
            </button>
          </div>

          <form onSubmit={handleRegister} className="space-y-3">
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Full Name</label>
              <Input required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">Email</label>
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">Phone</label>
                <Input required value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Password</label>
              <Input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">Campus *</label>
                <Select
                  required
                  value={campusId}
                  onChange={(e) => {
                    const nextC = e.target.value;
                    setCampusId(nextC);
                    const firstH = hostels.find((h) => h.campus_id === nextC);
                    if (firstH) setHostelId(firstH.id);
                  }}
                >
                  {campuses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">
                  {accountType === 'seller' ? 'Vendor Hostel *' : 'Your Hostel *'}
                </label>
                <Select
                  required
                  value={hostelId}
                  onChange={(e) => setHostelId(e.target.value)}
                >
                  {campusHostels.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            {accountType === 'seller' && (
              <div className="space-y-3 pt-2 border-t border-[#000000]">
                <div className="text-xs font-bold text-[#000000]">
                  STORE DETAILS ({selectedHostelObj?.name?.toUpperCase() || 'HOSTEL'})
                </div>
                <div>
                  <label className="block text-xs text-[#3B332B] mb-1">Store Name *</label>
                  <Input
                    required
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    placeholder="e.g. Late Night Maggi Hub"
                  />
                </div>
                <div>
                  <label className="block text-xs text-[#3B332B] mb-1">Store Description</label>
                  <Textarea
                    rows={2}
                    value={storeDescription}
                    onChange={(e) => setStoreDescription(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs text-[#3B332B] mb-1">Pickup Location</label>
                    <Input
                      value={pickupLocation}
                      onChange={(e) => setPickupLocation(e.target.value)}
                      placeholder={`${selectedHostelObj?.name || 'Hostel'} Block A, Room 102`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-[#3B332B] mb-1">UPI ID</label>
                    <Input
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="name@okicici"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-[#3B332B]">Seller UPI QR Code (optional)</label>
                  {!upiQrUrl ? (
                    <label className="flex items-center justify-center gap-2 border-2 border-dashed border-[#000000] bg-[#FFF9EB] px-3 py-2 text-xs font-bold uppercase text-[#000000] cursor-pointer hover:bg-[#F1B84A]">
                      <ImagePlus className="h-4 w-4" />
                      <span>{uploadingQr ? 'Processing...' : 'Upload UPI QR Image'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/gif"
                        onChange={handleQrUpload}
                        disabled={uploadingQr}
                        className="sr-only"
                      />
                    </label>
                  ) : (
                    <div className="flex items-center justify-between gap-2 border-2 border-[#000000] bg-[#FFF9EB] p-2">
                      <div className="flex items-center gap-2">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={upiQrUrl}
                          alt="Seller UPI QR preview"
                          className="h-12 w-12 object-contain border border-[#000000] bg-[#FFFFFF]"
                        />
                        <span className="text-xs font-bold">UPI QR Attached</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setUpiQrUrl('')}
                        className="inline-flex items-center gap-1 border-2 border-[#000000] bg-[#E6753E] px-2 py-1 text-xs font-bold uppercase cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-[#3B332B] font-semibold">
                  Your store will appear exclusively to students browsing{' '}
                  <strong>{selectedHostelObj?.name || 'your selected hostel'}</strong>.
                </p>
              </div>
            )}

            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              <UserPlus className="h-4 w-4" />
              {loading ? 'Creating Account...' : 'Create Account'}
            </Button>
          </form>

          <div className="text-center text-xs text-[#3B332B]">
            Already have an account?{' '}
            <Link href="/login" className="text-[#000000] font-bold hover:underline">
              Sign in
            </Link>
          </div>
        </div>
      </div>
    </CustomerShell>
  );
}

export default function RegisterPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-[#3B332B]">Loading...</div>}>
      <RegisterContent />
    </Suspense>
  );
}

