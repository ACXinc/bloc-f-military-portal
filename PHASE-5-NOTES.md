# BLOC F — Phase 5 implementation plan

This package is based on the latest Phase 4 Leadership Appointments project supplied by the user.

## What is included in Phase 5.1

- An additive Supabase migration at `supabase/migrations/2026-12-04-phase-5-1-profile-medals.sql`.
- A `medal_awards` table with exactly the ten requested medal names.
- Row Level Security so personnel can read their own medals and the Chief of Staff can read all medal awards.
- A database RPC, `award_blocf_medal`, that permits only the Chief of Staff role to award a medal.
- Explicit Supabase browser session persistence and automatic token refresh in `js/supabase-client.js`.

## Important compatibility notes

- This migration expects the existing Phase 4 Supabase tables `units`, `profiles`, and `personnel` to exist.
- It is additive: it does not drop or replace existing tables, records, users, policies, or functions.
- The existing live database may contain changes that are not represented in the ZIP's original `schema.sql`. Do not re-run the original schema file as a reset.
- The organization and Chief of Staff Bureau page redesign, live profile display, and hierarchical commander presentation will be delivered in subsequent tested steps after this database foundation is applied.

## Planned page responsibilities

- `organization.html`: public-facing hierarchical organization view only; no appointment, recruitment, or personnel administration forms.
- `chief-of-staff-bureau.html`: appointments, recruitment, personnel management, promotions, and medal awards. Access restricted to the Chief of Staff.
- `profile.html`: signed-in user's rank, name, organizational assignment, current position, and medal record.
- Authentication: retain Supabase session until explicit sign-out, with protected pages redirecting unauthenticated visitors to login.

## Apply Phase 5.1

1. Open Supabase Dashboard for the existing BLOC F project.
2. Open SQL Editor and create a new query.
3. Open the migration file above from this project, copy its full contents, and paste into SQL Editor.
4. Run it once.
5. Confirm the verification query returns `medal_awards` with `rls_enabled = true`.

Do not publish this package to GitHub yet. First apply the migration and report the result so the next implementation step can be built against the confirmed database state.
