-- The voice studio. Run supabase.sql first, then paste this into Supabase > SQL Editor and run it once.
-- Running it again is safe and keeps everything that's saved.

create table if not exists bots (
  id         text primary key,
  created_at timestamptz not null default now(),
  owner      uuid not null,                      -- the same random cookie ID the votes use, never a name
  data       jsonb not null,                     -- name, prompt, lines, voice and language
  published  boolean not null default false,
  hidden     boolean not null default false      -- set this to true to take a bot off the site
);

create table if not exists bot_clips (
  bot  text not null references bots (id) on delete cascade,
  slot text not null,                            -- line-0, greet-ta, compare-0-v3, blind-angry
  key  text not null,                            -- the audio file. The same words, voice and feeling share one
  take jsonb not null,                           -- length, speed, level and word check
  primary key (bot, slot)
);
create index if not exists bot_clips_key on bot_clips (key);

create table if not exists studio_usage (
  id      bigint generated always as identity primary key,
  at      timestamptz not null default now(),
  visitor uuid not null,
  address text not null,                         -- a scrambled network address that changes every day
  bot     text not null,
  kind    text not null check (kind in ('build', 'rewrite', 'speech', 'text')),
  chars   integer not null check (chars >= 0)
);
create index if not exists studio_usage_at on studio_usage (at);
create index if not exists studio_usage_bot on studio_usage (bot);

-- Checks every cap and books the cost in one step. The lock makes requests take turns.
create or replace function studio_spend(
  p_visitor uuid, p_address text, p_bot text, p_kind text, p_chars integer,
  p_visitor_builds integer, p_address_builds integer, p_day_builds integer, p_all_builds integer,
  p_bot_chars integer, p_day_chars integer, p_all_chars integer
) returns jsonb language plpgsql security invoker set search_path = public as $$
declare
  midnight timestamptz := date_trunc('day', now() at time zone 'Asia/Kolkata') at time zone 'Asia/Kolkata';
  new_id bigint;
begin
  perform pg_advisory_xact_lock(hashtext('studio_spend'));
  if p_kind = 'build' then
    if (select count(*) from studio_usage where kind = 'build') >= p_all_builds then return '{"why":"total"}'; end if;
    if (select count(*) from studio_usage where kind = 'build' and at >= midnight) >= p_day_builds then return '{"why":"day"}'; end if;
    if (select count(*) from studio_usage where kind = 'build' and at >= midnight and visitor = p_visitor) >= p_visitor_builds
      or (select count(*) from studio_usage where kind = 'build' and at >= midnight and address = p_address) >= p_address_builds
      then return '{"why":"visitor"}'; end if;
  elsif (select coalesce(sum(chars), 0) from studio_usage where bot = p_bot) + p_chars > p_bot_chars then return '{"why":"bot"}';
  end if;
  if (select coalesce(sum(chars), 0) from studio_usage) + p_chars > p_all_chars then return '{"why":"total"}'; end if;
  if (select coalesce(sum(chars), 0) from studio_usage where at >= midnight) + p_chars > p_day_chars then return '{"why":"day"}'; end if;
  insert into studio_usage (visitor, address, bot, kind, chars) values (p_visitor, p_address, p_bot, p_kind, p_chars) returning id into new_id;
  return jsonb_build_object('id', new_id);
end $$;

-- Votes on studio voices are saved under their own source, so they never mix with the main results.
alter table votes drop constraint if exists votes_source_check;
alter table votes add constraint votes_source_check check (source in ('arena', 'link', 'bot'));

-- Only the website's server can touch any of this. There are no policies on purpose.
alter table bots enable row level security;
alter table bot_clips enable row level security;
alter table studio_usage enable row level security;
revoke all on bots, bot_clips, studio_usage from anon, authenticated;
revoke all on function studio_spend(uuid, text, text, text, integer, integer, integer, integer, integer, integer, integer, integer) from public, anon, authenticated;
grant select, insert, update, delete on bots, bot_clips, studio_usage to service_role;
grant execute on function studio_spend(uuid, text, text, text, integer, integer, integer, integer, integer, integer, integer, integer) to service_role;

insert into storage.buckets (id, name, public) values ('bot-clips', 'bot-clips', false)
on conflict (id) do nothing;
