-- Hosted Supabase projects may include `public.rls_auto_enable()`, the SECURITY DEFINER event-trigger
-- function behind the `ensure_rls` event trigger ("enable RLS on new tables automatically").
-- It is not part of FlowSpace, but living in the exposed `public` schema it is listed as an RPC
-- and flagged by the security advisors (lints 0028/0029).
--
-- Event-trigger functions cannot be invoked directly, and event triggers do not check EXECUTE
-- when they fire, so revoking API roles' EXECUTE removes the RPC surface without changing the
-- auto-RLS behaviour. Guarded so this migration is a no-op where the function doesn't exist.
do $$
begin
  if to_regprocedure('public.rls_auto_enable()') is not null then
    revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
  end if;
end;
$$;
