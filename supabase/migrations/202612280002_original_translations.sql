-- Extend the existing private inbox without changing access grants or the blind packet.
alter table public.somali_reviews
 drop constraint somali_reviews_packet_check,
 drop constraint somali_reviews_check,
 add constraint somali_reviews_packet_check check(packet in ('01-Priority-Blind','02-Priority-Teacher','03-Original-Translation')),
 add constraint somali_reviews_training_check check(not future_training or packet in ('02-Priority-Teacher','03-Original-Translation')),
 add constraint somali_reviews_original_check check(packet <> '03-Original-Translation' or (
 version='64a73361faf573cd5bb62868341fe266a74ad4340548f7c5bc5c3cd26417f0d0' and fields ?& array['english','somali']
 and fields - 'english' - 'somali' = '{}'::jsonb
 and jsonb_typeof(fields->'english')='string' and jsonb_typeof(fields->'somali')='string'
 and length(btrim(fields->>'english')) between 2 and 400
 and length(btrim(fields->>'somali')) between 2 and 400));
