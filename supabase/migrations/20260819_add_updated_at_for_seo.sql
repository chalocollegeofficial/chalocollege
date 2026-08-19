-- Keeps sitemap lastmod values tied to real content changes.
-- Safe to run multiple times.

create or replace function public.set_row_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

alter table if exists public.colleges
  add column if not exists updated_at timestamptz default now();

alter table if exists public.blogs
  add column if not exists updated_at timestamptz default now();

alter table if exists public.pg_listings
  add column if not exists updated_at timestamptz default now();

update public.colleges set updated_at = coalesce(updated_at, created_at, now()) where updated_at is null;
update public.blogs set updated_at = coalesce(updated_at, created_at, now()) where updated_at is null;
update public.pg_listings set updated_at = coalesce(updated_at, created_at, now()) where updated_at is null;

drop trigger if exists set_colleges_updated_at on public.colleges;
create trigger set_colleges_updated_at
before update on public.colleges
for each row execute function public.set_row_updated_at();

drop trigger if exists set_blogs_updated_at on public.blogs;
create trigger set_blogs_updated_at
before update on public.blogs
for each row execute function public.set_row_updated_at();

drop trigger if exists set_pg_listings_updated_at on public.pg_listings;
create trigger set_pg_listings_updated_at
before update on public.pg_listings
for each row execute function public.set_row_updated_at();

