-- Paste this into Supabase > SQL Editor and run it once.

create table if not exists votes (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  listener   uuid not null,          -- a random ID from a cookie, never a name
  question   text not null,          -- one clip, or two joined by a dot
  kind       text not null check (kind in ('guess', 'who', 'check')),
  answer     text not null,
  correct    boolean not null,
  source     text not null check (source in ('arena', 'link')),
  ms         integer,                -- time from first play to answer
  stray      boolean,                -- heard an unexpected sound
  dropped    boolean,                -- a word was missing or garbled
  unique (listener, question)        -- the first answer counts
);

-- Only the website's server can touch votes. There are no policies on purpose.
alter table votes enable row level security;

-- Leave out everyone who missed an attention check.
create or replace view attentive_votes with (security_invoker = on) as
select * from votes v
where v.kind <> 'check'
  and not exists (
    select 1 from votes c
    where c.listener = v.listener and c.kind = 'check' and not c.correct
  );

create or replace view tally with (security_invoker = on) as
select question, kind, answer, source, correct,
       count(*)::int                         as n,
       (count(*) filter (where stray))::int   as stray,
       (count(*) filter (where dropped))::int as dropped
from attentive_votes
group by question, kind, answer, source, correct;

create or replace view totals with (security_invoker = on) as
select count(distinct listener)::int                               as listeners,
       count(*)::int                                               as answers,
       (count(*) filter (where kind = 'who' and source = 'arena'))::int                 as who,
       (count(*) filter (where kind = 'who' and source = 'arena' and not correct))::int as fooled
from attentive_votes;

revoke all on votes, attentive_votes, tally, totals from anon, authenticated;
grant select, insert, update on votes to service_role;
grant select on attentive_votes, tally, totals to service_role;

-- A private place for the human recordings.
insert into storage.buckets (id, name, public) values ('recordings', 'recordings', false)
on conflict (id) do nothing;
