-- Выполнить один раз в SQL Editor нового проекта Supabase.
create schema if not exists exit_demo;
revoke all on schema exit_demo from public, anon, authenticated;
create table exit_demo.events (
 n bigint generated always as identity primary key,
 room uuid not null, at timestamptz not null default now(), code text not null, status text not null
);
create index on exit_demo.events(room,n);
alter table exit_demo.events enable row level security;
create or replace function public.exit_event(p_room uuid,p_action text,p_code text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare last_state text; result text;
begin
 if p_room is null then raise exception 'room required'; end if;
 if p_action='list' then
 return coalesce((select jsonb_agg(to_jsonb(x) order by n desc) from (select n,at,code,status from exit_demo.events where room=p_room order by n desc limit 100) x),'[]'::jsonb);
 end if;
 if p_code not in ('DEMO-A','DEMO-B','DEMO-C','DEMO-D','UNKNOWN') or p_code is null then raise exception 'invalid card'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_room::text,0));
 select status into last_state from exit_demo.events where room=p_room and code=p_code and status in ('ready','done') order by n desc limit 1;
 if p_action='pass' then
 if last_state is distinct from 'ready' then raise exception 'no pending passage'; end if;
 result:='done';
 elsif p_action='scan' then
 result:=case when p_code='DEMO-D' or last_state='done' then 'repeat' when p_code='DEMO-A' then 'ready' when p_code='DEMO-B' then 'review' else 'missing' end;
 else raise exception 'unknown action'; end if;
 insert into exit_demo.events(room,code,status) values(p_room,p_code,result);
 return to_jsonb(result);
end $$;
revoke all on function public.exit_event(uuid,text,text) from public;
grant execute on function public.exit_event(uuid,text,text) to anon;
