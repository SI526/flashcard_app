-- BrainHop database setup.
-- Run this once in Supabase: Dashboard → SQL Editor → New query → paste → Run.
-- Keep this file in the repo so everyone knows how the database is set up.

-- ─── Tables ─────────────────────────────────────────────────────────────

-- One row per deck. `user_id` is filled in automatically with whoever is
-- logged in (auth.uid()), so the app never has to send it.
create table if not exists public.decks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null,
  description text not null default '',
  created_at  timestamptz not null default now()
);

-- One row per card. `deck_id` links it to its deck; deleting a deck deletes
-- its cards (on delete cascade). `position` keeps cards in the order they were made.
create table if not exists public.cards (
  id         uuid primary key default gen_random_uuid(),
  deck_id    uuid not null references public.decks (id) on delete cascade,
  term       text not null,
  answer     text not null,
  position   integer not null default 0,
  created_at timestamptz not null default now()
);

-- "Star key terms": the user marked this card as important. Stars belong to the
-- card, so they show the same on the deck page and while studying.
-- (A separate statement so databases made before this column existed get it too.)
alter table public.cards add column if not exists starred boolean not null default false;

-- How far the user got studying each deck, shown as a badge in the library.
-- (alter table, so databases made before this column existed get it too)
alter table public.decks
  add column if not exists status text not null default 'not_started'
  check (status in ('not_started', 'in_progress', 'reviewed'));

-- Subject or topic tags, e.g. {"Biology", "Midterm"} (empty if none), from Create New Deck.
alter table public.decks add column if not exists tags text[] not null default '{}';

-- One row per day a user studied (flipped at least one card), for the study streak.
-- `day` is the calendar date in the account's saved time zone. The primary key
-- (user_id, day) means a day can only be saved once, however much they study.
create table if not exists public.study_days (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day        date not null,
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);

-- A study session saved partway through, so "Start studying" can resume it.
-- One row per user per deck. `remaining` is the card ids still to study, in order
-- (so a shuffled order is kept); the first one is the card they were on.
-- `card_ids` is every card in the deck when it was saved, so cards added later
-- can be told apart from cards already studied. Deleting the deck deletes this too.
create table if not exists public.study_sessions (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id    uuid not null references public.decks (id) on delete cascade,
  remaining  jsonb not null,
  card_ids   jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (user_id, deck_id)
);

-- Which cards in a saved session were marked "Know" and which "Still learning",
-- so a resumed session keeps both counts. (alter table, so databases made before
-- these columns existed get them too)
alter table public.study_sessions add column if not exists known    jsonb not null default '[]'::jsonb;
alter table public.study_sessions add column if not exists learning jsonb not null default '[]'::jsonb;
-- The "10 cards done!" celebrations already shown in this session (e.g. [10, 20]),
-- so leaving and resuming never shows the same one twice.
alter table public.study_sessions add column if not exists milestones jsonb not null default '[]'::jsonb;

-- ─── Access ─────────────────────────────────────────────────────────────

-- We turned off "automatically expose new tables", so logged-in users need
-- explicit permission to reach these tables at all. Logged-out visitors get none.
grant select, insert, update, delete on public.decks to authenticated;
grant select, insert, update, delete on public.cards to authenticated;
-- Study days are only ever added and read, never changed or deleted by the app.
grant select, insert on public.study_days to authenticated;
-- Saved sessions are added, updated as they study, and deleted when finished.
grant select, insert, update, delete on public.study_sessions to authenticated;

-- ─── Row level security: users only see their own data ──────────────────

alter table public.decks enable row level security;
alter table public.cards enable row level security;
alter table public.study_days enable row level security;
alter table public.study_sessions enable row level security;

-- Saved sessions: you can only touch your own.
drop policy if exists "Users manage their own study sessions" on public.study_sessions;
create policy "Users manage their own study sessions"
  on public.study_sessions
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Study days: you can only read or add days where user_id is you.
drop policy if exists "Users manage their own study days" on public.study_days;
create policy "Users manage their own study days"
  on public.study_days
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Decks: you can only read, add, edit, or delete decks where user_id is you.
-- (drop ... if exists first, so this file can be run again safely)
drop policy if exists "Users manage their own decks" on public.decks;
create policy "Users manage their own decks"
  on public.decks
  for all
  to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- Cards: you can only touch cards that belong to one of your decks.
drop policy if exists "Users manage cards in their own decks" on public.cards;
create policy "Users manage cards in their own decks"
  on public.cards
  for all
  to authenticated
  using (
    exists (
      select 1 from public.decks
      where decks.id = cards.deck_id
        and decks.user_id = (select auth.uid())
    )
  )
  with check (
    exists (
      select 1 from public.decks
      where decks.id = cards.deck_id
        and decks.user_id = (select auth.uid())
    )
  );

-- ─── Community: public decks and display names ───────────────────────────

-- Public decks: hidden from everyone else until the owner makes them public.
alter table public.decks add column if not exists is_public boolean not null default false;
-- When it was made public (for "Recently Added").
alter table public.decks add column if not exists published_at timestamptz;
-- For a deck made with "Add to… → New deck": the Community set it was copied
-- from, so the same set can't be added as a new deck twice. Becomes empty if
-- that set is deleted.
alter table public.decks add column if not exists copied_from uuid
  references public.decks (id) on delete set null;

create table if not exists public.profiles (
  id   uuid primary key references auth.users (id) on delete cascade,
  name text not null default ''
);
grant select, insert, update on public.profiles to authenticated;
alter table public.profiles enable row level security;

drop policy if exists "Logged-in users can read names" on public.profiles;
create policy "Logged-in users can read names"
  on public.profiles for select to authenticated using (true);
drop policy if exists "Users manage their own profile" on public.profiles;
create policy "Users manage their own profile"
  on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

-- New sign-ups get a profile automatically, with the name and username they
-- signed up with. If someone grabbed the username a moment earlier (or it's
-- not allowed), the account is still made, just without a username; they can
-- pick one on Profile & Settings. (The username column is added further down.)
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  begin
    insert into public.profiles (id, name, username)
    values (
      new.id,
      coalesce(new.raw_user_meta_data ->> 'name', ''),
      nullif(new.raw_user_meta_data ->> 'username', '')
    );
  exception when unique_violation or check_violation then
    insert into public.profiles (id, name)
    values (new.id, coalesce(new.raw_user_meta_data ->> 'name', ''));
  end;
  return new;
end;
$$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- One-time copy for people who already have accounts.
insert into public.profiles (id, name)
select id, coalesce(raw_user_meta_data ->> 'name', '') from auth.users
on conflict (id) do nothing;

-- Any logged-in user can READ public decks and their cards (not edit or delete).
drop policy if exists "Logged-in users can read public decks" on public.decks;
create policy "Logged-in users can read public decks"
  on public.decks for select to authenticated using (is_public);
drop policy if exists "Logged-in users can read cards in public decks" on public.cards;
create policy "Logged-in users can read cards in public decks"
  on public.cards for select to authenticated
  using (exists (select 1 from public.decks
                 where decks.id = cards.deck_id and decks.is_public));

-- Username: the public name other users see on Community, the Leaderboard and
-- The Feed ("Hopper" until one is chosen). 3–20 letters, numbers or
-- underscores, and no two people can have the same one (ignoring upper/lower case).
alter table public.profiles add column if not exists username text;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username ~ '^[A-Za-z0-9_]{3,20}$');
create unique index if not exists profiles_username_unique
  on public.profiles (lower(username));

-- Privacy: other users may read only a profile's id and username, never the
-- full name. (The app gets your own name from your login, not this table.)
-- Adding and changing your own profile still works as before.
revoke select on public.profiles from authenticated;
grant select (id, username) on public.profiles to authenticated;

-- "Is this username free?" for the Create your username page, which people see
-- before they have an account (so logged-out visitors can call it too). It only
-- answers true or false; it never shows anyone's profile.
create or replace function public.username_available(wanted text)
returns boolean language sql stable security definer set search_path = '' as $$
  select not exists (
    select 1 from public.profiles where lower(username) = lower(wanted)
  );
$$;
revoke execute on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- ─── Leaderboard: study minutes ─────────────────────────────────────────

-- Minutes spent studying, one row per user per day. `day` is the user's own
-- calendar date. The app adds one minute at a time through add_study_minute().
create table if not exists public.study_minutes (
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day        date not null,
  minutes    integer not null default 0 check (minutes >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
-- Users can read their own rows; adding minutes only goes through the function
-- below, and other users' totals only through weekly_leaderboard().
grant select on public.study_minutes to authenticated;
alter table public.study_minutes enable row level security;
drop policy if exists "Users read their own study minutes" on public.study_minutes;
create policy "Users read their own study minutes"
  on public.study_minutes for select to authenticated
  using (user_id = (select auth.uid()));

-- Adds one minute to today for the logged-in user. It ignores calls less than
-- 50 seconds apart and stops at 24 hours a day, so minutes can't be faked by
-- calling it over and over. The day must be within a day of the server's date
-- (time zones differ).
create or replace function public.add_study_minute(study_day date)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  if study_day not between current_date - 1 and current_date + 1 then
    raise exception 'Invalid study day';
  end if;
  insert into public.study_minutes (user_id, day, minutes)
  values (auth.uid(), study_day, 1)
  on conflict (user_id, day) do update
    set minutes = least(public.study_minutes.minutes + 1, 1440),
        updated_at = now()
    where public.study_minutes.updated_at < now() - interval '50 seconds';
end;
$$;
revoke execute on function public.add_study_minute(date) from public, anon;
grant execute on function public.add_study_minute(date) to authenticated;

-- Everyone's total minutes for the week starting on `week_start` (a Sunday),
-- most minutes first. Only people with at least 1 minute are listed. Returns
-- usernames (empty if they haven't picked one; the app shows "Hopper") and
-- totals only, never full names or the daily rows.
create or replace function public.weekly_leaderboard(week_start date)
returns table (user_id uuid, name text, minutes integer)
language sql stable security definer set search_path = '' as $$
  select m.user_id, coalesce(p.username, ''), sum(m.minutes)::integer
  from public.study_minutes m
  left join public.profiles p on p.id = m.user_id
  where m.day between week_start and week_start + 6
  group by m.user_id, p.username
  having sum(m.minutes) > 0
  order by 3 desc, 2;
$$;
revoke execute on function public.weekly_leaderboard(date) from public, anon;
grant execute on function public.weekly_leaderboard(date) to authenticated;

-- ─── Active Hoppers: who is studying right now ──────────────────────────

-- One row per user while they're actively studying flashcards. The app checks
-- in about every 10 seconds (updating last_seen) and deletes the row when they
-- pause, go idle or leave. If the app closes without saying so, the row just
-- gets old and stops counting after 30 seconds.
create table if not exists public.studying_now (
  user_id   uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  last_seen timestamptz not null default now()
);
-- No table access for anyone: the app only goes through the functions below.
alter table public.studying_now enable row level security;

-- Marks the logged-in user as studying (true) or not (false).
create or replace function public.set_studying(is_studying boolean)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then
    raise exception 'Not logged in';
  end if;
  if is_studying then
    insert into public.studying_now (user_id, last_seen)
    values (auth.uid(), now())
    on conflict (user_id) do update set last_seen = now();
  else
    delete from public.studying_now where user_id = auth.uid();
  end if;
  -- Tidy up rows left behind by apps that closed without saying so.
  delete from public.studying_now where last_seen < now() - interval '1 day';
end;
$$;
revoke execute on function public.set_studying(boolean) from public, anon;
grant execute on function public.set_studying(boolean) to authenticated;

-- "30 Active Hoppers": how many users checked in during the last 30 seconds.
-- Only the number, never who. Each user counts once, on any number of devices.
create or replace function public.active_hoppers()
returns integer language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.studying_now
  where last_seen > now() - interval '30 seconds';
$$;
revoke execute on function public.active_hoppers() from public, anon;
grant execute on function public.active_hoppers() to authenticated;

-- ─── The Feed: who's studying, and high fives ───────────────────────────

-- The other users studying right now (checked in during the last 30 seconds),
-- for The Feed: only their id and username, never a full name. Leaves out you
-- and anyone without a username.
create or replace function public.studying_hoppers()
returns table (user_id uuid, username text)
language sql stable security definer set search_path = '' as $$
  select s.user_id, p.username
  from public.studying_now s
  join public.profiles p on p.id = s.user_id
  where s.last_seen > now() - interval '30 seconds'
    and s.user_id <> auth.uid()
    and p.username is not null
  order by s.last_seen desc
  limit 50;
$$;
revoke execute on function public.studying_hoppers() from public, anon;
grant execute on function public.studying_hoppers() to authenticated;

-- One row per high five. `sender_username` is saved with it, so the pop-up can
-- say who sent it without looking anything else up. Rows are deleted after a day.
create table if not exists public.high_fives (
  id              bigint generated always as identity primary key,
  sender_id       uuid not null references auth.users (id) on delete cascade,
  recipient_id    uuid not null references auth.users (id) on delete cascade,
  sender_username text not null,
  created_at      timestamptz not null default now()
);
create index if not exists high_fives_recipient on public.high_fives (recipient_id, created_at);
create index if not exists high_fives_sender on public.high_fives (sender_id, created_at);
-- You can only read high fives sent to you. Sending only goes through
-- send_high_five() below, never straight into the table.
grant select on public.high_fives to authenticated;
alter table public.high_fives enable row level security;
drop policy if exists "Users read high fives sent to them" on public.high_fives;
create policy "Users read high fives sent to them"
  on public.high_fives for select to authenticated
  using (recipient_id = (select auth.uid()));

-- Sends a high five. Only to someone else who is studying right now, at most
-- once every 15 minutes to the same person (so nobody's studying keeps getting
-- interrupted), and at most 20 a minute in all. "Too soon" says how many
-- minutes are left, so the app can tell the sender.
create or replace function public.send_high_five(recipient uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  last_sent timestamptz;
begin
  if me is null then
    raise exception 'Not logged in';
  end if;
  if recipient = me then
    raise exception 'You can''t high five yourself';
  end if;
  if not exists (
    select 1 from public.studying_now
    where user_id = recipient and last_seen > now() - interval '30 seconds'
  ) then
    raise exception 'Not studying';
  end if;
  select max(created_at) into last_sent
  from public.high_fives
  where sender_id = me and recipient_id = recipient
    and created_at > now() - interval '15 minutes';
  if last_sent is not null then
    raise exception 'Too soon: % min',
      ceil(extract(epoch from (last_sent + interval '15 minutes' - now())) / 60)::integer;
  end if;
  if (
    select count(*) from public.high_fives
    where sender_id = me and created_at > now() - interval '1 minute'
  ) >= 20 then
    raise exception 'Too many';
  end if;
  insert into public.high_fives (sender_id, recipient_id, sender_username)
  values (
    me,
    recipient,
    coalesce((select username from public.profiles where id = me), 'A Hopper')
  );
  delete from public.high_fives where created_at < now() - interval '1 day';
end;
$$;
revoke execute on function public.send_high_five(uuid) from public, anon;
grant execute on function public.send_high_five(uuid) to authenticated;

-- Deliver new high fives to the recipient's app the moment they're sent
-- (Supabase Realtime). Realtime follows the policy above, so each user only
-- ever receives their own.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public' and tablename = 'high_fives'
  ) then
    alter publication supabase_realtime add table public.high_fives;
  end if;
end $$;

-- Tell Supabase's API to pick up the new tables right away
-- (otherwise the app can say "Could not find the table").
notify pgrst, 'reload schema';
