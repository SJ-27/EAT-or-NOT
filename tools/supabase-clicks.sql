create table if not exists public.link_clicks (
  k text not null,
  src text not null default 'web',
  label text not null default '',
  n bigint not null default 0,
  last_at timestamptz not null default now(),
  primary key (k, src)
);

alter table public.link_clicks enable row level security;

create or replace function public.hit_links(p_items jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  it jsonb;
  c integer := 0;
begin
  if jsonb_typeof(p_items) <> 'array' then return 0; end if;
  for it in select * from jsonb_array_elements(p_items) limit 200 loop
    insert into public.link_clicks (k, src, label, n, last_at)
    values (
      left(coalesce(it->>'k', ''), 80),
      left(coalesce(nullif(it->>'s', ''), 'web'), 10),
      left(coalesce(it->>'l', ''), 80),
      1,
      now()
    )
    on conflict (k, src) do update
      set n = public.link_clicks.n + 1, label = excluded.label, last_at = now();
    c := c + 1;
  end loop;
  return c;
end;
$$;

create or replace function public.get_link_clicks()
returns table (k text, src text, label text, n bigint, last_at timestamptz)
language sql
stable
security definer
set search_path = public
as $$
  select k, src, label, n, last_at from public.link_clicks order by n desc;
$$;

revoke all on function public.hit_links(jsonb) from public;
revoke all on function public.get_link_clicks() from public;
grant execute on function public.hit_links(jsonb) to anon, authenticated;
grant execute on function public.get_link_clicks() to anon, authenticated;
