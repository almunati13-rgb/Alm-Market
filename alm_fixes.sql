begin;

-- 1) ቅናሽ ከዋጋ እንዳይበልጥ
create or replace function public.alm_apply(p_op uuid, p_fn text, p_args jsonb, p_at timestamptz)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare a jsonb:=p_args; d numeric:=coalesce((p_args->>'p_discount')::numeric,0); sid bigint;
begin
  if alm_my_role() is null then raise exception 'ፍቃድ የለም'; end if;
  insert into alm_ops values(p_op) on conflict do nothing;
  if not found then return; end if;
  if p_fn='sell' then
    if d<0 or coalesce((a->>'p_paid')::numeric,0)<0 then raise exception 'ቅናሹ ወይም ክፍያው ትክክል አይደለም'; end if;
    perform alm_sell((a->>'p_item')::bigint,(a->>'p_qty')::numeric,(a->>'p_paid')::numeric+d,
      a->>'p_customer',a->>'p_phone',coalesce((a->>'p_bulk')::boolean,false));
    sid:=currval(pg_get_serial_sequence('public.alm_sales','id'));
    if d>(select total from alm_sales where id=sid) then raise exception 'ቅናሹ ከዋጋው በላይ ነው'; end if;
    update alm_sales set at=p_at, total=total-d, discount=d, discount_reason=a->>'p_reason' where id=sid;
  elsif p_fn='pay' then
    perform alm_pay((select id from alm_debts where lower(trim(customer))=lower(trim(a->>'p_customer'))
      order by (total-paid) desc, id limit 1),(a->>'p_amount')::numeric);
    update alm_payments set at=p_at where id=currval(pg_get_serial_sequence('public.alm_payments','id'));
  elsif p_fn='register' then
    perform alm_register(a->>'p_name',a->>'p_phone',a->>'p_note',(a->>'p_debt')::numeric);
  elsif p_fn='item' then
    perform alm_save_item((a->>'p_id')::bigint,a->>'p_name',a->>'p_unit',(a->>'p_price')::numeric,
      (a->>'p_cost')::numeric,(a->>'p_add')::numeric);
    if a ? 'b_unit' then
      update items set bulk_unit=nullif(a->>'b_unit',''),bulk_size=(a->>'b_size')::numeric,bulk_price=(a->>'b_price')::numeric
      where id=coalesce((a->>'p_id')::bigint,(select id from items where trim(name)=trim(a->>'p_name')
        and deleted_at is null order by id desc limit 1));
    end if;
  else raise exception 'ያልታወቀ';
  end if;
end $function$;

-- 2) የተሰረዘ ዕቃ እንዳይሸጥ፤ 3) ስም በፊደል ትልቅነት እንዳይለያይ
create or replace function public.alm_sell(p_item bigint, p_qty numeric, p_paid numeric, p_customer text, p_phone text, p_bulk boolean default false)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare it items; t numeric; cr numeric; d bigint; s bigint;
begin
  if alm_my_role() is null then raise exception 'ፍቃድ የለም'; end if;
  select * into it from items where id=p_item and deleted_at is null for update;
  if it.id is null or p_qty is null or p_qty<=0 or p_qty>it.qty then raise exception 'መጠኑንና ክምችቱን አረጋግጥ'; end if;
  if p_bulk and (it.bulk_size is null or it.bulk_price is null) then raise exception 'የጅምላ ዋጋ የለም'; end if;
  t:=round(case when p_bulk then it.bulk_price*p_qty/it.bulk_size else it.price*p_qty end,2);
  cr:=t-coalesce(p_paid,t);
  if cr<0 or cr>t then raise exception 'የተከፈለው መጠን ትክክል አይደለም'; end if;
  if cr>0 then
    if coalesce(trim(p_customer),'')='' then raise exception 'የደንበኛ ስም አስገባ'; end if;
    select id into d from alm_debts where lower(trim(customer))=lower(trim(p_customer))
      order by (total-paid) desc, id limit 1;
    if d is null then
      insert into alm_debts(customer,phone,total) values(trim(p_customer),p_phone,cr)
        on conflict(customer) do update set total=alm_debts.total+excluded.total returning id into d;
    else
      update alm_debts set total=total+cr, phone=coalesce(nullif(p_phone,''),phone) where id=d;
    end if;
  end if;
  update items set qty=qty-p_qty where id=p_item;
  insert into alm_sales(item_id,name,qty,total,credit,debt_id) values(p_item,it.name,p_qty,t,cr,d) returning id into s;
  insert into alm_sale_costs values(s,coalesce((select cost from alm_costs where item_id=p_item),0)*p_qty);
end $function$;

-- 4) ባዶ ቁጥር
create or replace function public.alm_register(p_name text, p_phone text, p_note text, p_debt numeric)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare d bigint; amt numeric:=coalesce(p_debt,0);
begin
  if alm_my_role() is null then raise exception 'ፍቃድ የለም'; end if;
  if coalesce(trim(p_name),'')='' or amt<0 then raise exception 'ስምና መጠን አረጋግጥ'; end if;
  select id into d from alm_debts where lower(trim(customer))=lower(trim(p_name))
    order by (total-paid) desc, id limit 1;
  if d is null then
    insert into alm_debts(customer,phone,note,total) values(trim(p_name),p_phone,p_note,amt)
      on conflict(customer) do update set total=alm_debts.total+excluded.total,
      phone=coalesce(nullif(excluded.phone,''),alm_debts.phone);
  else
    update alm_debts set total=total+amt, phone=coalesce(nullif(p_phone,''),phone) where id=d;
  end if;
end $function$;

create or replace function public.alm_save_item(p_id bigint, p_name text, p_unit text, p_price numeric, p_cost numeric, p_add numeric)
returns void language plpgsql security definer set search_path to 'public' as $function$
declare i bigint:=p_id; q numeric:=coalesce(p_add,0);
begin
  if alm_my_role() is distinct from 'admin' then raise exception 'Admin ብቻ'; end if;
  if coalesce(trim(p_name),'')='' or p_price is null or p_price<=0 or p_cost<0 or q<0 then
    raise exception 'መረጃው ትክክል አይደለም'; end if;
  if i is null then
    insert into items(name,unit,price,qty) values(trim(p_name),p_unit,p_price,q) returning id into i;
  else
    update items set name=trim(p_name),unit=p_unit,price=p_price,qty=qty+q where id=i and deleted_at is null;
    if not found then raise exception 'ዕቃው አልተገኘም'; end if;
  end if;
  insert into alm_costs values(i,coalesce(p_cost,(select cost from alm_costs where item_id=i),0))
    on conflict(item_id) do update set cost=excluded.cost;
end $function$;

-- 5 እና 6) ስረዛ በታሪክ ይመዘገብ፣ መመለስም ይቻል
create or replace function public.alm_void_sale(p_sale bigint)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  perform alm_edit2('sale',p_sale,null);
end $function$;

create or replace function public.alm_del_debt(p_debt bigint)
returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  perform alm_edit2('debt',p_debt,null);
end $function$;

commit;

-- ተደጋግመው የተመዘገቡ ደንበኞችን ለማየት
select lower(trim(customer)) as name, count(*), sum(total-paid) as balance
from alm_debts group by 1 having count(*)>1;
