'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Toaster, toast } from 'sonner';
import { Profile, PublicProduct, SellerStore } from '@/types/domain';
import { Button } from '@/components/ui/primitives';

export interface CartItem {
  product: PublicProduct;
  quantity: number;
}

export interface CartState {
  sellerId: string | null;
  sellerName: string | null;
  sellerSlug: string | null;
  items: CartItem[];
}

interface AuthContextValue {
  user: Profile | null;
  store: SellerStore | null;
  loading: boolean;
  hasPlatformAdmin: boolean | null;
  refreshAuth: () => Promise<void>;
  logout: () => Promise<void>;
}

interface CartContextValue {
  cart: CartState;
  totalItems: number;
  subtotal: number;
  addToCart: (product: PublicProduct, quantity?: number) => void;
  replaceCart: (items: CartItem[]) => void;
  updateQuantity: (productId: string, quantity: number) => void;
  removeFromCart: (productId: string) => void;
  clearCart: () => void;
}

interface LocationContextValue {
  campusId: string;
  hostelId: string;
  setCampusId: (id: string) => void;
  setHostelId: (id: string) => void;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  store: null,
  loading: true,
  hasPlatformAdmin: null,
  refreshAuth: async () => {},
  logout: async () => {},
});

const CartContext = createContext<CartContextValue>({
  cart: { sellerId: null, sellerName: null, sellerSlug: null, items: [] },
  totalItems: 0,
  subtotal: 0,
  addToCart: () => {},
  replaceCart: () => {},
  updateQuantity: () => {},
  removeFromCart: () => {},
  clearCart: () => {},
});

const LocationContext = createContext<LocationContextValue>({
  campusId: 'campus-amrita-amaravati',
  hostelId: 'hostel-boys',
  setCampusId: () => {},
  setHostelId: () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

export function useCart() {
  return useContext(CartContext);
}

export function useCampusLocation() {
  return useContext(LocationContext);
}

export function useRealtime(onEvent: (evt: { channel: string; payload: Record<string, unknown> }) => void) {
  useEffect(() => {
    const es = new EventSource('/api/realtime');
    es.onmessage = (msg) => {
      try {
        const parsed = JSON.parse(msg.data);
        if (parsed.channel && parsed.channel !== 'system') {
          onEvent(parsed);
        }
      } catch {
        // ignore parse errors
      }
    };
    return () => {
      es.close();
    };
  }, [onEvent]);
}

const EMPTY_CART: CartState = {
  sellerId: null,
  sellerName: null,
  sellerSlug: null,
  items: [],
};

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<Profile | null>(null);
  const [store, setStore] = useState<SellerStore | null>(null);
  const [loading, setLoading] = useState(true);
  const [hasPlatformAdmin, setHasPlatformAdmin] = useState<boolean | null>(null);

  const [cart, setCart] = useState<CartState>(EMPTY_CART);
  const [pendingSwitch, setPendingSwitch] = useState<{ product: PublicProduct; quantity: number } | null>(null);

  const [campusId, setCampusId] = useState('campus-amrita-amaravati');
  const [hostelId, setHostelId] = useState('hostel-boys');

  const refreshAuth = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setUser(data.user || null);
        setStore(data.store || null);
        setHasPlatformAdmin(
          typeof data.hasPlatformAdmin === 'boolean' ? data.hasPlatformAdmin : null
        );
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    setUser(null);
    setStore(null);
    toast.success('Signed out');
  }, []);

  useEffect(() => {
    void Promise.resolve().then(() => {
      void refreshAuth();
      try {
        const saved = localStorage.getItem('hb_cart_v1');
        if (saved) setCart(JSON.parse(saved));
        const savedLocation = localStorage.getItem('hb_location_v1');
        if (savedLocation) {
          const parsedLoc = JSON.parse(savedLocation) as { campusId?: string; hostelId?: string };
          if (parsedLoc.campusId) setCampusId(parsedLoc.campusId);
          if (parsedLoc.hostelId) setHostelId(parsedLoc.hostelId);
        }
      } catch {
        // ignore
      }
    });
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, [refreshAuth]);

  useEffect(() => {
    try {
      localStorage.setItem('hb_location_v1', JSON.stringify({ campusId, hostelId }));
    } catch {
      // ignore
    }
  }, [campusId, hostelId]);

  useEffect(() => {
    try {
      localStorage.setItem('hb_cart_v1', JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  const addToCart = useCallback(
    (product: PublicProduct, quantity = 1) => {
      if (!product.is_available || product.available_stock <= 0) {
        toast.error(`${product.name} is sold out`);
        return;
      }

      if (cart.sellerId && cart.sellerId !== product.seller_id && cart.items.length > 0) {
        setPendingSwitch({ product, quantity });
        return;
      }

      setCart((prev) => {
        const existingIdx = prev.items.findIndex((i) => i.product.id === product.id);
        const nextItems = [...prev.items];
        if (existingIdx >= 0) {
          const newQty = Math.min(product.available_stock, nextItems[existingIdx].quantity + quantity);
          nextItems[existingIdx] = { product, quantity: newQty };
        } else {
          nextItems.push({ product, quantity: Math.min(product.available_stock, quantity) });
        }
        return {
          sellerId: product.seller_id,
          sellerName: product.seller_name || prev.sellerName || 'Hostel Seller',
          sellerSlug: product.seller_slug || prev.sellerSlug || '',
          items: nextItems,
        };
      });
      toast.success(`Added ${product.name} to cart`);
    },
    [cart.items.length, cart.sellerId]
  );

  const confirmSwitchCart = () => {
    if (!pendingSwitch) return;
    const { product, quantity } = pendingSwitch;
    setCart({
      sellerId: product.seller_id,
      sellerName: product.seller_name || 'Hostel Seller',
      sellerSlug: product.seller_slug || '',
      items: [{ product, quantity: Math.min(product.available_stock, quantity) }],
    });
    toast.success(`Started new cart for ${product.seller_name || 'seller'}`);
    setPendingSwitch(null);
  };

  const updateQuantity = useCallback((productId: string, quantity: number) => {
    setCart((prev) => {
      if (quantity <= 0) {
        const filtered = prev.items.filter((i) => i.product.id !== productId);
        return filtered.length === 0 ? EMPTY_CART : { ...prev, items: filtered };
      }
      const nextItems = prev.items.map((i) =>
        i.product.id === productId
          ? { ...i, quantity: Math.min(i.product.available_stock, quantity) }
          : i
      );
      return { ...prev, items: nextItems };
    });
  }, []);

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => {
      const filtered = prev.items.filter((i) => i.product.id !== productId);
      return filtered.length === 0 ? EMPTY_CART : { ...prev, items: filtered };
    });
  }, []);

  const clearCart = useCallback(() => setCart(EMPTY_CART), []);

  const replaceCart = useCallback((items: CartItem[]) => {
    if (items.length === 0) {
      setCart(EMPTY_CART);
      return;
    }
    const first = items[0].product;
    setCart({
      sellerId: first.seller_id,
      sellerName: first.seller_name || 'Hostel Seller',
      sellerSlug: first.seller_slug || '',
      items: items.map((i) => ({
        product: i.product,
        quantity: Math.min(i.product.available_stock, Math.max(1, i.quantity)),
      })),
    });
  }, []);

  const totalItems = cart.items.reduce((acc, i) => acc + i.quantity, 0);
  const subtotal = cart.items.reduce((acc, i) => acc + i.product.selling_price * i.quantity, 0);

  return (
    <AuthContext.Provider value={{ user, store, loading, hasPlatformAdmin, refreshAuth, logout }}>
      <LocationContext.Provider value={{ campusId, hostelId, setCampusId, setHostelId }}>
        <CartContext.Provider
          value={{ cart, totalItems, subtotal, addToCart, replaceCart, updateQuantity, removeFromCart, clearCart }}
        >
          {children}
          <Toaster
            theme="light"
            position="top-right"
            toastOptions={{
              style: {
                background: '#FFDE00',
                color: '#000000',
                border: '3px solid #000000',
                borderRadius: '0px',
                boxShadow: '4px 4px 0px #000000',
                fontWeight: 800,
              },
            }}
          />
          {pendingSwitch && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
              <div className="brutal-card max-w-md w-full p-6 space-y-4 bg-[#FDF6EC]">
                <h3 className="text-lg font-black uppercase text-[#000000]">
                  One Seller Per Checkout
                </h3>
                <p className="text-sm font-medium text-[#3B332B]">
                  Your cart currently has items from{' '}
                  <span className="bg-[#F1B84A] px-1 border border-black font-black text-[#000000]">
                    {cart.sellerName}
                  </span>
                  . Each HostelBites order belongs to exactly one seller. Would you like to clear
                  your current cart and start a separate cart for{' '}
                  <span className="font-black text-[#000000]">
                    {pendingSwitch.product.seller_name || 'this seller'}
                  </span>
                  ?
                </p>
                <div className="flex items-center justify-end gap-3 pt-2">
                  <Button variant="secondary" onClick={() => setPendingSwitch(null)}>
                    Keep Current Cart
                  </Button>
                  <Button variant="primary" onClick={confirmSwitchCart}>
                    Start Separate Cart
                  </Button>
                </div>
              </div>
            </div>
          )}
        </CartContext.Provider>
      </LocationContext.Provider>
    </AuthContext.Provider>
  );
}

