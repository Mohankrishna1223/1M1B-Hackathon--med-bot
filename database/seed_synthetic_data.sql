-- =========================================================
-- Juno Medicare Multi-Agent RAG - Synthetic Test Data
-- Run this in Supabase SQL Editor after schema.sql
-- =========================================================

-- 1. Synthetic Test Users (password: test1234)
insert into public.users (email, password_hash, full_name, phone, preferred_language, delivery_address, allergies, conditions)
values
  ('aarav.sharma@example.com', 'test1234', 'Aarav Sharma', '+91-98111-10001', 'hi-IN', 'Indiranagar, Bengaluru 560038', '["Penicillin"]'::jsonb, '["Type 2 Diabetes"]'::jsonb),
  ('priya.reddy@example.com', 'test1234', 'Priya Reddy', '+91-98490-20002', 'te-IN', 'Banjara Hills, Hyderabad 500034', '[]'::jsonb, '["Hypertension"]'::jsonb),
  ('karthik.iyer@example.com', 'test1234', 'Karthik Iyer', '+91-98400-30003', 'ta-IN', 'Adyar, Chennai 600020', '["Sulfa drugs"]'::jsonb, '["High Cholesterol"]'::jsonb)
on conflict (email) do nothing;

-- 2. Synthetic Pharmacies
insert into public.pharmacies (pharmacy_code, name, address, pincode, phone, is_open, delivery_available)
values
  ('PH-001', 'Apollo Pharmacy', 'MG Road, Bengaluru', '560001', '+91-80-4000-1111', true, true),
  ('PH-002', 'Jan Aushadhi Kendra', 'Indiranagar 100ft Road, Bengaluru', '560038', '+91-80-4000-2222', true, true),
  ('PH-003', 'MedPlus Pharmacy', 'Koramangala 4th Block, Bengaluru', '560034', '+91-80-4000-3333', true, true)
on conflict (pharmacy_code) do nothing;

-- 3. Synthetic Medical Store Inventories
insert into public.medical_store_inventories (pharmacy_id, medicine_name, generic_name, in_stock, quantity, price_inr)
select id, 'Dolo 650', 'Paracetamol 650mg', true, 120, 30.00 from public.pharmacies where pharmacy_code = 'PH-001'
union all
select id, 'Metformin 500mg', 'Metformin Hydrochloride', true, 80, 45.00 from public.pharmacies where pharmacy_code = 'PH-001'
union all
select id, 'Atorvastatin 10mg', 'Atorvastatin', true, 60, 95.00 from public.pharmacies where pharmacy_code = 'PH-001'
union all
select id, 'Paracetamol 500mg', 'Paracetamol', true, 200, 10.00 from public.pharmacies where pharmacy_code = 'PH-002'
union all
select id, 'Metformin 500mg', 'Metformin Hydrochloride', true, 150, 18.00 from public.pharmacies where pharmacy_code = 'PH-002'
union all
select id, 'Azithromycin 500mg', 'Azithromycin', true, 40, 115.00 from public.pharmacies where pharmacy_code = 'PH-003';

-- 4. Synthetic Delivery Partners
insert into public.delivery_partners (partner_name, driver_name, driver_phone, vehicle_number, is_available)
values
  ('MedExpress India', 'Ramesh Kumar', '+91-98000-12345', 'KA-01-AB-1234', true),
  ('QuickMed Logistics', 'Suresh Babu', '+91-98000-54321', 'KA-03-CD-5678', true),
  ('HealthRun', 'Vikram Singh', '+91-98000-67890', 'KA-05-EF-9012', true);

-- 5. Synthetic Sample Order
insert into public.orders (order_code, patient_name, delivery_address, medicines, total_inr, human_approved, status, tracking_id, eta_minutes)
values
  ('ORD-DEMO0001', 'Aarav Sharma', 'Indiranagar, Bengaluru 560038', '[{"name": "Dolo 650", "price_inr": 30}, {"name": "Metformin 500mg", "price_inr": 45}]'::jsonb, 75.00, true, 'confirmed_and_dispatched', 'TRK-DEMO0001', 35)
on conflict (order_code) do nothing;
