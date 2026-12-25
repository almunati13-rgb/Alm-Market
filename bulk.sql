create table if not exists public.alm_ops(id uuid primary key);
alter table public.alm_ops enable row level security;
revoke all on public.alm_ops from anon, authenticated;
alter table public.items add column if not exists bulk_unit text,
  add column if not exists bulk_size numeric, add column if not exists bulk_price numeric;

drop function if exists public.alm_sell(bigint,numeric,numeric,text,text);
create or replace function public.alm_sell(p_item bigint,p_qty numeric,p_paid numeric,p_customer text,p_phone text,p_bulk boolean default false)
returns void language plpgsql security definer set search_path=public as $$
declare it items; t numeric; cr numeric; d bigint; s bigint;
begin
  if alm_my_role() is null then raise exception 'ፍቃድ የለም'; end if;
  select * into it from items where id=p_item for update;
  if it.id is null or p_qty is null or p_qty<=0 or p_qty>it.qty then raise exception 'መጠኑንና ክምችቱን አረጋግጥ'; end if;
  if p_bulk and (it.bulk_size is null or it.bulk_price is null) then raise exception 'የጅምላ ዋጋ የለም'; end if;
  t:=round(case when p_bulk then it.bulk_price*p_qty/it.bulk_size else it.price*p_qty end,2);
  cr:=t-coalesce(p_paid,t);
  if cr<0 or cr>t then raise exception 'የተከፈለው መጠን ትክክል አይደለም'; end if;
  if cr>0 then
    if coalesce(trim(p_customer),'')='' then raise exception 'የደንበኛ ስም አስገባ'; end if;
    insert into alm_debts(customer,phone,total) values(trim(p_customer),p_phone,cr)
      on conflict(customer) do update set total=alm_debts.total+cr returning id into d;
  end if;
  update items set qty=qty-p_qty where id=p_item;
  insert into alm_sales(item_id,name,qty,total,credit,debt_id) values(p_item,it.name,p_qty,t,cr,d) returning id into s;
  insert into alm_sale_costs values(s,coalesce((select cost from alm_costs where item_id=p_item),0)*p_qty);
end $$;

create or replace function public.alm_apply(p_op uuid,p_fn text,p_args jsonb,p_at timestamptz)
returns void language plpgsql security definer set search_path=public as $$
declare a jsonb:=p_args; n int;
begin
  if alm_my_role() is null then raise exception 'ፍቃድ የለም'; end if;
  insert into alm_ops values(p_op) on conflict do nothing;
  if not found then return; end if;
  if p_fn='sell' then
    perform alm_sell((a->>'p_item')::bigint,(a->>'p_qty')::numeric,(a->>'p_paid')::numeric,a->>'p_customer',a->>'p_phone',coalesce((a->>'p_bulk')::boolean,false));
    update alm_sales set at=p_at where id=currval(pg_get_serial_sequence('public.alm_sales','id'));
  elsif p_fn='pay' then
    perform alm_pay((select id from alm_debts where lower(customer)=lower(trim(a->>'p_customer')) limit 1),(a->>'p_amount')::numeric);
    update alm_payments set at=p_at where id=currval(pg_get_serial_sequence('public.alm_payments','id'));
  elsif p_fn='register' then
    perform alm_register(a->>'p_name',a->>'p_phone',a->>'p_note',(a->>'p_debt')::numeric);
  elsif p_fn='item' then
    perform alm_save_item((a->>'p_id')::bigint,a->>'p_name',a->>'p_unit',(a->>'p_price')::numeric,(a->>'p_cost')::numeric,(a->>'p_add')::numeric);
    if a ? 'b_unit' then
      update items set bulk_unit=nullif(a->>'b_unit',''),bulk_size=(a->>'b_size')::numeric,bulk_price=(a->>'b_price')::numeric where id=(a->>'p_id')::bigint;
    end if;
  else raise exception 'ያልታወቀ';
  end if;
end $$;

notify pgrst, 'reload schema';
