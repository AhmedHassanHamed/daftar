-- دفتر — إعداد قاعدة البيانات على Supabase (شغّله مرة واحدة في SQL Editor)
-- كل حساب تاجر بيشوف صفه هو بس. مفيش أي وصول عام للبيانات.

create table if not exists public.daftar_stores (
  id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.daftar_stores enable row level security;
drop policy if exists "daftar own select" on public.daftar_stores;
drop policy if exists "daftar own insert" on public.daftar_stores;
drop policy if exists "daftar own update" on public.daftar_stores;
create policy "daftar own select" on public.daftar_stores for select using (auth.uid() = id);
create policy "daftar own insert" on public.daftar_stores for insert with check (auth.uid() = id);
create policy "daftar own update" on public.daftar_stores for update using (auth.uid() = id) with check (auth.uid() = id);

-- صفحات الإثبات العامة: صف لكل ملصق، بيتقرأ بالتوكن بس عن طريق دالة، مفيش سرد للصفوف.
create table if not exists public.daftar_shares (
  token text primary key,
  owner_id uuid references auth.users(id) on delete cascade,
  payload jsonb not null,
  created_at timestamptz not null default now()
);
alter table public.daftar_shares enable row level security;
drop policy if exists "daftar share insert" on public.daftar_shares;
drop policy if exists "daftar share update" on public.daftar_shares;
create policy "daftar share insert" on public.daftar_shares for insert with check (auth.uid() = owner_id);
create policy "daftar share update" on public.daftar_shares for update using (auth.uid() = owner_id) with check (auth.uid() = owner_id);

create or replace function public.daftar_get_share(t text)
returns jsonb
language sql
security definer
set search_path = public
as $$ select payload from public.daftar_shares where token = t limit 1 $$;

revoke all on function public.daftar_get_share(text) from public;
grant execute on function public.daftar_get_share(text) to anon, authenticated;
