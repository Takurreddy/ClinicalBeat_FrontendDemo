# ClinicalBeat Frontend Client Demo

This folder is an isolated, static preview for client demonstrations. It does
not use Supabase credentials, authenticate accounts, submit demo-request forms,
or connect to the ClinicalBeat backend.

## Demo profiles

Choose a profile from the sign-in dialog or use the Student and Doctor preview
links on the landing page. Patient, Doctor, and Student profiles are simulated
in the browser. The names, email addresses, and records in `demo-users.json` are
synthetic; no passwords are used.

The preview is for interface walkthroughs only. Do not enter real credentials
or patient information. Backend-dependent actions are read-only/unavailable.

## Deploy to Vercel

1. Import the repository into Vercel and set the project root to
   `frontend_vercel_demo`.
2. Use the **Other** framework preset with no build command and `.` as the
   output directory.
3. Deploy. `vercel.json` maps the existing `/chat`, `/signin`, and `/signup`
   paths to the static page.

When authentication is ready, configure it separately using Vercel environment
variables and a trusted backend/serverless integration. Do not put service-role
keys or real credentials in this static folder.

## Explore the sitemap

Open `sitemap.html` for a searchable index of the six branches in the supplied
ClinicalBeat diagram. Each of the 58 links opens a fresh walkthrough. A role
link can also target a tool, for example `/?demo=doctor&view=rounds`. The
last selected sample profile is remembered by the browser.

On a wide display, hover over the top navigation or press Enter or Down on
a category. Press Escape to close it. On small screens, open the menu button
and tap a category. The public site also links to the sitemap under Platform.

Press Ctrl+K or Command+K in the workspace to search for tools. Recently
opened tools appear on the dashboard. Use the pause button on the landing
page or dashboard to stop the animated wallpaper. Low bandwidth mode and
the system's reduced motion setting also stop the animation.

Open the language button in the header to choose the dialogue language.
Use the arrow keys and Enter, or tap a name. The choice is saved in this
browser and applies to the virtual patient interview and chat input.

### Demo boundaries

- Case notes, appointments, the diary, medicine list changes, review actions
  and assignments are practice records held in memory. Reloading resets them.
  Some pre-existing display, profile and reminder preferences use browser storage.
- Consultations use scripted examples. Uploaded files produce a fixed fictional
  illustration. No file contents are sent for analysis. Clinical responses,
  scores and medicine examples must not guide care.
- The student simulator provides two cases with interviews and a debrief in
  English, Hindi, Telugu, Spanish, Russian, Kyrgyz and Arabic. The app controls
  and detailed clinical case pages remain in English. The question set, revision
  dates and readiness measures are examples, pending approved course material.
- The evidence selection is fixed. The research reader links to PubMed
  [42973964](https://pubmed.ncbi.nlm.nih.gov/42973964/) and
  [42894477](https://pubmed.ncbi.nlm.nih.gov/42894477/). Opening links visits
  the original source. There is no live literature or notification service.
- Verification, billing, care invitations, booking, admin review and faculty
  workflows are simulations. There is no account provisioning, external
  messaging, payment processing, or sharing with another person.
