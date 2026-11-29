-- Apply after 003 in isolated test environment only.
-- The restrictive storage policy applies to PUBLIC, including anon.
-- PostgreSQL may check function EXECUTE privileges even for unrelated buckets.
-- Permit the boolean helper for anon, but explicitly return false without a user.
begin;
create or replace function public.gmv_can_read_page(p_name text)
returns boolean language sql stable security definer set search_path='' as $$
 select case when auth.uid() is null then false else
 exists(select 1 from gmv_library.pages p
 join public.gmv_my_books() b on b.id=p.book_id
 where p.object_name=p_name) end;
$$;
revoke all on function public.gmv_can_read_page(text) from public;
grant execute on function public.gmv_can_read_page(text) to anon,authenticated;
commit;
-- Acceptance: anon helper returns false for existing and nonexistent paths;
-- anon GMV downloads remain denied; unrelated public bucket reads retain their
-- pre-migration behavior; authenticated entitlement checks remain unchanged.
-- Do not grant anon access to gmv_page_manifest or underlying tables.
