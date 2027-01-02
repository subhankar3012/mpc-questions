# Routing and admin guide

Latest owner direction, 2 January 2027. Antigravity handles live testing and deployment. Reuse the existing Portfolio Notifications Apps Script with owner-only delivery, a separate MPC signing secret and a scoped handler. The local bundle supersedes the separate project plan. No live send or release. [Antigravity mail handoff](ANTIGRAVITY_MAIL_HANDOFF.md).

## Local OCR monitor · 2 January 2027

OCR logs use 25-row exact-count pages, approved-only search, latest updates or oldest uploads, a separate queue summary and up to five running jobs. Only the model breakdown samples the latest 200. Failed summary reads report an error. Retry requires a still-failed approved record without protected text or verification and a returned row.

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

## Admin navigation

See the [admin workflow audit](ADMIN_WORKFLOW_AUDIT.md) for the open moderation, authentication and reporting issues and the proposed replacement layout. The sections below describe current routes.

Mounted at `ADMIN_BASE_PATH` (`/secure-mpc-mgmt-9x7k2` by default via `VITE_ADMIN_PATH` in `src/config/routes.ts`, with `/admin/*` redirecting cleanly to `ADMIN_BASE_PATH`):

[The route registry](../src/pages/admin/adminRouteRegistry.ts) drives the sidebar, drawer, page titles, tabs and search. Existing deep links remain valid.

- Today merges pending uploads, pending issues and unread messages by creation time. The queue parameter selects uploads, issues or messages. Each row opens its Inbox destination with a focus UUID. Show all removes that filter. Add paper opens /papers?upload=true. Approval stays in Uploads and triggers the Worker paper-approved webhook for cache invalidation and IndexNow.
- Inbox groups /uploads with paper issues and messages (/settings?tab=reports or contacts). The badge counts pending uploads only and disappears on zero or unavailable counts.
- Papers groups /papers, /ocr-logs and /content?tab=review. Both editor aliases stay in Papers. Ctrl/Cmd+K searches destinations and Enter submits a paper query to /papers?q=.
- Academics groups /departments, /content?tab=syllabus and /syllabus-logs.
- Publishing groups /content?tab=notices and /content?tab=docs.
- Reports shows /settings?tab=donations&view=submissions.
- Settings groups the general, donations and security tabs at /settings. The profile includes Student view and Logout.

## Added archive and review routes

/courses/:dept/:semester uses a department UUID and semester number. /copyright and /editorial-policy are public. Papers > Paper analysis (?tab=review) lists approved sources, shows the scan and syllabus links and supports editing, returning, approving and publishing. Review syllabus assignment and verify every assertion. Retry rebuild is independent of saving. The ad toggle lives in the same hub and defaults off.

## Local safety changes, 2 January 2027

When assurance cannot be checked the workspace remains closed. Retry sign-in. TOTP completion requires a fresh AAL2 session for the pending user and a second role check. Cancellation invalidates pending checks. A delayed successful challenge triggers local sign-out. Token expiry closes the workspace. Security settings offer Retry when factor lookup fails. Scan replacement is limited to equal page counts without existing OCR. Reload after an uncertain save before retrying. In the local Worker, paper deletion retains the underlying scan files. Direct object URLs can remain accessible. A revision history reference can block deletion.

## Batch 0 local navigation

Sidebar, mobile drawer and breadcrumbs use the configured base plus the selected query tab. The default tabs are general and syllabus. Paper editor aliases highlight the paper list. The health label stays Not checked until monitoring is implemented. See [batch tracker](MASTER_TODO.md#admin-redesign-batches).

Student navigation lists Question Bank, Syllabus and Upload. Articles, CGPA calculator and Handbook remain accessible at their existing URLs.

## Database update, 2 January 2027

Review requests only permitted columns. Batch 3 remains pending owner review. The local Today card reads attempted events by recorded_at and deployed events by completed_at with a deployment ID. A queued hook cannot confirm deployment. Retry repeats only the failed read. The trusted Pages completion integration remains pending. See [database verification](DB_VERIFICATION_20270102.md).

## Phase 3 local changes

Admin sign-in and recovery use /api/access on the Worker. The recovery callback remains /admin/reset-password. Today shows Realtime delivery updates and CSV reports. See [verification and rollout](PHASE_3_ACCESS.md).

Local admin access now uses same-origin /api/access routes in Vite and the configured Worker in production. Login, recovery and password settings strip whitespace from email and password inputs. Existing passwords containing spaces require recovery.
