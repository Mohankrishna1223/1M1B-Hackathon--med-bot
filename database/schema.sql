-- =========================================================
-- Juno Medicare Multi-Agent RAG - Supabase PostgreSQL Schema
-- =========================================================

-- Enable UUID generation
create extension if not exists "pgcrypto";

-- 1. Users Table
create table if not exists public.users (
  id uuid primary key default gen_random_uuid(),
  email text unique not null,
  password_hash text not null default '',
  full_name text not null,
  phone text,
  preferred_language text default 'en-IN',
  delivery_address text,
  allergies jsonb default '[]'::jsonb,
  conditions jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

-- 1.1 Login History Table (stores every login event)
create table if not exists public.login_history (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete cascade,
  email text not null,
  logged_in_at timestamptz default now()
);

-- 2. Conversations & Session Context
create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  thread_id text unique not null,
  sector text default 'healthcare',
  title text,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid references public.conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'system')),
  content text not null,
  sources jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

create table if not exists public.session_context (
  id uuid primary key default gen_random_uuid(),
  thread_id text unique not null,
  intent text,
  next_agent text,
  requires_human_approval boolean default false,
  attempts integer default 0,
  fallback_used boolean default false,
  last_error text,
  state_payload jsonb default '{}'::jsonb,
  updated_at timestamptz default now()
);

create table if not exists public.conversation_history (
  id uuid primary key default gen_random_uuid(),
  thread_id text not null,
  user_query text not null,
  assistant_response text not null,
  sources jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);

-- 3. Medical Stores & Inventories
create table if not exists public.pharmacies (
  id uuid primary key default gen_random_uuid(),
  pharmacy_code text unique not null,
  name text not null,
  address text not null,
  pincode text,
  phone text,
  is_open boolean default true,
  delivery_available boolean default true,
  created_at timestamptz default now()
);

create table if not exists public.medical_store_inventories (
  id uuid primary key default gen_random_uuid(),
  pharmacy_id uuid references public.pharmacies(id) on delete cascade,
  medicine_name text not null,
  generic_name text,
  in_stock boolean default true,
  quantity integer default 0,
  price_inr numeric(10, 2) not null,
  updated_at timestamptz default now()
);

-- 4. Delivery Partners
create table if not exists public.delivery_partners (
  id uuid primary key default gen_random_uuid(),
  partner_name text not null,
  driver_name text not null,
  driver_phone text not null,
  vehicle_number text,
  is_available boolean default true,
  created_at timestamptz default now()
);

-- 5. Orders Table
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  order_code text unique not null,
  user_id uuid references public.users(id) on delete set null,
  pharmacy_id uuid references public.pharmacies(id) on delete set null,
  delivery_partner_id uuid references public.delivery_partners(id) on delete set null,
  patient_name text not null,
  delivery_address text not null,
  medicines jsonb not null default '[]'::jsonb,
  total_inr numeric(10, 2) not null default 0,
  human_approved boolean default false,
  status text not null default 'pending_human_approval',
  tracking_id text,
  eta_minutes integer,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- 6. Uploaded Documents (Metadata for Supabase Storage / S3)
create table if not exists public.uploaded_documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.users(id) on delete set null,
  file_name text not null,
  mime_type text,
  storage_bucket text not null default 'documents',
  storage_path text not null,
  document_type text default 'prescription',
  extracted_data jsonb default '{}'::jsonb,
  created_at timestamptz default now()
);

-- 7. Supabase Storage Bucket for Uploaded Documents
insert into storage.buckets (id, name, public)
values ('documents', 'documents', false)
on conflict (id) do nothing;

-- 8. Watchdog Request Logs
create table if not exists public.watchdog_logs (
  id uuid primary key default gen_random_uuid(),
  method text not null,
  path text not null,
  status_code integer not null,
  duration_ms numeric(10, 2) not null,
  client_ip text,
  created_at timestamptz default now()
);
