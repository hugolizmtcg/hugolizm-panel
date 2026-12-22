-- hugolizm paylaşım linkleri (master eksikleri, portföy): Supabase SQL Editor'a yapıştırıp "Run" de (bir kere).
-- Paylaştığın listeler bu tabloya yazılır. Linki bilen sadece o listeyi görür; liste listelenemez, sadece sen değiştirebilirsin.
create table if not exists public.paylasim (
  id text primary key check (id ~ '^[a-z0-9]{10,32}$'),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  veri jsonb not null,
  guncelleme timestamptz not null default now()
);
alter table public.paylasim enable row level security;
drop policy if exists "sahibi yonetir" on public.paylasim;
create policy "sahibi yonetir" on public.paylasim for all to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
-- herkese açık okuma sadece id ile (tüm paylaşımları listelemek mümkün değil)
create or replace function public.paylasim_oku(pid text) returns jsonb
language sql stable security definer set search_path = public as $$ select veri from public.paylasim where id = pid $$;
revoke all on function public.paylasim_oku(text) from public;
grant execute on function public.paylasim_oku(text) to anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.paylasim to authenticated;
