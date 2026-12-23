-- Point-Virgule : base commune de l'équipe. À coller dans Supabase > SQL Editor, puis « Run ». On peut la relancer sans rien perdre.
-- AVANT DE LANCER : remplace les trois adresses tout en bas.

-- 1. Qui a le droit d'entrer
create table if not exists public.membres (email text primary key check (email = lower(email) and email like '%_@_%._%'), nom text not null check (length(nom) between 1 and 40));
alter table public.membres enable row level security;
revoke all on public.membres from anon, authenticated;

create or replace function public.est_membre() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join public.membres m on m.email = lower(u.email) where u.id = auth.uid() and u.email_confirmed_at is not null)
$$;
create or replace function public.equipe() returns table (id uuid, nom text) language sql stable security definer set search_path = '' as $$
  select u.id, m.nom from auth.users u join public.membres m on m.email = lower(u.email) where u.email_confirmed_at is not null and public.est_membre()
$$;
revoke execute on function public.est_membre(), public.equipe() from public, anon;
grant execute on function public.est_membre(), public.equipe() to authenticated;

-- 2. La bibliothèque : recettes, styles, leçons
create table if not exists public.elements (
  id uuid primary key default gen_random_uuid(),
  genre text not null check (genre in ('recette', 'style', 'lecon')),
  titre text not null check (length(titre) between 1 and 300),
  style text not null default '' check (length(style) <= 60),
  auteur uuid default auth.uid() references auth.users (id) on delete set null,
  fiche jsonb not null default '{}' check (length(fiche::text) < 60000),
  code jsonb not null default '{}' check (length(code::text) < 900000),
  planche text check (length(planche) < 200), apercu text check (length(apercu) < 200),
  supprime boolean not null default false,
  cree timestamptz not null default now(), maj timestamptz not null default now()
);
create index if not exists elements_maj on public.elements (maj);
create table if not exists public.avis (
  element uuid not null references public.elements (id) on delete cascade,
  membre uuid not null default auth.uid() references auth.users (id) on delete cascade,
  note smallint not null check (note between -1 and 1), pourquoi text not null default '' check (length(pourquoi) <= 500),
  maj timestamptz not null default now(), primary key (element, membre)
);
create table if not exists public.envois (
  id uuid primary key default gen_random_uuid(),
  de uuid not null default auth.uid() references auth.users (id) on delete cascade, a uuid not null references auth.users (id) on delete cascade,
  titre text not null check (length(titre) between 1 and 120), chemin text not null check (length(chemin) < 200), taille bigint not null default 0,
  recu boolean not null default false, cree timestamptz not null default now()
);

create or replace function public.dater() returns trigger language plpgsql set search_path = '' as $$ begin new.maj := clock_timestamp(); return new; end $$;
drop trigger if exists dater on public.elements; create trigger dater before insert or update on public.elements for each row execute function public.dater();
drop trigger if exists dater on public.avis; create trigger dater before insert or update on public.avis for each row execute function public.dater();

-- 3. Les droits : lire si on est membre, écrire seulement ce qui est à soi
alter table public.elements enable row level security; alter table public.avis enable row level security; alter table public.envois enable row level security;
revoke all on public.elements, public.avis, public.envois from anon, authenticated;
grant select, insert, update on public.elements, public.avis to authenticated;
grant select, insert on public.envois to authenticated; grant update (recu) on public.envois to authenticated;

drop policy if exists lire on public.elements; create policy lire on public.elements for select to authenticated using ((select public.est_membre()));
drop policy if exists ajouter on public.elements; create policy ajouter on public.elements for insert to authenticated with check ((select public.est_membre()) and auteur = (select auth.uid()));
drop policy if exists changer on public.elements; create policy changer on public.elements for update to authenticated using ((select public.est_membre()) and auteur = (select auth.uid())) with check (auteur = (select auth.uid()));
drop policy if exists lire on public.avis; create policy lire on public.avis for select to authenticated using ((select public.est_membre()));
drop policy if exists ajouter on public.avis; create policy ajouter on public.avis for insert to authenticated with check ((select public.est_membre()) and membre = (select auth.uid()));
drop policy if exists changer on public.avis; create policy changer on public.avis for update to authenticated using ((select public.est_membre()) and membre = (select auth.uid())) with check (membre = (select auth.uid()));
drop policy if exists lire on public.envois; create policy lire on public.envois for select to authenticated using ((select public.est_membre()) and (select auth.uid()) in (de, a));
drop policy if exists ajouter on public.envois; create policy ajouter on public.envois for insert to authenticated with check ((select public.est_membre()) and de = (select auth.uid()));
drop policy if exists changer on public.envois; create policy changer on public.envois for update to authenticated using ((select public.est_membre()) and a = (select auth.uid())) with check (a = (select auth.uid()));

-- 4. Les fichiers : biblio/<auteur>/… lisible par l'équipe, envois/<de>/<a>/… lisible par les deux
insert into storage.buckets (id, name, public, file_size_limit) values ('partage', 'partage', false, 52428800) on conflict (id) do update set public = false, file_size_limit = 52428800;
drop policy if exists pv_lire on storage.objects; create policy pv_lire on storage.objects for select to authenticated using (bucket_id = 'partage' and (select public.est_membre()) and ((storage.foldername(name))[1] = 'biblio' or (select auth.uid())::text in ((storage.foldername(name))[2], (storage.foldername(name))[3])));
drop policy if exists pv_ajouter on storage.objects; create policy pv_ajouter on storage.objects for insert to authenticated with check (bucket_id = 'partage' and (select public.est_membre()) and (storage.foldername(name))[1] in ('biblio', 'envois') and (storage.foldername(name))[2] = (select auth.uid())::text);
drop policy if exists pv_effacer on storage.objects; create policy pv_effacer on storage.objects for delete to authenticated using (bucket_id = 'partage' and (select public.est_membre()) and ((storage.foldername(name))[2] = (select auth.uid())::text or (storage.foldername(name))[1] = 'envois' and (storage.foldername(name))[3] = (select auth.uid())::text));

-- 5. Les nouvelles en direct
do $$ declare t text; begin foreach t in array array['elements', 'avis', 'envois'] loop
  if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then execute format('alter publication supabase_realtime add table public.%I', t); end if;
end loop; end $$;

-- 6. L'équipe : mets les vraies adresses, en minuscules, les mêmes que pour les comptes
insert into public.membres (email, nom) values
  ('ADRESSE-DE-VIRGILE', 'Virgile'),
  ('ADRESSE-DE-THEO', 'Théo'),
  ('ADRESSE-DE-MAX', 'Max')
on conflict (email) do update set nom = excluded.nom;

select nom, email from public.membres order by nom;
