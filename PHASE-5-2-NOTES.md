# BLOC F Phase 5.2 — Organization Command Directory

## What changed
- Rebuilt `organization.html` as a read-only, interactive command hierarchy.
- Headquarters is displayed first with the existing BLOC F crest and current Chief of Staff.
- Active units, divisions, and battalions expand when selected.
- Every formation displays its own generated insignia and current commander rank/name where assigned.
- Removed commander and leadership appointment forms from the Organization page; administration will move to the Chief of Staff Bureau in a later phase.
- Added a secure, read-only RPC that returns only the public directory fields needed by the page.
- Added a unique partial index to prevent more than one profile holding the `chief_of_staff` role.

## Installation
1. Keep a backup of the current project folder.
2. Replace the extracted project files with the contents of this ZIP (or copy the updated files over the existing project).
3. Run `supabase/migrations/2026-12-04-phase-5-2-organization-command-directory.sql` in Supabase SQL Editor.
4. Test `organization.html` locally while signed in.

## Important
- This migration is additive and does not delete personnel, units, appointments, or authentication records.
- If more than one profile already has the `chief_of_staff` role, the migration stops safely. Resolve that duplicate first; do not delete records blindly.
- A formation commander is stored in the single `units.commander_personnel_id` field, so each unit/division/battalion has at most one current commander.
- This directory requires an authenticated BLOC F session.
