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

create table if not exists public.receipts (
  id bigint generated always as identity primary key,
  img text not null,
  no integer,
  src text not null default 'web',
  done boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.receipt_admin (
  id integer primary key default 1 check (id = 1),
  pw text not null
);

alter table public.receipts enable row level security;
alter table public.receipt_admin enable row level security;

create or replace function public.send_receipt(p_img text, p_no integer, p_src text)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  rid bigint;
  recent integer;
begin
  if p_img is null or length(p_img) > 600000 or left(p_img, 22) <> 'data:image/png;base64,' then
    return null;
  end if;
  select count(*) into recent from public.receipts where created_at > now() - interval '1 minute';
  if recent > 30 then return null; end if;
  insert into public.receipts (img, no, src) values (p_img, p_no, left(coalesce(p_src, 'web'), 10))
  returning id into rid;
  delete from public.receipts where created_at < now() - interval '3 days';
  return rid;
end;
$$;

create or replace function public.receipt_login(p_pw text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.receipt_admin where pw = p_pw);
$$;

create or replace function public.get_receipts(p_pw text, p_after bigint)
returns table (id bigint, img text, no integer, src text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.receipt_admin where pw = p_pw) then return; end if;
  return query
    select r.id, r.img, r.no, r.src, r.created_at from public.receipts r
    where r.id > coalesce(p_after, 0) and not r.done
    order by r.id asc limit 10;
end;
$$;

create or replace function public.done_receipt(p_pw text, p_id bigint)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from public.receipt_admin where pw = p_pw) then return false; end if;
  update public.receipts set done = true where id = p_id;
  return true;
end;
$$;

revoke all on function public.send_receipt(text, integer, text) from public;
revoke all on function public.receipt_login(text) from public;
revoke all on function public.get_receipts(text, bigint) from public;
revoke all on function public.done_receipt(text, bigint) from public;
grant execute on function public.send_receipt(text, integer, text) to anon, authenticated;
grant execute on function public.receipt_login(text) to anon, authenticated;
grant execute on function public.get_receipts(text, bigint) to anon, authenticated;
grant execute on function public.done_receipt(text, bigint) to anon, authenticated;
