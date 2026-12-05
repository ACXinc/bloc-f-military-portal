# BLOC F Phase 5.4 — Test Checklist

## Before testing
1. Back up the current GitHub repository and Supabase database.
2. Confirm the existing `public.units` table has a unique `unit_code` and the expected Phase 4 columns described in `PHASE-5-4-IMPLEMENTATION-NOTES.md`.
3. Run `supabase/migrations/2026-12-05-phase-5-4-two-division-personnel-system.sql` once in Supabase SQL Editor.
4. Confirm the verification query returns one active Headquarters, two active divisions, and three active battalions.
5. Upload the website files to GitHub Pages after the migration succeeds.

## Organization page
- Open `organization.html` while logged out: Headquarters page and crest should load.
- Click the Headquarters card: two active divisions should appear.
- Expand 1st Fight Division: Alpha Group and Beta Group should appear with their insignias and descriptions.
- Expand 2nd Special Operation Division: Delta Group should appear with its insignia and elite-operator description.
- Unassigned division/battalion commanders should read `Waiting for Assignment`.
- Chief of Staff line should resolve to Adem Chebbi when the profile is correctly linked.

## Chief of Staff Bureau
- Sign in as the Chief of Staff; confirm other roles are denied.
- Recruit a temporary member with a unique service number, full name, Headquarters, Division, and Battalion. Confirm the initial rank is Private (E-1).
- Assign an existing active member to a valid HQ → Division → Battalion path. Try an invalid parent-child combination and confirm it is rejected.
- Promote the temporary member and verify the rank updates.
- Appoint commanders to a division and battalion; confirm the organization page shows their names.
- Test medal award if desired.
- Discharge only a temporary test member; confirm the record/history remains but the member disappears from active rosters.
- Review Headquarters, division, battalion, and full-HQ rosters. The full roster should sort from most senior to most junior rank.

## Important
- Do not run the original `schema.sql` as a reset.
- Do not test destructive actions on real members.
- The live Supabase migration and GitHub Pages deployment have not been run from this workspace.
