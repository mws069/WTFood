-- Milestone 8: Lab runs, item matching and the Google Lens baseline.

-- Which photos a run covers, whether it may reuse earlier results of the same
-- photo (same approach and config), and when it was finished.
alter table public.runs
  add column test_case_ids bigint[] not null default '{}',
  add column use_cache boolean not null default true,
  add column finished_at timestamptz,
  add constraint runs_notes_length check (char_length(notes) <= 1000);

-- One result per photo and run. cached_from: the earlier result this one was
-- copied from (no new model call, so latency and cost are the original ones).
alter table public.run_results
  add column created_at timestamptz not null default now(),
  add column cached_from bigint references public.run_results (id) on delete set null,
  add constraint run_results_once unique (run_id, test_case_id);
create index run_results_cached_from_idx on public.run_results (cached_from);

-- Manual corrections of the automatic item matching, the "name correct" ticks
-- (translation accuracy) and the Google Lens baseline answers.
-- manual = false: predicted_index is only stored for the record; matching is
-- recomputed automatically. manual = true: predicted_index wins (null = the
-- approach missed this item).
alter table public.item_matches
  add column manual boolean not null default false,
  add column lens_noticed boolean,
  add column updated_by uuid references public.profiles (id) on delete set null default auth.uid(),
  add column updated_at timestamptz not null default now(),
  add constraint item_matches_once unique (run_result_id, gt_item_id);
create index item_matches_updated_by_idx on public.item_matches (updated_by);
