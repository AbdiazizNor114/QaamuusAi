-- Only the validated server route may create reviews. No public reads or edits.
create table public.somali_reviews (
 receipt uuid primary key,
 created_at timestamptz not null default now(),
 packet text not null check (packet in ('01-Priority-Blind','02-Priority-Teacher')),
 version text not null check (version ~ '^[0-9a-f]{64}$'),
 fields jsonb not null check (jsonb_typeof(fields)='object' and octet_length(fields::text)<40000),
 private_review boolean not null check (private_review),
 future_training boolean not null check (packet='02-Priority-Teacher' or not future_training)
);
create index somali_reviews_recent on public.somali_reviews(created_at desc,receipt);
alter table public.somali_reviews enable row level security;
revoke all on public.somali_reviews from public,anon,authenticated,service_role;
grant select on public.somali_reviews to authenticated;
create policy somali_review_admin_read on public.somali_reviews for select
 to authenticated using (public.has_role('technical_admin'));
create function public.submit_somali_review(payload jsonb, client_hash text)
returns void language plpgsql security definer set search_path = public, pg_temp as $$
begin
 if client_hash is null or client_hash !~ '^[a-f0-9]{64}$' then raise exception 'Invalid budget'; end if;
 delete from public.contributor_request_budgets where bucket like 'review:%' and started_at < now() - interval '1 day';
 if not public.consume_contributor_budget('review:global',300,3600)
 or not public.consume_contributor_budget('review:'||client_hash,12,900) then
 raise sqlstate 'P0429' using message='Review limit exceeded';
 end if;
 insert into public.somali_reviews(receipt,packet,version,fields,private_review,future_training)
 values((payload->>'receipt')::uuid,payload->>'packet',payload->>'version',payload->'fields',
 (payload#>>'{consent,private_review}')::boolean,(payload#>>'{consent,future_training}')::boolean);
end $$;
revoke all on function public.submit_somali_review(jsonb,text) from public,anon,authenticated;
grant execute on function public.submit_somali_review(jsonb,text) to service_role;
