alter table public.somali_reviews
 drop constraint somali_reviews_packet_check,
 drop constraint somali_reviews_training_check,
 add constraint somali_reviews_packet_check check(packet in ('01-Priority-Blind','02-Priority-Teacher','03-Original-Translation','04-Everyday-V52')),
 add constraint somali_reviews_training_check check(not future_training or packet in ('02-Priority-Teacher','03-Original-Translation','04-Everyday-V52')),
 add constraint somali_reviews_batch check(packet <> '04-Everyday-V52' or jsonb_array_length(jsonb_path_query_array(fields,'$.*'))=5);
create view public.everyday_progress with (security_invoker=true) as
 select r.version, v.key as id,
 count(*) filter(where v.value='approve') as approved,
 count(*) filter(where v.value like 'correct:%') as corrected,
 count(*) filter(where v.value='reject') as rejected
 from public.somali_reviews r cross join lateral jsonb_each_text(r.fields) v
 where r.packet='04-Everyday-V52' and public.has_role('technical_admin')
 group by r.version,v.key;
revoke all on public.everyday_progress from public,anon,authenticated;
grant select on public.everyday_progress to authenticated;
