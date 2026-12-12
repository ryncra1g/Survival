-- "Last used" gets its own column (PR I). updated_at keeps meaning "answers last changed" (the edit flow picks the latest
-- questionnaire by it); last_used_at is written when a plan is opened or used and drives the 30-day deletion together with
-- updated_at (the later of the two counts). Backward compatible: existing rows start at their updated_at, and code from
-- before this migration simply ignores the column. Apply it with 0001-0011; no re-seed is needed.
alter table questionnaires add column if not exists last_used_at timestamptz;
update questionnaires set last_used_at = updated_at where last_used_at is null;
alter table questionnaires alter column last_used_at set default now();
alter table questionnaires alter column last_used_at set not null;
