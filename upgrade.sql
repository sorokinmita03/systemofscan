-- Выполнить один раз поверх первоначального setup.sql.
create table if not exists exit_demo.ticket_state(room uuid,code text,allowed boolean not null,stage text not null default 'idle',primary key(room,code));
alter table exit_demo.ticket_state enable row level security;
create or replace function public.ticket_event(p_room uuid,p_action text,p_code text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare s exit_demo.ticket_state; result text;
begin
 if p_room is null then raise exception 'room required'; end if;
 if p_action='list' then return public.exit_event(p_room,'list',''); end if;
 if p_action='states' then return (select jsonb_object_agg(c,coalesce(t.stage,'idle')) from unnest(array['DEMO-A','DEMO-B','DEMO-C','DEMO-D','DEMO-E']) c left join exit_demo.ticket_state t on t.room=p_room and t.code=c);end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_room::text,0));
 if p_action='reset' then
   delete from exit_demo.events where room=p_room;
   delete from exit_demo.ticket_state where room=p_room;
   return to_jsonb('reset'::text);
 end if;
 if p_code is null or p_code not in ('DEMO-A','DEMO-B','DEMO-C','DEMO-D','DEMO-E') then
   if p_action<>'scan' then raise exception 'unknown';end if;
   insert into exit_demo.events(room,code,status) values(p_room,case when p_code='DEMO-F' then p_code else 'UNKNOWN' end,'missing');
   return to_jsonb('missing'::text);
 end if;
 insert into exit_demo.ticket_state(room,code,allowed) values(p_room,p_code,true) on conflict do nothing;
 select * into s from exit_demo.ticket_state where room=p_room and code=p_code for update;
 if p_action in ('manual_approve','manual_deny') then
 if s.stage not in ('profile','review') then raise exception 'manual review unavailable';end if;
 result:=case when p_action='manual_approve' then 'manual_ok' else 'manual_no' end;
 elsif s.stage='manual_ok' then result:='repeat';
 elsif s.stage='manual_no' then result:='manual_no';
 elsif s.stage='done' then result:='repeat';
 elsif p_action='scan' then result:=case when p_code='DEMO-C' then 'profile' else 'bio' end;
 elsif p_action='face' and s.stage='bio' and p_code in ('DEMO-A','DEMO-B') then result:='ready';
 elsif p_action='face' and s.stage='bio' and p_code in ('DEMO-D','DEMO-E') then result:='review';
 elsif p_action='pass' and s.stage='ready' then result:='done';
 else result:='rescan';end if;
 if result not in ('rescan','repeat') then update exit_demo.ticket_state set stage=result where room=p_room and code=p_code;end if;
 insert into exit_demo.events(room,code,status) values(p_room,p_code,result);return to_jsonb(result);
end $$;
revoke all on function public.ticket_event(uuid,text,text) from public;
grant execute on function public.ticket_event(uuid,text,text) to anon;

