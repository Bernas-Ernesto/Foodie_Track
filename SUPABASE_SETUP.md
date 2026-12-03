# Supabase setup

1. Create a Supabase project and run `supabase/migrations/20261204000000_foodietrack_state.sql` in its SQL Editor.
2. In Supabase Authentication URL settings, set the Site URL and add your Vercel URL to the allowed redirect URLs.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` from the project API settings to the local `.env.local` file and to the Vercel project's environment variables. The publishable key is intended for browser use; never put a secret/service-role key in Vite variables.
4. Redeploy Vercel, open FoodieTrack, and create an account. If email confirmation is enabled, confirm the message before signing in.

The app stores one JSON document per authenticated account in `foodietrack_state`. Row-level security limits every row to its owner. Existing browser data is imported the first time an account signs in on that browser; subsequent accounts on the same browser do not inherit that local data.
