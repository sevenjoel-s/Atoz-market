-- ============================================================================
-- ATOZ Market & Design Studio — Complete Supabase PostgreSQL Schema + RLS
-- Run this entire script inside Supabase Dashboard -> SQL Editor.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Shared updated_at trigger function
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

-- ============================================================================
-- 1. PROFILES (1:1 with auth.users)
-- ============================================================================
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null default '',
  full_name text not null default '',
  avatar_url text not null default '',
  cover_url text not null default '',
  bio text not null default '',
  role text not null default 'customer' check (role in ('customer', 'seller', 'support_staff', 'email_admin', 'admin', 'super_admin')),
  marketing_consent boolean not null default true,
  ai_credits integer not null default 10,
  studio_plan text not null default 'free',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create or replace function public.protect_profile_sensitive_columns()
returns trigger
language plpgsql
as $$
begin
  if auth.role() = 'authenticated' then
    new.role := old.role;
    new.ai_credits := old.ai_credits;
    new.studio_plan := old.studio_plan;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_protect_sensitive on public.profiles;
create trigger trg_profiles_protect_sensitive
  before update on public.profiles
  for each row execute function public.protect_profile_sensitive_columns();

-- Automatically create a profile row whenever a new user signs up via Email or Google OAuth
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, marketing_consent)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', split_part(coalesce(new.email, 'user'), '@', 1)),
    coalesce(new.raw_user_meta_data->>'avatar_url', new.raw_user_meta_data->>'picture', ''),
    coalesce((new.raw_user_meta_data->>'marketing_consent')::boolean, true)
  )
  on conflict (id) do update
    set email = excluded.email,
        full_name = case when public.profiles.full_name = '' then excluded.full_name else public.profiles.full_name end;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ============================================================================
-- 2. SELLER PROFILES
-- ============================================================================
create table if not exists public.seller_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  store_name text not null,
  slug text not null unique,
  description text not null default '',
  country text not null default 'United States',
  payout_email text not null,
  payout_method text not null default 'PayPal',
  avatar_url text not null default '',
  cover_url text not null default '',
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'suspended')),
  followers_count integer not null default 0,
  rating numeric(3,2) not null default 5.00,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists trg_seller_profiles_updated_at on public.seller_profiles;
create trigger trg_seller_profiles_updated_at
  before update on public.seller_profiles
  for each row execute function public.set_updated_at();

create or replace function public.protect_seller_sensitive_columns()
returns trigger
language plpgsql
as $$
begin
  if auth.role() = 'authenticated' then
    new.status := old.status;
    new.rating := old.rating;
    new.followers_count := old.followers_count;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_seller_profiles_protect_sensitive on public.seller_profiles;
create trigger trg_seller_profiles_protect_sensitive
  before update on public.seller_profiles
  for each row execute function public.protect_seller_sensitive_columns();

-- ============================================================================
-- 3. DIGITAL PRODUCTS
-- ============================================================================
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  seller_id uuid references public.seller_profiles(id) on delete set null,
  local_product_id integer,
  title text not null,
  slug text not null unique,
  description text not null default '',
  category_slug text not null default 'graphics',
  event_name text not null default '',
  price numeric(10,2) not null check (price >= 0),
  discount_price numeric(10,2) check (discount_price is null or discount_price >= 0),
  thumbnail_url text not null default '',
  storage_file_path text not null default '',
  file_format text not null default 'ZIP',
  file_size_label text not null default '1.0 MB',
  license_type text not null default 'Commercial License',
  version text not null default '1.0.0',
  tags jsonb not null default '[]'::jsonb,
  features jsonb not null default '[]'::jsonb,
  status text not null default 'pending' check (status in ('draft', 'pending', 'published', 'rejected', 'archived')),
  sales_count integer not null default 0,
  download_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_products_user_id on public.products(user_id);
create index if not exists idx_products_category_status on public.products(category_slug, status);

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 4. ORDERS & ORDER ITEMS (DIGITAL DOWNLOAD ENTITLEMENTS)
-- ============================================================================
create table if not exists public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  order_number text not null unique,
  customer_name text not null default '',
  customer_email text not null default '',
  subtotal numeric(10,2) not null default 0,
  discount_amount numeric(10,2) not null default 0,
  coupon_code text not null default '',
  total_amount numeric(10,2) not null default 0,
  payment_provider text not null default 'paypal',
  payment_reference text not null default '',
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid', 'failed', 'refunded')),
  order_status text not null default 'pending',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_orders_user_id on public.orders(user_id);

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.set_updated_at();

create table if not exists public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id integer,
  product_uuid uuid references public.products(id) on delete set null,
  title text not null,
  price numeric(10,2) not null default 0,
  file_format text not null default 'ZIP',
  download_count integer not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_order_items_user_id on public.order_items(user_id);

-- ============================================================================
-- 5. WISHLIST ITEMS
-- ============================================================================
create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id integer not null,
  title text not null default '',
  price numeric(10,2) not null default 0,
  thumbnail_url text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  unique (user_id, product_id)
);

create index if not exists idx_wishlist_items_user_id on public.wishlist_items(user_id);

-- ============================================================================
-- 6. DESIGN STUDIO PROJECTS & EXPORTS
-- ============================================================================
create table if not exists public.studio_projects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  local_project_id integer,
  product_id integer,
  title text not null default 'Untitled Design',
  canvas_json text not null default '{}',
  preview_url text not null default '',
  preview_storage_path text not null default '',
  width integer not null default 1080,
  height integer not null default 1080,
  background_color text not null default '#FFFFFF',
  is_favorite boolean not null default false,
  edit_count integer not null default 1,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (user_id, local_project_id)
);

create index if not exists idx_studio_projects_user_id on public.studio_projects(user_id);

drop trigger if exists trg_studio_projects_updated_at on public.studio_projects;
create trigger trg_studio_projects_updated_at
  before update on public.studio_projects
  for each row execute function public.set_updated_at();

create table if not exists public.studio_exports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  project_id uuid references public.studio_projects(id) on delete set null,
  title text not null default 'Customized Design',
  format text not null default 'png',
  width integer not null default 1080,
  height integer not null default 1080,
  storage_path text not null default '',
  file_size_bytes bigint not null default 0,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_studio_exports_user_id on public.studio_exports(user_id);

-- ============================================================================
-- 7. USER UPLOADED FILES & WORKSPACE NOTES
-- ============================================================================
create table if not exists public.user_files (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bucket_name text not null default 'app-files',
  folder text not null default 'attachments',
  file_path text not null,
  file_name text not null,
  mime_type text not null default 'application/octet-stream',
  file_size_bytes bigint not null default 0,
  public_url text,
  created_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_user_files_user_id on public.user_files(user_id);

create table if not exists public.user_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default 'Design Note',
  content text not null default '',
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_user_notes_user_id on public.user_notes(user_id);

drop trigger if exists trg_user_notes_updated_at on public.user_notes;
create trigger trg_user_notes_updated_at
  before update on public.user_notes
  for each row execute function public.set_updated_at();

-- ============================================================================
-- 8. ROW LEVEL SECURITY (RLS) POLICIES FOR ALL TABLES
-- ============================================================================
alter table public.profiles enable row level security;
alter table public.seller_profiles enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.studio_projects enable row level security;
alter table public.studio_exports enable row level security;
alter table public.user_files enable row level security;
alter table public.user_notes enable row level security;

-- Profiles: users can view and update only their own profile
drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select using (auth.uid() = id);

drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert with check (
    auth.uid() = id
    and role = 'customer'
    and ai_credits = 10
    and studio_plan = 'free'
  );

drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update using (auth.uid() = id) with check (auth.uid() = id);

-- Seller profiles: owners manage their store; approved stores visible publicly
drop policy if exists "seller_profiles_select" on public.seller_profiles;
create policy "seller_profiles_select" on public.seller_profiles
  for select using (status = 'approved' or auth.uid() = user_id);

drop policy if exists "seller_profiles_insert_own" on public.seller_profiles;
create policy "seller_profiles_insert_own" on public.seller_profiles
  for insert with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "seller_profiles_update_own" on public.seller_profiles;
create policy "seller_profiles_update_own" on public.seller_profiles
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- Products: published items readable publicly; owners CRUD their own items
drop policy if exists "products_select_published_or_own" on public.products;
create policy "products_select_published_or_own" on public.products
  for select using (status = 'published' or auth.uid() = user_id);

drop policy if exists "products_insert_own" on public.products;
create policy "products_insert_own" on public.products
  for insert with check (auth.uid() = user_id);

drop policy if exists "products_update_own" on public.products;
create policy "products_update_own" on public.products
  for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "products_delete_own" on public.products;
create policy "products_delete_own" on public.products
  for delete using (auth.uid() = user_id);

-- User-owned private tables (orders, order_items, wishlist_items, studio_projects, studio_exports, user_files, user_notes)
drop policy if exists "orders_own_all" on public.orders;
create policy "orders_own_all" on public.orders
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "order_items_own_all" on public.order_items;
create policy "order_items_own_all" on public.order_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "wishlist_items_own_all" on public.wishlist_items;
create policy "wishlist_items_own_all" on public.wishlist_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "studio_projects_own_all" on public.studio_projects;
create policy "studio_projects_own_all" on public.studio_projects
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "studio_exports_own_all" on public.studio_exports;
create policy "studio_exports_own_all" on public.studio_exports
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "user_files_own_all" on public.user_files;
create policy "user_files_own_all" on public.user_files
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "user_notes_own_all" on public.user_notes;
create policy "user_notes_own_all" on public.user_notes
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ============================================================================
-- 9. SUPABASE STORAGE BUCKET & STRICT USER-FOLDER ISOLATION POLICIES
-- Bucket: 'app-files' (private; users can only access paths under `<uid>/...`)
-- Note: If your bucket ID in Dashboard is named slightly differently (e.g. `app file`
-- or `files`), replace `'app-files'` below with that exact bucket ID.
-- ============================================================================
insert into storage.buckets (id, name, public)
values ('app-files', 'app-files', false)
on conflict (id) do nothing;

drop policy if exists "app_files_select_own_folder" on storage.objects;
create policy "app_files_select_own_folder"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'app-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "app_files_insert_own_folder" on storage.objects;
create policy "app_files_insert_own_folder"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'app-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "app_files_update_own_folder" on storage.objects;
create policy "app_files_update_own_folder"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'app-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'app-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "app_files_delete_own_folder" on storage.objects;
create policy "app_files_delete_own_folder"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'app-files'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
