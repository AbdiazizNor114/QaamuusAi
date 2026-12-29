create table public.qai_slot (
 slot integer primary key check(slot=1),
 heartbeat timestamptz,
 job uuid,
 question text check(length(question)<=500),
 answer text check(length(answer)<=4000),
 expires timestamptz not null default now()
);
alter table public.qai_slot enable row level security;
revoke all on public.qai_slot from public,anon,authenticated,service_role;
grant select,update on public.qai_slot to service_role;
insert into public.qai_slot(slot) values(1);
