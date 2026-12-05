# BLOC F Phase 5.2 — Visual Identity & Organization Layout Update

## Visual direction
- Official military heraldic emblems.
- Matte black and metallic gold palette.
- Headquarters crest uses a central heraldic eagle as the permanent symbol.
- Each of the nine active formations has its own distinct black-and-gold shield insignia.

## Organization page
- Expanded Headquarters presentation with a large crest and centered Chief of Staff command panel.
- Headquarters is not repeated as a duplicate card in the hierarchy.
- The hierarchy starts with the two formations directly below Headquarters and expands through divisions and battalions.
- Commander rank and full name remain sourced live from the Supabase directory RPC.
- Responsive two-column desktop layout and single-column mobile layout.
- No sample commander names or invented formations are included.

## Files updated
- `assets/bloc-f-headquarters.png`
- `assets/unit-logos/*.svg`
- `css/organization.css`
- `js/organization.js`

## Installation
1. Keep a backup of your current Phase 5.2 project folder.
2. Extract this ZIP into a new folder.
3. Copy the updated project files over your existing Phase 5.2 project, preserving `js/supabase-config.js` and any local configuration changes.
4. Open `organization.html` with Live Server while signed in.
5. Verify that Headquarters appears once, the two active units appear beneath it, and expanding each card reveals the actual active child formations from Supabase.

No SQL migration is required for this visual update. It uses the existing `get_blocf_organization_directory()` RPC and does not modify database records.
