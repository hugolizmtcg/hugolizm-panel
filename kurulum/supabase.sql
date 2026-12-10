-- hugolizm.tcg panel: Supabase SQL Editor'a yapıştırıp "Run" de.
create table if not exists public.hugolizm_veri (
  user_id uuid primary key references auth.users (id) on delete cascade,
  veri jsonb not null,
  guncelleme timestamptz not null default now()
);
alter table public.hugolizm_veri enable row level security;
-- Herkes sadece kendi verisini görür ve değiştirir
drop policy if exists "kendi verim" on public.hugolizm_veri;
create policy "kendi verim" on public.hugolizm_veri
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- Yeni Supabase projeleri tabloya otomatik izin vermiyor: giriş yapmış kullanıcıya izin ver
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.hugolizm_veri to authenticated;
