-- Driver documents: RC, driving licence, insurance upload + review gating.
-- Run once in Supabase Dashboard -> SQL Editor. Safe to re-run.
--
-- Review flow: driver uploads all three documents in the app (status becomes
-- 'pending'). An admin reviews the files in Storage -> driver-documents and
-- approves by running (service role / SQL editor, NOT from the app):
--   update public.drivers
--      set documents_status = 'approved',
--          rc_document_status = 'approved',
--          licence_document_status = 'approved',
--          insurance_document_status = 'approved',
--          is_verified = true,
--          documents_reviewed_at = now()
--    where id = '<driver uuid>';
-- To reject, set the same statuses to 'rejected' (driver can re-upload,
-- which moves them back to 'pending').
-- Until documents_status = 'approved' the driver cannot go online and
-- cannot see or accept booking requests (enforced below, not just in UI).

alter table public.drivers
  add column if not exists rc_document_path text,
  add column if not exists licence_document_path text,
  add column if not exists insurance_document_path text,
  add column if not exists rc_document_status text not null default 'not_uploaded'
    check (rc_document_status in ('not_uploaded','pending','approved','rejected')),
  add column if not exists licence_document_status text not null default 'not_uploaded'
    check (licence_document_status in ('not_uploaded','pending','approved','rejected')),
  add column if not exists insurance_document_status text not null default 'not_uploaded'
    check (insurance_document_status in ('not_uploaded','pending','approved','rejected')),
  add column if not exists documents_status text not null default 'not_uploaded'
    check (documents_status in ('not_uploaded','pending','approved','rejected')),
  add column if not exists documents_reviewed_at timestamptz;

-- Private bucket: no public access. Files live at
-- driver-documents/<driver uuid>/<document>-<timestamp>.<ext>
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'driver-documents', 'driver-documents', false, 10485760,
  array['image/jpeg','image/png','image/webp','image/heic','image/heif']
)
on conflict (id) do update
  set public = false,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- A driver can upload / read / replace / delete only files in their own
-- folder. Admin review uses the dashboard / service role (bypasses RLS).
drop policy if exists "driver uploads own documents" on storage.objects;
create policy "driver uploads own documents" on storage.objects for insert
  to authenticated
  with check (
    bucket_id = 'driver-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "driver reads own documents" on storage.objects;
create policy "driver reads own documents" on storage.objects for select
  to authenticated
  using (
    bucket_id = 'driver-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "driver replaces own documents" on storage.objects;
create policy "driver replaces own documents" on storage.objects for update
  to authenticated
  using (
    bucket_id = 'driver-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'driver-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );
drop policy if exists "driver deletes own documents" on storage.objects;
create policy "driver deletes own documents" on storage.objects for delete
  to authenticated
  using (
    bucket_id = 'driver-documents'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

-- Guard: drivers update their own row (online flag, document paths), so
-- without this they could approve themselves through the API. Only an
-- admin profile or the service role / SQL editor (auth.uid() is null)
-- may set approved/rejected or is_verified. Going online requires
-- approved documents with all three files present.
create or replace function public.guard_driver_documents()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  is_admin boolean := exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.role = 'admin'
  );
begin
  if auth.uid() is not null and not is_admin then
    if (new.documents_status in ('approved','rejected')
          and new.documents_status is distinct from old.documents_status)
       or (new.rc_document_status in ('approved','rejected')
          and new.rc_document_status is distinct from old.rc_document_status)
       or (new.licence_document_status in ('approved','rejected')
          and new.licence_document_status is distinct from old.licence_document_status)
       or (new.insurance_document_status in ('approved','rejected')
          and new.insurance_document_status is distinct from old.insurance_document_status)
       or (new.is_verified and not old.is_verified) then
      raise exception 'Documents can only be approved or rejected by the VahanaX team.';
    end if;
  end if;
  if new.is_online and not old.is_online then
    if new.documents_status <> 'approved'
       or new.rc_document_path is null
       or new.licence_document_path is null
       or new.insurance_document_path is null then
      raise exception 'Documents must be uploaded and approved before going online.';
    end if;
  end if;
  return new;
end;
$$;
drop trigger if exists drivers_guard_documents on public.drivers;
create trigger drivers_guard_documents
  before update on public.drivers
  for each row execute function public.guard_driver_documents();

-- Rides gating at the data layer: the open-request read/accept policies
-- use is_online_driver(), so require approved documents there too. This
-- also covers a driver who was left online from before this migration.
create or replace function public.is_online_driver()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from drivers d
    where d.id = auth.uid() and d.is_online
      and d.documents_status = 'approved'
      and d.rc_document_path is not null
      and d.licence_document_path is not null
      and d.insurance_document_path is not null
  );
$$;

-- Anyone not yet approved must be offline until review passes.
update public.drivers set is_online = false where documents_status <> 'approved';
