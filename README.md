# BLOC F Military Organization Portal

A responsive, government-inspired public website for the fictional BLOC F Military Organization of Bloc F Nation.

## Current version

This is **Phase 3** of the BLOC F portal. It includes:
- Responsive homepage and navigation
- Organization overview and principles
- Leadership placeholder
- Command structure overview
- News and announcements preview
- Contact section
- Original SVG crest
- Dedicated leadership directory page (`leadership.html`)
- Dedicated organization and role structure page (`organization.html`)

The project includes a Supabase-backed login and personnel management starter, plus the public homepage, leadership directory, and organization structure pages.

## Run locally

No build tools are required.

1. Extract the project folder.
2. Open `index.html` in a browser, or use the VS Code Live Server extension.
3. The Google Fonts and hero background image require an internet connection. Replace them with local assets if you want a fully self-contained offline version.

## Publish with GitHub Pages

1. Create a GitHub repository named `bloc-f-military-portal` (or another name you prefer).
2. Upload the **contents** of this folder to the repository root. `index.html` must be at the root.
3. Open **Settings → Pages** in the repository.
4. Under **Build and deployment**, select **Deploy from a branch**.
5. Select branch `main` and folder `/ (root)`, then save.
6. After GitHub finishes deployment, the site will be available at:
   `https://YOUR-USERNAME.github.io/bloc-f-military-portal/`

## Supabase connection (configured)

The browser configuration in `js/supabase-config.js` is prefilled with the BLOC F Supabase Project URL and publishable key supplied for this project. The publishable key is intended for browser use; database access must still be protected by the Row Level Security (RLS) policies in `supabase/schema.sql`.

Before using the portal, confirm that you have run `supabase/schema.sql` in the Supabase SQL Editor, configured the Supabase Authentication Site URL and Redirect URLs for your deployed GitHub Pages address, and created authorized user accounts. Do not commit a service-role key, secret API key, database password, or real sensitive personnel data.

### Deploy updates

Upload the contents of this updated project folder to the root of your existing GitHub repository and allow GitHub Pages to redeploy. The live site does not update just because the local files changed.

## Security note

GitHub Pages only hosts static files. Never put passwords, secret API keys, service-role keys or sensitive personnel information in this repository or browser-side JavaScript. The Supabase publishable key is designed for browser use; RLS policies are essential. Authentication and access control must be enforced by a backend such as Supabase with appropriate Row Level Security policies. This initial version contains no real authentication or private personnel database.


## U.S. Army rank catalogue (Phase 3)

The personnel register now uses the **U.S. Army** rank structure, with 29 selectable entries across commissioned officers, warrant officers, and enlisted personnel. Each rank displays its abbreviation and pay grade. Promotion ordering runs from senior to junior so the promotion workflow only accepts advancement to a higher rank.

The catalogue includes both E-4 specialties (Specialist and Corporal), both E-8 positions (Master Sergeant and First Sergeant), the E-9 senior enlisted positions (Sergeant Major, Command Sergeant Major, and Sergeant Major of the Army), W-1 through W-5, O-1 through O-10, and the special wartime grade General of the Army. General of the Army and Sergeant Major of the Army are special senior appointments, not routine promotion targets.

**Database update:** run the updated `supabase/schema.sql` in the Supabase SQL Editor before using the new rank list. The script replaces the old rank catalogue. If you have already created personnel or promotion records that reference the old Tunisian rank codes, PostgreSQL will block the catalogue deletion rather than silently changing those records; update those records to appropriate U.S. Army ranks first, then rerun the script.

Official reference: [U.S. Army Ranks](https://www.army.mil/ranks/).


## Phase 4 — Live organization directory

The Organization page now loads units from the Supabase `public.units` table. The page uses the public read-only SELECT policy created in the Phase 4 setup. Unit creation, editing, and deletion remain restricted to authorized senior administrators by database RLS.

New files: `js/organization.js` and `css/organization.css`. The page requires the existing Supabase project URL and publishable key in `js/supabase-config.js`.
