-- Milestone 7: Lab part 1 (test photos and ground truth).

-- Private bucket for the Lab's test photos. User scan photos are never stored;
-- this bucket only holds photos the team uploads on purpose. 10 MB per file,
-- images only.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('lab-photos', 'lab-photos', false, 10485760, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

create policy "lab-photos: team reads" on storage.objects
  for select to authenticated
  using (bucket_id = 'lab-photos' and (select public.is_team()));
create policy "lab-photos: team uploads" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'lab-photos' and (select public.is_team()));
create policy "lab-photos: team updates" on storage.objects
  for update to authenticated
  using (bucket_id = 'lab-photos' and (select public.is_team()))
  with check (bucket_id = 'lab-photos' and (select public.is_team()));
create policy "lab-photos: team deletes" on storage.objects
  for delete to authenticated
  using (bucket_id = 'lab-photos' and (select public.is_team()));

-- SHA-256 of the uploaded photo: stops the same photo from being added twice
-- and lets the runs in milestone 8 cache results per image.
alter table public.test_cases add column photo_sha256 text unique check (photo_sha256 ~ '^[0-9a-f]{64}$');
alter table public.test_cases add column notes text check (char_length(notes) <= 1000);

-- Who entered each ground-truth item (for our contribution statements).
alter table public.gt_items add column created_by uuid references public.profiles (id) on delete set null default auth.uid();
alter table public.gt_items add column position int not null default 0;
create index on public.gt_items (created_by);

-- Part of our photos is used for testing, the rest only to extend the dish
-- knowledge base (A3), so A3 is never tested on photos it has learned from.
alter table public.test_cases add column split text not null default 'test' check (split in ('test', 'kb'));

-- Ground truth can be pre-filled by a model. It only counts in the metrics
-- once a team member has checked and corrected it.
alter table public.test_cases add column gt_status text not null default 'empty' check (gt_status in ('empty', 'suggested', 'checked'));
alter table public.test_cases add column checked_by uuid references public.profiles (id) on delete set null;
alter table public.test_cases add column checked_at timestamptz;
create index on public.test_cases (checked_by);

alter table public.gt_items add column source text not null default 'manual' check (source in ('manual', 'model'));
