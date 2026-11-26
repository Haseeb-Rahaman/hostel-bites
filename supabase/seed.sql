-- HostelBites Demo Seed Data (marked is_demo = true)
-- Run after creating auth users or via scripts/seed.ts

-- Campuses
INSERT INTO campuses (id, name, code, city) VALUES
  ('11111111-1111-1111-1111-111111111101', 'Amrita Amaravati Campus', 'AVV-AMT', 'Amaravati')
ON CONFLICT (code) DO NOTHING;

-- Hostels
INSERT INTO hostels (id, campus_id, name, code, blocks) VALUES
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111101', 'Boys Hostel', 'BOYS', ARRAY['A', 'B', 'C', 'D']),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111101', 'Girls Hostel', 'GIRLS', ARRAY['A', 'B', 'C', 'D'])
ON CONFLICT (campus_id, code) DO NOTHING;

-- Categories
INSERT INTO categories (id, name, slug, icon, sort_order) VALUES
  ('33333333-3333-3333-3333-333333333301', 'Maggi', 'maggi', 'flame', 1),
  ('33333333-3333-3333-3333-333333333302', 'Snacks', 'snacks', 'cookie', 2),
  ('33333333-3333-3333-3333-333333333303', 'Drinks', 'drinks', 'cup-soda', 3),
  ('33333333-3333-3333-3333-333333333304', 'Chocolates', 'chocolates', 'candy', 4),
  ('33333333-3333-3333-3333-333333333305', 'Quick bites', 'quick-bites', 'sandwich', 5),
  ('33333333-3333-3333-3333-333333333306', 'Other food', 'other-food', 'utensils', 6)
ON CONFLICT (slug) DO NOTHING;

