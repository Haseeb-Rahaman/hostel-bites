# HostelBites — Your Campus. Your Cravings.

A multi-vendor campus & hostel food marketplace built with **Next.js App Router**, **TypeScript**, **Tailwind CSS**, and **Supabase** (PostgreSQL, Auth, Realtime, Storage), featuring a dark-mode-first Neo-Brutalist UI and installable PWA support.

---

## 1. Portals & Features

### Customer Portal (`/`, `/explore`, `/store/[slug]`, `/cart`, `/checkout`, `/orders`, `/orders/[id]`, `/account`)
- Browse approved hostel stores, filter by open now, pickup, delivery, under ₹50, category, and prep time.
- Single-seller checkout rule: adding items from a second seller prompts the student to start a separate cart.
- Atomic order placement with server-side price verification, stock reservation, UPI reference submission (`awaiting_verification` until seller confirms), and Cash on handover.
- Real-time order tracking across 6 stages without manual refresh.
- Saved hostel/block/room details, order history, 1-click reorder, and support tickets.

### Seller Admin Portal (`/seller/*`)
- Live dashboard with today's sales, gross profit, low-stock alerts, incoming-order alerts with optional audio chime, and Open/Pause/Close store toggles.
- Product & Inventory management with automatic profit/unit, gross margin %, expected gross profit, and **Bulk CSV Upload** (template download, validation preview, duplicate skip/update).
- **Purchases & Expenses** (`/seller/purchases`) with weighted-average buying cost calculation that preserves historical `buying_cost_snapshot` on completed orders.
- **Order Management** (`/seller/orders`) with valid state transitions and automatic stock reservation release/deduction.
- **UPI & Cash Verification** (`/seller/payments`) and **Profit & Analytics** (`/seller/analytics`) with CSV export.

### Platform Admin Portal (`/platform/*`)
- Marketplace overview, pending seller approvals, store suspension/reactivation, commission configuration, order monitoring, customer restriction with documented reasons, support ticket resolution, audit logs, and campus/hostel/category management.

---

## 2. Environment Variables

Copy `.env.example` to `.env.local` and fill in your Supabase credentials:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-or-anon-key
SUPABASE_SERVICE_ROLE_KEY=your-supabase-service-role-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
NEXT_PUBLIC_APP_NAME=HostelBites
```

> **Note:** Never prefix `SUPABASE_SERVICE_ROLE_KEY` with `NEXT_PUBLIC_`. When Supabase tables are not yet migrated, HostelBites automatically runs in **Demo Mode** using clearly labeled demo data and server-side session cookies so all workflows can be tested immediately.

---

## 3. Supabase Setup & Migrations

1. Open your Supabase project's **SQL Editor** and run the migrations in order:
   - `supabase/migrations/001_initial_schema.sql` (24 tables, enums, indexes, `public_products` view)
   - `supabase/migrations/002_rls_policies.sql` (Row Level Security policies protecting private seller costs & orders)
   - `supabase/migrations/003_rpc_functions.sql` (`place_order_atomic`, `transition_order_status`, `record_stock_purchase`)
2. Seed campuses, hostels, and categories:
   - Run `supabase/seed.sql` in the SQL Editor.
3. Optional: Seed demo auth users with the service-role key:
   ```bash
   npx tsx scripts/seed.ts
   ```

---

## 4. Local Development & Testing

```bash
# Install dependencies
npm install

# Run acceptance tests (Tests 1-10)
npx vitest run

# Start development server
npm run dev

# Production build
npm run build
npm start
```

### Demo Accounts (Quick Sign-In on `/login`)
- **Student:** `aarav@campus.edu` / `demo1234`
- **Seller (Maggi Corner):** `maggi@hostelbites.demo` / `demo1234`
- **Seller (Midnight Munchies):** `midnight@hostelbites.demo` / `demo1234`
- **Platform Admin:** `admin@hostelbites.demo` / `demo1234`

---

## 5. Deployment (Vercel)

1. Push the repository to GitHub and import into Vercel.
2. Add the environment variables from `.env.local` in Vercel Project Settings.
3. Deploy — Next.js App Router API routes and PWA manifest will build automatically.


AWS off-campus referal code : XNM5XR
