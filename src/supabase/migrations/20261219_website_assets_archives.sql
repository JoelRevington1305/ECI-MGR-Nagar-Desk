-- Apply after 20261218_ministry_media_publication.sql; no existing file is published.
begin;
do $check$ begin
 if to_regclass('public.media_website_publications') is null or to_regprocedure('public.media_set_website_publication(uuid,boolean,text,text,text,text)') is null or to_regclass('media_private.config') is null then
  raise exception 'Install the existing Media Management and ministry publication migrations first';
 end if;
end $check$;

create table public.website_media_placements (
 media_id uuid not null references public.church_media(id) on delete cascade,
 surface text not null,
 target_key text not null,
 ministry_id text not null,
 ministry_slug text,
 category text,
 caption text not null check(caption=btrim(caption) and char_length(caption) between 1 and 200),
 published_at timestamptz not null default now(),
 primary key(media_id,surface,target_key),
 check (
  (surface='asset' and target_key in ('exterior', 'interior', 'pastors', 'thenPhoto', 'nowPhoto', 'expansionConcept', 'churchLogo') and ministry_slug is null and category is null)
  or (surface='album' and target_key='archive' and ministry_slug is not null and ministry_slug in ('church', 'sunday-school', 'youth', 'young-couples', 'choir', 'women', 'men', 'prayer-revival-team', 'imm', 'prayer', 'sunday-school-point', 'cottage-churches', 'village-ministry', 'vbs', 'mission') and category is not null and category in ('Church Anniversaries', 'Easter', 'Baptism Services', 'Good Friday', 'Holy Week', 'Christmas', 'Carol Services', 'VBS', 'Harvest Festival', 'Fellowship Anniversaries', 'Youth Activities', 'Sunday School', 'Sunday School Point', 'Cottage Churches', 'Village Ministry', 'Outings', 'Church Decorations', 'Special Services', 'Pastoral Visits', 'Church Construction', 'Mission Activities', 'Community Activities', 'Old / Historical Photographs'))
  or (surface='video' and target_key='archive' and ministry_slug is not null and ministry_slug in ('church', 'sunday-school', 'youth', 'young-couples', 'choir', 'women', 'men', 'prayer-revival-team', 'imm', 'prayer', 'sunday-school-point', 'cottage-churches', 'village-ministry', 'vbs', 'mission') and category is not null and category in ('Church History', 'Missionary Stories', 'Mission & Outreach', 'Social Awareness', 'Songs & Music', 'Special Services', 'Church Anniversary', 'VBS', 'Youth', 'Fellowship', 'Testimonies', 'Other Productions'))
 )
);
create unique index website_media_single_asset on public.website_media_placements(target_key) where surface='asset';
create index website_media_surface_idx on public.website_media_placements(surface,media_id);
alter table public.website_media_placements enable row level security;
revoke all on public.website_media_placements from public,anon,authenticated,service_role;
grant select on public.website_media_placements to authenticated;
create policy website_media_placement_read on public.website_media_placements for select to authenticated
 using ((select public.media_current_role()) is not null);

create function media_website_private.set_placement(p_id uuid,p_publish boolean,p_surface text,p_target text,p_slug text,p_category text,p_caption text,p_expected_ministry_id text,p_server_secret text)
returns jsonb language plpgsql security definer set search_path='' as $function$
declare m public.church_media%rowtype; expected text;
begin
 if auth.uid() is null or coalesce(public.media_current_role(),'') not in ('Super Admin','Admin') then
  raise exception 'Forbidden' using errcode='42501';
 end if;
 select secret_hash into expected from media_private.config where id=true;
 if expected is null or p_server_secret is null or pg_catalog.encode(pg_catalog.sha256(pg_catalog.convert_to(p_server_secret,'UTF8')),'hex') <> expected then
  raise exception 'Forbidden' using errcode='42501';
 end if;
 if p_id is null or p_publish is null or p_surface is null or p_target is null or not (
   (p_surface='asset' and p_target in ('exterior', 'interior', 'pastors', 'thenPhoto', 'nowPhoto', 'expansionConcept', 'churchLogo')) or (p_surface in ('album','video') and p_target='archive')
 ) then raise exception 'Invalid placement' using errcode='22023'; end if;
 select * into m from public.church_media where id=p_id for update;
 if not found then raise exception 'Media not found' using errcode='P0002'; end if;
 if not p_publish then
  delete from public.website_media_placements where media_id=p_id and surface=p_surface and target_key=p_target;
  return pg_catalog.jsonb_build_object('published',false);
 end if;
 if p_expected_ministry_id is null or m.ministry_id::text is distinct from p_expected_ministry_id
  or m.status is distinct from 'ready' or m.object_key is distinct from ('church-media/'||m.id::text)
  or not exists(select 1 from public.church_groups g where g.id=m.ministry_id and g.group_status='Active')
  or m.mime_type is null
  or (p_surface in ('asset','album') and m.mime_type not in ('image/jpeg','image/png','image/webp','image/gif'))
  or (p_surface='video' and m.mime_type not in ('video/mp4','video/webm'))
  or p_caption is null or char_length(btrim(p_caption)) not between 1 and 200
  then raise exception 'Invalid, moved or inactive media' using errcode='22023'; end if;
 if p_surface='asset' then
  -- One image per asset position; replacing it does not delete the old S3 object.
  insert into public.website_media_placements(media_id,surface,target_key,ministry_id,caption)
   values(m.id,p_surface,p_target,m.ministry_id::text,btrim(p_caption))
   on conflict(target_key) where surface='asset' do update set media_id=excluded.media_id,ministry_id=excluded.ministry_id,caption=excluded.caption,published_at=now();
 else
  insert into public.website_media_placements(media_id,surface,target_key,ministry_id,ministry_slug,category,caption)
   values(m.id,p_surface,p_target,m.ministry_id::text,p_slug,p_category,btrim(p_caption))
   on conflict(media_id,surface,target_key) do update set ministry_id=excluded.ministry_id,ministry_slug=excluded.ministry_slug,category=excluded.category,caption=excluded.caption,published_at=now();
 end if;
 return pg_catalog.jsonb_build_object('published',true);
end $function$;
revoke all on function media_website_private.set_placement(uuid,boolean,text,text,text,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function media_website_private.set_placement(uuid,boolean,text,text,text,text,text,text,text) to authenticated;

create function public.media_set_website_placement(p_id uuid,p_publish boolean,p_surface text,p_target text,p_slug text,p_category text,p_caption text,p_expected_ministry_id text,p_server_secret text)
returns jsonb language sql security invoker set search_path='' as $function$
 select media_website_private.set_placement(p_id,p_publish,p_surface,p_target,p_slug,p_category,p_caption,p_expected_ministry_id,p_server_secret);
$function$;
revoke all on function public.media_set_website_placement(uuid,boolean,text,text,text,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.media_set_website_placement(uuid,boolean,text,text,text,text,text,text,text) to authenticated;

create function media_website_private.revoke_placements() returns trigger language plpgsql security definer set search_path='' as $function$
begin
 if new.ministry_id is distinct from old.ministry_id or new.status is distinct from 'ready' then
  delete from public.website_media_placements where media_id=new.id;
 end if;
 return new;
end $function$;
revoke all on function media_website_private.revoke_placements() from public,anon,authenticated,service_role;
create trigger website_media_revoke_placements after update of ministry_id,status on public.church_media for each row execute function media_website_private.revoke_placements();

-- Public projection returns only reviewed metadata. 'view' requires an exact UUID.
create function media_website_private.public_placements(p_surface text,p_id uuid,p_offset integer,p_limit integer)
returns table(id uuid,surface text,target_key text,ministry_slug text,category text,caption text,mime_type text,month integer,year integer)
language sql stable security definer set search_path='' as $function$
 select m.id,p.surface,p.target_key,p.ministry_slug,p.category,p.caption,m.mime_type::text,m.month::integer,m.year::integer
 from public.website_media_placements p join public.church_media m on m.id=p.media_id and m.ministry_id::text=p.ministry_id
 join public.church_groups g on g.id=m.ministry_id
 where m.status='ready' and g.group_status='Active' and m.object_key='church-media/'||m.id::text
 and ((p.surface in ('asset','album') and m.mime_type in ('image/jpeg','image/png','image/webp','image/gif')) or (p.surface='video' and m.mime_type in ('video/mp4','video/webm')))
 and ((p_id is null and p_surface in ('asset','album','video') and p.surface=p_surface) or (p_id is not null and p_surface='view' and m.id=p_id))
 order by m.year desc,m.month desc,m.created_at desc,m.id,p.surface,p.target_key
 limit least(greatest(coalesce(p_limit,100),1),100) offset greatest(coalesce(p_offset,0),0);
$function$;
revoke all on function media_website_private.public_placements(text,uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function media_website_private.public_placements(text,uuid,integer,integer) to anon,authenticated;
create function public.media_public_placements(p_surface text,p_id uuid default null,p_offset integer default 0,p_limit integer default 100)
returns table(id uuid,surface text,target_key text,ministry_slug text,category text,caption text,mime_type text,month integer,year integer)
language sql stable security invoker set search_path='' as $function$
 select * from media_website_private.public_placements(p_surface,p_id,p_offset,p_limit);
$function$;
revoke all on function public.media_public_placements(text,uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.media_public_placements(text,uuid,integer,integer) to anon,authenticated;
notify pgrst,'reload schema';
commit;
