-- Adds editorial provenance fields used by public pages and structured data.
-- Safe to run multiple times.

alter table if exists public.colleges
  add column if not exists data_source_url text,
  add column if not exists last_verified_at date;

alter table if exists public.blogs
  add column if not exists reviewed_by text,
  add column if not exists source_urls text[] not null default '{}'::text[],
  add column if not exists updated_at timestamptz;

update public.blogs
set updated_at = coalesce(updated_at, created_at, now())
where updated_at is null;

alter table if exists public.blogs
  alter column updated_at set default now();

comment on column public.colleges.data_source_url is
  'Official college website or other primary source used to verify this profile.';
comment on column public.colleges.last_verified_at is
  'Date on which the published college information was last checked against its source.';
comment on column public.blogs.reviewed_by is
  'Name of the editor or subject-matter reviewer who checked the article.';
comment on column public.blogs.source_urls is
  'Primary references used to research or verify the article.';

-- A like is engagement, not an editorial change. Preserve the article's real
-- updated date when only likes_count changes so public dates and dateModified
-- remain trustworthy.
create or replace function public.set_blog_content_updated_at()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - array['updated_at', 'likes_count'])
    is distinct from
    (to_jsonb(old) - array['updated_at', 'likes_count']) then
    new.updated_at = now();
  else
    new.updated_at = old.updated_at;
  end if;
  return new;
end;
$$;

drop trigger if exists set_blogs_updated_at on public.blogs;
create trigger set_blogs_updated_at
before update on public.blogs
for each row execute function public.set_blog_content_updated_at();
