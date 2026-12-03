create table if not exists public.foodietrack_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.foodietrack_state enable row level security;
revoke all on public.foodietrack_state from anon, authenticated;
grant select, insert, update on public.foodietrack_state to authenticated;

drop policy if exists "Users manage their own FoodieTrack data" on public.foodietrack_state;
create policy "Users manage their own FoodieTrack data"
  on public.foodietrack_state
  for all
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
