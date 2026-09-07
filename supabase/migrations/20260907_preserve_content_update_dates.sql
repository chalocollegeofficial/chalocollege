-- Follow-up to the existing timestamp migrations. Leave applied migrations intact.
-- Existing columns, triggers, and stored timestamps are preserved.
-- College and PG saves only advance updated_at when content actually changes.
-- Blogs retain the content-specific trigger installed by the provenance migration.

create or replace function public.set_row_updated_at()
returns trigger
language plpgsql
as $$
begin
  if (to_jsonb(new) - 'updated_at') is distinct from
     (to_jsonb(old) - 'updated_at') then
    new.updated_at = now();
  else
    new.updated_at = old.updated_at;
  end if;
  return new;
end;
$$;
