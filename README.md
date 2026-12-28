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

## Sitemap coverage

The demo follows the ClinicalBeat site map: public site and sign-up, student,
doctor and patient flows, shared knowledge core, and account/trust/admin.
Role workspaces include Virtual Patients & Practice (student), Command Centre
& My Practice (doctor), Find a Doctor & Health Library (patient), and Trust,
Account & Admin (all roles). New sections use illustrative demo data only.
