alter table public.somali_reviews
 drop constraint somali_reviews_packet_check,
 drop constraint somali_reviews_training_check,
 add column report_status text,
 add constraint somali_reviews_packet_check check(packet in ('01-Priority-Blind','02-Priority-Teacher','03-Original-Translation','04-Everyday-V52','05-Language-Report')),
 add constraint somali_reviews_training_check check(not future_training or packet in ('02-Priority-Teacher','03-Original-Translation','04-Everyday-V52','05-Language-Report')),
 add constraint report_state check(case when packet='05-Language-Report' then
 report_status is not null and report_status in ('pending','reviewed','dismissed')
 and fields ?& array['target','issue','excerpt','correction','notes']
 and fields->>'issue' in ('translation','spelling','meaning','grammar')
 and length(trim(fields->>'correction')) between 1 and 240
 else report_status is null end);
create function public.pending_language_report() returns trigger language plpgsql set search_path='' as $$
begin
 if new.packet='05-Language-Report' then new.report_status:='pending'; end if;
 return new;
end $$;
create trigger pending_report before insert on public.somali_reviews
 for each row execute function public.pending_language_report();
create unique index language_report_duplicate on public.somali_reviews
 (md5(fields::text)) where packet='05-Language-Report' and report_status='pending';
create function public.resolve_language_report(rid uuid,decision text)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if public.has_role('technical_admin') is not true or decision is null or decision not in ('reviewed','dismissed') then return false; end if;
 update public.somali_reviews set report_status=decision
 where receipt=rid and packet='05-Language-Report' and report_status='pending';
 return found;
end $$;
revoke all on function public.resolve_language_report(uuid,text) from public,anon,service_role;
grant execute on function public.resolve_language_report(uuid,text) to authenticated;
