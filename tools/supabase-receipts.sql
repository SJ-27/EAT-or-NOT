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
