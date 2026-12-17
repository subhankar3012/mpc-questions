# Routing and admin guide

## Public routes (`src/App.tsx`)

- `/` — Original MPC Autonomous College landing page (`Home.tsx`, `StepFinder`, Programme Directory, Archive Stats)
- `/questions` — Question Bank progressive feed with 4 unified filters and hybrid search (`QuestionBank.tsx`)
- `/questions/:slug` — Individual paper viewer with sticky left scan carousel, right OCR panel, and dual download (`PaperViewerPage.tsx`)
- `/syllabus` — Official Course Syllabi directory with typographic `SyllabusPostCard` progressive feed (`SyllabusDirectoryPage.tsx`)
- `/syllabus/:slug` — Official syllabus viewer (`CourseSyllabusPage.tsx` + `SyllabusCurriculumArticle.tsx`)
- `/upload` — 3-step WebP question paper upload wizard (`Upload.tsx`)
- `/syllabus/upload` — Official syllabus PDF submission (`UploadSyllabus.tsx`)
- `/about`, `/articles`, `/articles/:slug`, `/cgpa-calculator`, `/docs`, `/docs/:slug`, `/docs/:sectionSlug/:docSlug`, `/donate`, `/contact`, `/privacy`, `/terms`

### Legacy redirects
- `/article` -> `/articles`
- `/sgpa-calculator` -> `/cgpa-calculator`
- `/paper/:id` -> `/questions/:id`
- `/papers`, `/courses`, `/courses/:courseSlug`, `/departments/*`, `/subjects/*`, `/years/*`, `/question-papers/*` -> `/questions`
- `/courses/:courseSlug/syllabus` -> `/syllabus/:courseSlug`
- `/colleges/:collegeSlug/syllabus` -> `/syllabus`
- `/colleges/*` -> `/questions`

### Public security hygiene
- Public pages (`SyllabusCurriculumArticle.tsx`, `Footer.tsx`, `Navbar.tsx`) expose zero visible links to the Admin portal.
- Secret entry: clicking `© 2026 MPC Questions` in `Footer.tsx` 6 times rapidly (desktop) or 5 taps / 3s long-press (mobile) navigates to `ADMIN_BASE_PATH`.

## Modular 5-tab Admin Command Center

Mounted at `ADMIN_BASE_PATH` (`/secure-mpc-mgmt-9x7k2` by default via `VITE_ADMIN_PATH` in `src/config/routes.ts`, with `/admin/*` redirecting cleanly to `ADMIN_BASE_PATH`):

1. **Overview & Approval Queue (`${ADMIN_BASE_PATH}`):** Summary metrics and 1-click Approve / Reject queue. Approving a paper triggers `POST /api/webhooks/paper-approved` on the Cloudflare Worker (with Admin JWT) to purge `/sitemap.xml` and `/llms.txt` edge caches and fire IndexNow.
2. **Papers & Bulk OCR (`${ADMIN_BASE_PATH}/papers`):** Filterable paper management, inline metadata/OCR editor (`AdminPaperQuestionsEditor`), and server-side OCR (`POST /api/ocr`).
3. **Departments & Semesters (`${ADMIN_BASE_PATH}/departments`):** Manage all 67+ MPC programmes (`program_level` `'UG'` / `'PG'`) and auto-synced semesters.
4. **Content Hub (`${ADMIN_BASE_PATH}/content`):** Unified management for Syllabi, Notices, and Docs (`?tab=syllabus|notices|docs`).
5. **Settings & Security (`${ADMIN_BASE_PATH}/settings`):** Site settings (`maintenance_mode`, `auto_approve_uploads`), Donations, Contacts, Reports, and Security (`?tab=donations|contacts|reports|security`), using accessible `<Modal>` / `<DangerousActionModal>` dialogs instead of `window.alert`/`confirm`/`prompt`.
