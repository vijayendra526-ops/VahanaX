-- Transport essentials: document expiry + reject reason, rating averages,
-- account deletion. Admin rates already live in rate_config (0001) and are
-- read by the farmer app; no schema change needed for that.
-- Run once in Supabase Dashboard -> SQL Editor (after 0011). Safe to re-run.

alter table public.drivers
  add column if not exists rc_expiry_date date,
  add column if not exists licence_expiry_date date,
  add column if not exists insurance_expiry_date date,
  add column if not exists documents_reject_reason text
    check (documents_reject_reason is null or length(documents_reject_reason) <= 300),
  add column if not exists rating_count int not null default 0;

alter table public.profiles
  add column if not exists rating numeric(2,1),
  add column if not exists rating_count int not null default 0,
  add column if not exists deleted_at timestamptz;

-- Rating averages: recompute the rated user's average on any rating change.
-- Drivers keep theirs on drivers.rating; farmers on profiles.rating.
create or replace function public.recompute_rating(target uuid)
returns void language plpgsql security definer set search_path = public as $$
declare avg_stars numeric; n int;
begin
  select round(avg(stars)::numeric, 1), count(*) into avg_stars, n
    from public.ratings where to_user = target;
  update public.profiles
     set rating = avg_stars, rating_count = coalesce(n, 0)
   where id = target;
  update public.drivers
     set rating = coalesce(avg_stars, 5.0), rating_count = coalesce(n, 0)
   where id = target;
end;
$$;

create or replace function public.ratings_recompute()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then perform public.recompute_rating(old.to_user); end if;
  if tg_op in ('INSERT', 'UPDATE') then perform public.recompute_rating(new.to_user); end if;
  return coalesce(new, old);
end;
$$;
drop trigger if exists ratings_recompute_avg on public.ratings;
create trigger ratings_recompute_avg
  after insert or update or delete on public.ratings
  for each row execute function public.ratings_recompute();

-- Backfill existing ratings.
do $$
declare u uuid;
begin
  for u in select distinct to_user from public.ratings loop
    perform public.recompute_rating(u);
  end loop;
end $$;

-- Document guard v2: expiry blocks going online; drivers cannot set the
-- reject reason or their own rating (admin / service role / rating trigger
-- bypass via pg_trigger_depth).
create or replace function public.guard_driver_documents()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  is_admin boolean := exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  );
begin
  if pg_trigger_depth() > 1 then
    return new; -- ratings recompute trigger updating drivers.rating
  end if;
  if auth.uid() is not null and not is_admin then
    if (new.documents_status in ('approved','rejected')
          and new.documents_status is distinct from old.documents_status)
       or (new.rc_document_status in ('approved','rejected')
          and new.rc_document_status is distinct from old.rc_document_status)
       or (new.licence_document_status in ('approved','rejected')
          and new.licence_document_status is distinct from old.licence_document_status)
       or (new.insurance_document_status in ('approved','rejected')
          and new.insurance_document_status is distinct from old.insurance_document_status)
       or (new.is_verified and not old.is_verified)
       or (new.documents_reject_reason is distinct from old.documents_reject_reason
           and new.documents_reject_reason is not null)
       or (new.rating is distinct from old.rating)
       or (new.rating_count is distinct from old.rating_count) then
      raise exception 'Documents can only be approved or rejected by the VahanaX team.';
    end if;
  end if;
  if new.is_online then
    if new.documents_status <> 'approved'
       or new.rc_document_path is null
       or new.licence_document_path is null
       or new.insurance_document_path is null then
      raise exception 'Documents must be uploaded and approved before going online.';
    end if;
    if (new.rc_expiry_date is not null and new.rc_expiry_date < current_date)
       or (new.licence_expiry_date is not null and new.licence_expiry_date < current_date)
       or (new.insurance_expiry_date is not null and new.insurance_expiry_date < current_date) then
      raise exception 'A document has expired. Please upload the renewed document.';
    end if;
  end if;
  return new;
end;
$$;
-- Trigger already exists from 0008 (drivers_guard_documents); keep it.

-- Rides gating also requires unexpired documents.
create or replace function public.is_online_driver()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from drivers d
    where d.id = auth.uid() and d.is_online
      and d.documents_status = 'approved'
      and d.rc_document_path is not null
      and d.licence_document_path is not null
      and d.insurance_document_path is not null
      and (d.rc_expiry_date is null or d.rc_expiry_date >= current_date)
      and (d.licence_expiry_date is null or d.licence_expiry_date >= current_date)
      and (d.insurance_expiry_date is null or d.insurance_expiry_date >= current_date)
  );
$$;

-- Anyone whose document already expired goes offline.
update public.drivers set is_online = false
 where is_online
   and ((rc_expiry_date is not null and rc_expiry_date < current_date)
     or (licence_expiry_date is not null and licence_expiry_date < current_date)
     or (insurance_expiry_date is not null and insurance_expiry_date < current_date));

-- Account deletion (app: Account -> Delete account). Anonymises the profile
-- and removes device/support data; booking records stay for legal/safety.
create or replace function public.delete_my_account()
returns void language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Not signed in.'; end if;
  delete from public.push_tokens where user_id = uid;
  update public.drivers set is_online = false where id = uid;
  update public.vehicles set is_active = false where driver_id = uid;
  update public.profiles
     set full_name = null,
         phone = 'deleted-' || uid::text,
         rating = null, rating_count = 0,
         deleted_at = now()
   where id = uid;
end;
$$;
grant execute on function public.delete_my_account() to authenticated;
