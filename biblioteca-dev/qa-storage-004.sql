-- Run only in isolated Supabase test environment after migration 004.
-- No persistent changes; tests helper, not Storage HTTP or authenticated entitlement.
begin;
set local role anon;
select set_config('request.jwt.claim.sub', '', true);
select set_config('request.jwt.claims', '{"role":"anon"}', true);
do $$
begin
 if auth.uid() is not null then raise exception 'Expected anonymous identity'; end if;
 if public.gmv_can_read_page('qa/nonexistent-page.webp') is distinct from false then
   raise exception 'Anonymous helper must deny unknown page';
 end if;
 if public.gmv_can_read_page(null) is distinct from false then
   raise exception 'Anonymous helper must deny null path';
 end if;
end $$;
rollback;
-- Remaining mandatory HTTP tests: actual private object denied to anon and
-- unentitled user; entitled user allowed; unrelated public object still readable.
-- Verify original PDF is never publicly accessible. Do not use service_role
-- for these HTTP checks, because it bypasses RLS.
