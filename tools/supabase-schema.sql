create table if not exists public.results (
  id bigint generated always as identity primary key,
  client_id uuid not null unique,
  nick text not null,
  score integer not null,
  lv integer not null default 1,
  src text not null default 'pc',
  played_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists results_rank_idx on public.results (score desc, played_at asc);

alter table public.results enable row level security;

create or replace function public.submit_result(
  p_client_id uuid,
  p_nick text,
  p_score integer,
  p_lv integer,
  p_src text,
  p_played_at timestamptz
) returns json
language plpgsql
security definer
set search_path = public
as $$
declare
  r public.results;
  rk integer;
  tot integer;
begin
  insert into public.results (client_id, nick, score, lv, src, played_at)
  values (
    p_client_id,
    left(coalesce(nullif(btrim(p_nick), ''), '이름 없음'), 20),
    greatest(coalesce(p_score, 0), 0),
    coalesce(p_lv, 1),
    left(coalesce(p_src, 'pc'), 10),
    coalesce(p_played_at, now())
  )
  on conflict (client_id) do nothing;

  select * into r from public.results where client_id = p_client_id;
  select count(*) + 1 into rk from public.results
    where score > r.score or (score = r.score and played_at < r.played_at);
  select count(*) into tot from public.results;

  return json_build_object('no', r.id, 'rank', rk, 'total', tot);
end;
$$;

create or replace function public.get_ranking(p_limit integer default 5)
returns table (nick text, score integer, lv integer, played_at timestamptz, client_id uuid)
language sql
stable
security definer
set search_path = public
as $$
  select nick, score, lv, played_at, client_id
  from public.results
  order by score desc, played_at asc
  limit least(greatest(coalesce(p_limit, 5), 1), 100);
$$;

revoke all on function public.submit_result(uuid, text, integer, integer, text, timestamptz) from public;
revoke all on function public.get_ranking(integer) from public;
grant execute on function public.submit_result(uuid, text, integer, integer, text, timestamptz) to anon, authenticated;
grant execute on function public.get_ranking(integer) to anon, authenticated;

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
