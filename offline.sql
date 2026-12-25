create table if not exists public.alm_ops(id uuid primary key);
alter table public.alm_ops enable row level security;
revoke all on public.alm_ops from anon, authenticated;

create or replace function public.alm_apply(p_op uuid,p_fn text,p_args jsonb,p_at timestamptz)
returns void language plpgsql security definer set search_path=public as $$
declare a jsonb:=p_args; n int;
begin
  if alm_my_role() is null then raise exception 'ፍቃድ የለም'; end if;
  insert into alm_ops values(p_op) on conflict do nothing;
  if not found then return; end if;
  if p_fn='sell' then
    perform alm_sell((a->>'p_item')::bigint,(a->>'p_qty')::numeric,(a->>'p_paid')::numeric,a->>'p_customer',a->>'p_phone');
    update alm_sales set at=p_at where id=currval(pg_get_serial_sequence('public.alm_sales','id'));
  elsif p_fn='pay' then
    perform alm_pay((select id from alm_debts where lower(customer)=lower(trim(a->>'p_customer')) limit 1),(a->>'p_amount')::numeric);
    update alm_payments set at=p_at where id=currval(pg_get_serial_sequence('public.alm_payments','id'));
  elsif p_fn='register' then
    perform alm_register(a->>'p_name',a->>'p_phone',a->>'p_note',(a->>'p_debt')::numeric);
  elsif p_fn='item' then
    perform alm_save_item((a->>'p_id')::bigint,a->>'p_name',a->>'p_unit',(a->>'p_price')::numeric,(a->>'p_cost')::numeric,(a->>'p_add')::numeric);
  else raise exception 'ያልታወቀ';
  end if;
end $$;

notify pgrst, 'reload schema';
