-- Mazatlán Pulse — souvenir magnets.
--
-- Each printed magnet carries a QR with its own code. The code is the whole
-- access model for /m/<code>: it proves the visitor holds a magnet, lets us cap
-- AI caption calls per magnet, and tells us which design gets scanned.
--
-- No visitor data lives here: no photos, no captions, no IPs. Only counters.

create table public.magnets (
  -- 6 chars from an unambiguous uppercase alphabet (no 0/O, 1/I/L). Uppercase so
  -- the whole URL fits QR alphanumeric mode, which keeps the printed code coarse.
  code              text primary key,
  -- 'faro' | 'sunset' | 'cathedral' | ... — which photo is printed on it.
  design            text not null,
  -- Print run, e.g. '2026-11-sample'. Lets a lost or leaked batch be disabled.
  batch             text not null,
  is_active         boolean not null default true,
  scan_count        integer not null default 0,
  generation_count  integer not null default 0,
  first_scanned_at  timestamptz,
  last_scanned_at   timestamptz,
  created_at        timestamptz not null default now(),
  constraint magnets_code_format check (code ~ '^[A-HJKMNP-Z2-9]{6}$'),
  constraint magnets_counts_positive check (scan_count >= 0 and generation_count >= 0)
);

create index magnets_batch_idx on public.magnets (batch);

-- RLS on with no policies: anon and authenticated can read nothing. Every access
-- goes through the service_role key on the server, so codes can't be enumerated
-- from a browser.
alter table public.magnets enable row level security;
revoke all on table public.magnets from anon, authenticated;

-- Records a scan and returns the design, or null for an unknown/disabled code.
create or replace function public.record_magnet_scan(magnet_code text)
returns text
language sql
as $$
  update public.magnets
     set scan_count       = scan_count + 1,
         first_scanned_at = coalesce(first_scanned_at, now()),
         last_scanned_at  = now()
   where code = magnet_code
     and is_active
  returning design;
$$;

-- Atomically takes one AI caption credit. Returns false when the magnet is
-- unknown, disabled or already at its cap — a single statement, so two
-- simultaneous requests can't both take the last credit.
create or replace function public.claim_magnet_generation(magnet_code text, max_generations integer)
returns boolean
language sql
as $$
  with claimed as (
    update public.magnets
       set generation_count = generation_count + 1
     where code = magnet_code
       and is_active
       and generation_count < max_generations
    returning 1
  )
  select exists (select 1 from claimed);
$$;

revoke all on function public.record_magnet_scan(text) from public, anon, authenticated;
revoke all on function public.claim_magnet_generation(text, integer) from public, anon, authenticated;
grant execute on function public.record_magnet_scan(text) to service_role;
grant execute on function public.claim_magnet_generation(text, integer) to service_role;
