# BLOC F Phase 5.4 — Two-Division Personnel & Command System

## Included in this package
- Organization page headed “Headquarters of Bloc F”, motto “Discipline, Honor, Readiness to Fight”, and live Chief of Staff identity. The supplied six insignia concepts have been adapted into BLOC F navy/black-and-gold assets: Headquarters eagle crest, 1st Fight Division shield, 2nd Special Operation Division blade medallion, Alpha Group lightning spearhead, Beta Group compass-sword, and Delta Group red spearhead. The Organization directory is publicly viewable; Bureau administration remains Chief-of-Staff-only.
- Two active divisions: 1st Fight Division and 2nd Special Operation Division.
- Alpha Group and Beta Group under 1st Fight Division; Delta Group under 2nd Special Operation Division.
- Division and battalion commander display, with “Waiting for Assignment” when no commander exists.
- Chief-of-Staff-only Bureau recruitment at E-1, three-level member assignment, promotions, discharge, commander appointments, retained Headquarters staff appointments, the existing ten-medal award workflow, and HQ/division/battalion/full-HQ rosters.
- Additive migration adding explicit Headquarters, Division and Battalion membership columns while preserving legacy `unit_id`.

## Critical installation instructions
1. Back up the existing project and Supabase database.
2. Review `supabase/migrations/2026-12-05-phase-5-4-two-division-personnel-system.sql`. It expects the existing Phase 4 `public.units` table to have `unit_code`, `unit_name`, `unit_type`, `parent_unit_id`, `description`, `status`, and `commander_personnel_id`, and expects `unit_code` to be unique.
3. Confirm the existing Headquarters row uses `BF-HQ` or `unit_type='headquarters'`. The migration stops if it cannot find it.
4. Run this migration once in Supabase SQL Editor. It does not delete personnel, profiles, rank history, medals, or unit rows. Obsolete formation rows are marked inactive; Alpha/Beta/Delta existing rows are reused and re-parented.
5. Test on a temporary member before using the recruiter for real entries.
6. Do not re-run the original `schema.sql` as a reset.
7. Keep `js/supabase-config.js` unchanged.

## Visual assets
- `assets/bloc-f-headquarters.svg` — Headquarters eagle crest.
- `assets/unit-logos/BF-1FD.png` — 1st Fight Division.
- `assets/unit-logos/BF-2SOD.png` — 2nd Special Operation Division.
- `assets/unit-logos/BF-ALPHA-BN.png` — Alpha Group.
- `assets/unit-logos/BF-BETA-BN.png` — Beta Group.
- `assets/unit-logos/BF-DELTA-BN.png` — Delta Group.

## Known verification boundary
This ZIP has been updated locally, but the live Supabase migration and production site have not been executed or verified from this environment. Confirm the SQL migration succeeds before pushing the website.
