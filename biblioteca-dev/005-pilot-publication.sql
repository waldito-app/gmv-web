-- Apply only after 004 in an authorized isolated test environment.
-- Trusted SQL administrator only; no client RPC or service credentials.
begin;
create function gmv_library.publish_free_pilot(p_book uuid, p_expected_pages integer)
returns void language plpgsql security invoker set search_path='' as $$
declare b gmv_library.books%rowtype; n bigint; lo integer; hi integer;
begin
 if p_expected_pages is null or p_expected_pages < 1 then
   raise exception 'Expected page count required';
 end if;
 select * into b from gmv_library.books where id=p_book for update;
 if not found then raise exception 'Book not found'; end if;
 if b.slug <> 'los-5-puntos-ciegos' or b.access_mode <> 'free'
    or not b.rights_cleared or b.published then
   raise exception 'Pilot must be an unpublished rights-cleared free book';
 end if;
 if not exists(select 1 from storage.buckets where id='gmv-private-pages' and not public) then
   raise exception 'Private bucket required';
 end if;
 select count(*), min(ordinal), max(ordinal) into n,lo,hi
 from gmv_library.pages where book_id=p_book;
 if n <> p_expected_pages or lo <> 1 or hi <> p_expected_pages then
   raise exception 'Incomplete page manifest';
 end if;
 if exists(select 1 from gmv_library.pages p
   where p.book_id=p_book and not exists(select 1 from storage.objects o
     where o.bucket_id='gmv-private-pages' and o.name=p.object_name)) then
   raise exception 'Missing private page object';
 end if;
 update gmv_library.books set published=true where id=p_book;
end;
$$;
revoke all on function gmv_library.publish_free_pilot(uuid,integer) from public,anon,authenticated;
commit;
-- Before invoking: verify actual image decoding, cover/last page, rights and
-- manifest against the final PDF; stop concurrent imports/deletions.
-- Storage metadata existence is not proof of readable object bytes.
-- Run the full authorization/browser acceptance protocol before production.
-- No invocation, deployment or database mutation performed by this file alone.
