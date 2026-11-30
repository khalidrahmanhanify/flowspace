-- Runs automatically after `supabase db reset` on the LOCAL stack only.
-- Intentionally empty: FlowSpace never ships fake data to real workspaces.
--
-- For a populated local demo:
--   1. Sign up in the local app (confirmation emails are caught by the local mail viewer).
--   2. Run:  npx supabase db query -f supabase/demo/demo-workspace.sql
--      which creates a "Demo workspace" owned by the most recently created local user.
-- For a no-backend visual demo use `npm run dev:preview` instead.
select 1;
