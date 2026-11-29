-- Live plan (PR 1b): a version on each plan, so "I have this" changes are saved only if the plan hasn't changed since the
-- client's copy (UPDATE ... WHERE version = n). Plans that were never rebuilt stay at 0. Not applied by the build:
-- it is a pre-launch step for the owner (docs/LAUNCH_PLAN.md); CI applies it to a local Postgres.
alter table plans add column if not exists version integer not null default 0;
