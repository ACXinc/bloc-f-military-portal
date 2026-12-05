# BLOC F Phase 5.3 — Chief of Staff Bureau & Profiles

This package builds on Phase 5.2 Black & Gold. It preserves the existing Supabase URL and publishable key.

## Included
- `bureau.html` and `js/bureau.js`: Chief of Staff Bureau for recruitment/personnel, staff appointments, formation commander appointments, promotions, and medal awards.
- `profile.html` and `js/profile.js`: signed-in user's linked personnel profile and medals.
- `css/bureau.css`: responsive black-and-gold styling.
- `supabase/migrations/2026-12-04-phase-5-3-chief-of-staff-identity.sql`: guarded identity association for `chebbiadem454@gmail.com`, setting display name `Adem Chebbi` and role `chief_of_staff`. It updates the linked personnel full name only if a linked record already exists. It does not create an Auth account, change a password, or invent a rank.

## Important installation notes
1. Back up your current project folder.
2. Copy the files from this package into your current project, preserving `js/supabase-config.js`.
3. Run the Phase 5.3 identity migration in Supabase SQL Editor only after confirming the Supabase Auth user `chebbiadem454@gmail.com` exists.
4. If the migration reports that another Chief of Staff exists, stop and review the existing profile assignment. The migration intentionally does not demote or delete another account.
5. Test locally before pushing to GitHub Pages.

## Existing database contracts used
- `appoint_leadership_position(target_position_code, target_position_title, target_personnel_id, target_unit_id, appointment_notes)`
- `appoint_unit_commander(target_unit_id, target_personnel_id)`
- `record_promotion(p_personnel_id, p_new_rank_code, p_effective_date, p_notes)`
- `award_blocf_medal(target_personnel_id, target_medal_name, award_reason)`

The browser UI hides the Bureau for non-Chief-of-Staff profiles. Actual security must continue to be enforced by Supabase RLS and SECURITY DEFINER functions. The package does not change those database policies.

## Known follow-up items
- The Bureau reads the existing rank catalogue columns `code`, `english_name`, `abbreviation`, and `sort_order` from the supplied Phase 5 schema. If the live catalogue differs, report the Supabase error before changing schema.
- Ensure each member's personnel record has `profile_id` set to their Auth profile UUID for the personal profile page to find it.
- The Chief of Staff's current military rank and service number are preserved if a linked personnel record exists. If no linked personnel record exists, create/link it through the Bureau after installation.
