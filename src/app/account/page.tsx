'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LifeBuoy, LogOut, RotateCcw, Save } from 'lucide-react';
import { toast } from 'sonner';
import { CustomerShell } from '@/components/customer/customer-shell';
import { useAuth, useCart } from '@/components/providers/app-providers';
import { Badge, Button, Input, Select, Textarea } from '@/components/ui/primitives';
import { Campus, Hostel, Order, PublicProduct } from '@/types/domain';
import { formatINR } from '@/lib/utils';

export default function AccountPage() {
  const router = useRouter();
  const { user, loading, refreshAuth, logout } = useAuth();
  const { replaceCart } = useCart();

  const [campuses, setCampuses] = useState<Campus[]>([]);
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [products, setProducts] = useState<PublicProduct[]>([]);

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [campusId, setCampusId] = useState('');
  const [hostelId, setHostelId] = useState('');
  const [block, setBlock] = useState('');
  const [room, setRoom] = useState('');

  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    fetch('/api/catalog')
      .then((r) => r.json())
      .then((d) => {
        setCampuses(d.campuses || []);
        setHostels(d.hostels || []);
        setProducts(d.products || []);
      })
      .catch(() => {});

    if (user) {
      void Promise.resolve().then(() => {
        setFullName(user.full_name);
        setPhone(user.phone);
        setCampusId(user.default_campus_id || '');
        setHostelId(user.default_hostel_id || '');
        setBlock(user.default_block || '');
        setRoom(user.default_room || '');
      });

      fetch('/api/orders')
        .then((r) => r.json())
        .then((d) => setOrders(d.orders || []))
        .catch(() => {});
    }
  }, [user]);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/account', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        full_name: fullName,
        phone,
        default_campus_id: campusId || null,
        default_hostel_id: hostelId || null,
        default_block: block,
        default_room: room,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      await refreshAuth();
      toast.success('Profile & hostel location saved');
    } else {
      toast.error(data.error || 'Failed to update profile');
    }
  };

  const handleReorder = (order: Order) => {
    const itemsToAdd: Array<{ product: PublicProduct; quantity: number }> = [];
    for (const item of order.items || []) {
      const prod = products.find((p) => p.id === item.product_id);
      if (prod && prod.available_stock > 0 && prod.is_available) {
        itemsToAdd.push({ product: prod, quantity: Math.min(item.quantity, prod.available_stock) });
      }
    }
    if (itemsToAdd.length > 0) {
      replaceCart(itemsToAdd);
      toast.success(`Loaded ${itemsToAdd.length} item(s) into your tray`);
      router.push('/cart');
    } else {
      toast.error('Items from this order are currently unavailable');
    }
  };

  const handleTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch('/api/account', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ subject, message }),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      setSubject('');
      setMessage('');
      toast.success('Support ticket submitted to Platform Admin');
    } else {
      toast.error(data.error || 'Failed to submit ticket');
    }
  };

  if (loading) {
    return (
      <CustomerShell>
        <div className="p-12 text-center text-[#3B332B]">Loading account...</div>
      </CustomerShell>
    );
  }

  if (!user) {
    return (
      <CustomerShell>
        <div className="mx-auto max-w-md px-4 py-16 text-center space-y-4">
          <h1 className="text-2xl font-black">Sign In to View Account</h1>
          <Link href="/login?redirect=/account">
            <Button>Go to Login</Button>
          </Link>
        </div>
      </CustomerShell>
    );
  }

  return (
    <CustomerShell campuses={campuses} hostels={hostels}>
      <div className="mx-auto max-w-5xl px-4 py-8 space-y-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-3xl font-black tracking-tight">{user.full_name}</h1>
              <Badge variant="lime">{user.role.toUpperCase()}</Badge>
            </div>
            <p className="text-sm text-[#3B332B]">{user.email}</p>
          </div>
          <Button
            variant="outline"
            onClick={async () => {
              await logout();
              router.push('/');
            }}
          >
            <LogOut className="h-4 w-4" /> Logout
          </Button>
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Profile & Saved Hostel */}
          <form onSubmit={handleSaveProfile} className="brutal-card p-5 space-y-4">
            <h2 className="font-bold text-lg">Profile & Saved Hostel Location</h2>
            <div className="space-y-3">
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">Full Name</label>
                <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
              </div>
              <div>
                <label className="block text-xs text-[#3B332B] mb-1">Phone</label>
                <Input value={phone} onChange={(e) => setPhone(e.target.value)} required />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#3B332B] mb-1">Campus</label>
                  <Select value={campusId} onChange={(e) => setCampusId(e.target.value)}>
                    {campuses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="block text-xs text-[#3B332B] mb-1">Hostel</label>
                  <Select value={hostelId} onChange={(e) => setHostelId(e.target.value)}>
                    {hostels
                      .filter((h) => !campusId || h.campus_id === campusId)
                      .map((h) => (
                        <option key={h.id} value={h.id}>
                          {h.name}
                        </option>
                      ))}
                  </Select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-[#3B332B] mb-1">Block</label>
                  <Input value={block} onChange={(e) => setBlock(e.target.value)} />
                </div>
                <div>
                  <label className="block text-xs text-[#3B332B] mb-1">Room</label>
                  <Input value={room} onChange={(e) => setRoom(e.target.value)} />
                </div>
              </div>
            </div>
            <Button type="submit">
              <Save className="h-4 w-4" /> Save Details
            </Button>
          </form>

          {/* Support Ticket */}
          <form onSubmit={handleTicket} className="brutal-card p-5 space-y-4">
            <h2 className="font-bold text-lg flex items-center gap-2">
              <LifeBuoy className="h-5 w-5 text-[#000000]" /> Help & Support
            </h2>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Subject</label>
              <Input
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="Issue with an order or payment..."
              />
            </div>
            <div>
              <label className="block text-xs text-[#3B332B] mb-1">Message</label>
              <Textarea
                required
                rows={4}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your issue..."
              />
            </div>
            <Button type="submit" variant="secondary">
              Submit Support Ticket
            </Button>
          </form>
        </div>

        {/* Recent Orders with Reorder */}
        <div className="space-y-3">
          <h2 className="text-xl font-black">Order History</h2>
          {orders.length === 0 ? (
            <div className="brutal-card p-6 text-sm text-[#3B332B]">No past orders.</div>
          ) : (
            <div className="space-y-3">
              {orders.map((o) => (
                <div
                  key={o.id}
                  className="brutal-card p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div>
                    <Link
                      href={`/orders/${o.id}`}
                      className="font-mono font-bold text-sm text-[#000000] hover:underline"
                    >
                      {o.order_number}
                    </Link>
                    <div className="font-bold">{o.seller_name}</div>
                    <div className="text-xs text-[#3B332B]">
                      {o.status.replace(/_/g, ' ').toUpperCase()} · {formatINR(o.total)}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button size="sm" variant="secondary" onClick={() => handleReorder(o)}>
                      <RotateCcw className="h-3.5 w-3.5" /> Reorder
                    </Button>
                    <Link href={`/orders/${o.id}`}>
                      <Button size="sm" variant="outline">
                        Track
                      </Button>
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </CustomerShell>
  );
}

