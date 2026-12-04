# BLOC F Military Organization Portal

A responsive, government-inspired public website for the fictional BLOC F Military Organization of Bloc F Nation.

## Current version

This is the **public homepage foundation**. It includes:
- Responsive homepage and navigation
- Organization overview and principles
- Leadership placeholder
- Command structure overview
- News and announcements preview
- Contact section
- Original SVG crest

The login link currently points to `login.html`, and the organization/news links point to pages that will be added in later development steps.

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

## Planned next steps

1. Add the News, Organization, Contact and Login pages.
2. Connect Supabase for authentication and database services.
3. Implement role-based access control for Chief of Staff, Vice Chief of Staff, High Command, Command, Staff and Personnel.
4. Add personnel records, rank history, promotion workflows and the admin dashboard.

## Security note

GitHub Pages only hosts static files. Never put passwords, private API keys, service-role keys or sensitive personnel information in this repository or browser-side JavaScript. Authentication and access control must be enforced by a backend such as Supabase with appropriate Row Level Security policies. This initial version contains no real authentication or private personnel database.
