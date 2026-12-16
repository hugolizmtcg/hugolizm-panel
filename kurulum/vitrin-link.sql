-- hugolizm vitrin linki: Supabase SQL Editor'a yapıştırıp "Run" de (bir kere).
-- Sadece vitrin ürünleri bu tabloya yazılır; linki bilen herkes okuyabilir, sadece sen değiştirebilirsin.
create table if not exists public.vitrin_yayin (
  user_id uuid primary key references auth.users (id) on delete cascade,
  veri jsonb not null,
  guncelleme timestamptz not null default now()
);
alter table public.vitrin_yayin enable row level security;
drop policy if exists "herkes okur" on public.vitrin_yayin;
create policy "herkes okur" on public.vitrin_yayin for select using (true);
drop policy if exists "sahibi yazar" on public.vitrin_yayin;
create policy "sahibi yazar" on public.vitrin_yayin for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
grant usage on schema public to anon, authenticated;
grant select on public.vitrin_yayin to anon, authenticated;
grant insert, update, delete on public.vitrin_yayin to authenticated;
