# Changes Summary

All changes below are grouped by phase against commits on `master` in `campuslost/`.

## Baseline
- `3dac7e9` — `Baseline before review fixes`
- Confirmed `server/.env`, `node_modules`, and `dist` remain excluded via `.gitignore`.

## Phase 1 — Backend logic & security fixes (`607cfa5`)
- `server/src/controllers/claimController.js`:
  - Extracted shared `isAdminOnlyItem(item)` helper used across `decideClaim` and `completeClaim`.
  - Blocked finders (`403`) from completing handovers on sensitive or Security-desk-held items (`completeClaim`).
  - Notified admin accounts with `/admin/claims/:id` deep links and clarified Security desk custody messages on claim creation (`createClaim`).
  - Rejected claim submissions against hidden items with `404`.
  - Replaced non-atomic multi-step updates in `decideClaim`, `completeClaim`, and `withdrawClaim` with conditional atomic `findOneAndUpdate` filters returning `409` if state changed concurrently.
- `server/src/models/Item.js`:
  - Added `approvedClaim` field to coordinate single-claim approval locks on standalone MongoDB without transactions.
- `server/src/controllers/itemController.js`:
  - Restricted public `listItems` status filtering for non-admin callers to `['open', 'matched', 'claim-pending']`.
  - Extended `closeItem` so closing an item rejects both `pending` and `approved` claims.
  - Wrapped report creation DB writes in `try/catch` to unlink uploaded image files via `unlinkUploadedImages` on failure.
- `server/src/controllers/adminController.js` & `server/src/middleware/upload.js`:
  - Exported `unlinkUploadedImages` in `upload.js` and cleaned up walk-in upload files on error (`createWalkInItem`).
  - Updated `closePendingClaimsForItem` to close both `pending` and `approved` claims.
- `server/src/controllers/authController.js` & `server/src/routes/authRoutes.js`:
  - Updated `deleteMe` to reject `pending` and `approved` claims on user's items (`"The reporter deleted their account"`), notify claimants, and remove `Match` docs while preserving `Item` docs and photos.
  - Updated `GET /api/auth/me` to use `optionalAuth`, returning `200 { user: null }` and clearing stale/banned auth cookies when unauthenticated.
- `server/src/routes/claimRoutes.js` & `server/src/routes/flagRoutes.js`:
  - Applied `writeLimiter` after `requireAuth` on `POST /api/claims/:id/messages` and `POST /api/items/:id/flag`.
- `server/src/utils/serialize.js`:
  - Added `formatShortName` so non-owner, non-admin viewers see shortened reporter names (`"First L."`).
  - Hid `color`, `brand`, and `description` and set `detailsHidden: true` for sensitive items viewed by strangers.
- `client/src/pages/ClaimDetail.jsx`, `client/src/components/items/ItemFacts.jsx`, `client/src/pages/ItemDetail.jsx`, `client/src/pages/ItemDetail.module.css`, `client/src/components/items/ItemRow.jsx`, `client/src/components/items/ItemCard.jsx`, `client/src/context/AuthContext.jsx`:
  - Hid complete-handover action from finders for sensitive/desk-held claims.
  - Displayed Security desk verification privacy notice on sensitive items for strangers.
  - Handled `200 { user: null }` responses from `/api/auth/me`.
- `server/tests/claims.test.js`, `server/package.json`, `README.md`:
  - Added 8 API integration tests covering custody handovers, admin notifications, claim closure/concurrency, hidden item checks, public status filters, sensitive field redaction, and logged-out `/api/auth/me`.

## Phase 2 — Edit report, password reset, notification count, finder guidance (`c58bb36`)
- `server/package.json`, `server/package-lock.json`, `server/.env.example`, `server/src/config/env.js`, `server/src/services/mail.js`, `README.md`:
  - Added `nodemailer` and `mail.js` supporting optional SMTP delivery or dev console reset links.
- `server/src/models/User.js`, `server/src/controllers/authController.js`, `server/src/routes/authRoutes.js`, `client/src/api/auth.js`:
  - Implemented `POST /api/auth/forgot-password` (SHA-256 30-minute token, blocked for admin accounts) and `POST /api/auth/reset-password` (bcrypt password update without auto-login).
- `client/src/pages/EditItem.jsx`, `client/src/App.jsx`, `client/src/components/items/ItemForm.jsx`, `client/src/components/items/ItemForm.module.css`, `client/src/pages/ItemDetail.jsx`:
  - Added `/items/:id/edit` route reusing `ItemForm` (`mode="edit"`) with locked type and read-only photos via JSON `PATCH`.
  - Exposed `Edit report` action for item owners when status is `open` or `matched`.
  - Added finder guidance helper notes under Description and Hidden detail on found reports.
- `client/src/pages/Login.jsx`, `client/src/pages/Auth.module.css`, `client/src/pages/ForgotPassword.jsx`, `client/src/pages/ResetPassword.jsx`:
  - Added Forgot password flow and Reset password screen.
- `client/src/components/layout/Header.jsx`:
  - Added 60-second background `unreadCount` refresh polling that pauses when `document.hidden` and cleans up on logout/unmount.

## Phase 3 — Visual & UX refinements (`656fbef`)
- `client/src/components/items/ItemCard.jsx`, `client/src/components/items/ItemCard.module.css`:
  - Kept 3:2 `.mediaPhoto` frames for photo cards, switched photo-less cards to compact `76px` `.mediaBand` category headers, removed fade-in stagger, and aligned `StatusLabel` (`open` included) at card bottoms with location/date metadata.
- `client/src/pages/Browse.jsx`, `client/src/pages/Browse.module.css`:
  - Rendered compact `<ItemList />` rows in `.mobileListCard` below `640px` while keeping the card grid on larger viewports.
- `client/src/components/items/MatchBreakdown.jsx`, `client/src/components/items/MatchBreakdown.module.css`:
  - Added `heading` prop support and filtered displayed `sharedWords` to exclude 1–2 character tokens and ordinals (preserving `matcher.js`/`text.js`).
- `client/src/pages/Home.jsx`, `client/src/pages/Home.module.css`:
  - Added `heading="Match score"` to match preview, updated Step 3 handover copy to cover both direct handover and Security desk collection, and paired `"Lost your ID card or wallet?"` beside `"Found something sensitive?"` in `.sensitiveGrid`.
- `client/src/hooks/useDocumentTitle.js`:
  - Switched title updates to `useLayoutEffect` for immediate tab title updates on navigation.
- `client/src/pages/Admin.jsx`:
  - Replaced `'—'` audit metadata fallback with `'None'`.
- `docs/DESIGN.md`, `docs/AUDIT.md`:
  - Regenerated design system documentation and recorded post-Phase-3 audit checks.

## Phase 4 — Code health & Admin split (`e3194ad`)
- `client/src/components/admin/adminSections.js`, `AdminOverview.jsx`, `AdminItems.jsx`, `AdminClaims.jsx`, `AdminCustody.jsx`, `AdminFlags.jsx`, `AdminUsers.jsx`, `AdminAudit.jsx`, `AdminSettings.jsx`:
  - Extracted section definitions and each Admin portal section out of `Admin.jsx` and `AdminPortalLayout.jsx` into focused components using `Admin.module.css`.
- `client/src/pages/Admin.jsx` & `client/src/components/layout/AdminPortalLayout.jsx`:
  - Reduced `Admin.jsx` to tab coordination and shared drawers/dialogs, and moved `ADMIN_SECTIONS` to `adminSections.js`.
- `client/src/pages/ClaimDetail.jsx`:
  - Extracted `claimStatus = claim?.status` to clear `react-hooks/exhaustive-deps` warning.
- `client/src/context/useAuth.js`, `client/src/context/AuthContext.jsx`, and callers (`AdminPortalLayout.jsx`, `AdminRoute.jsx`, `Header.jsx`, `ProtectedRoute.jsx`, `AdminLogin.jsx`, `ClaimDetail.jsx`, `ItemDetail.jsx`, `Login.jsx`, `MyActivity.jsx`, `Register.jsx`):
  - Separated `AuthContext`/`useAuth` into `useAuth.js` and refactored the initial session check effect in `AuthContext.jsx` to clear `only-export-components` and `set-state-in-effect` warnings.

## Photo upload fixes
- `client/src/components/items/ItemForm.jsx`:
  - Added `key="next-btn"` on the Next button and `key="submit-btn"` on the Submit button so React does not reuse the `<button>` across the Step 2 to Step 3 transition and trigger premature form submission.
  - Added `if (step < 3) { handleNext(); return; }` at the start of `handleSubmit` right after `e.preventDefault()` so pressing Enter in Step 1 or Step 2 advances steps instead of submitting the form.
- `client/src/components/items/ImagePicker.jsx`:
  - Added a secondary `"Take photo"` button (`Camera` icon) backed by a hidden `<input type="file" accept="image/*" capture="environment">`, hidden alongside the dropzone when 3 photos are attached.
  - Added client-side image shrinking (`shrinkImageFile`) before type and 3 MB validation for every picked or dropped photo: decodes via `createImageBitmap(file, { imageOrientation: 'from-image' })`, scales to at most `1600px` on the longest side without upscaling, exports `image/jpeg` at `0.85` quality as `<original-name>.jpg`, shows `"This photo format isn't supported. Try a JPEG or PNG."` on decode failure, keeps the 3 MB safety check, shows `"Preparing photo..."`, and disables controls while processing.
- `client/src/components/items/ImagePicker.module.css`:
  - Added disabled dropzone state (`.dropzoneDisabled`) and camera row / preparing status styling (`.cameraRow`, `.preparingText`).

## Production readiness

### Part 1 — Build and start on a fresh host
- `package.json`:
  - Updated `build` script to `"npm ci --prefix server --omit=dev && npm ci --prefix client && npm --prefix client run build"` so production hosts install server runtime dependencies, client build dependencies, and build `client/dist`.
  - Added `"engines": { "node": ">=20" }` while preserving `dev`, `start`, `seed`, and `test`.
- `server/package.json` & `client/package.json`:
  - Added `"engines": { "node": ">=20" }`.

### Part 2 — Server hardening
- `server/package.json` & `server/package-lock.json`:
  - Added `compression` dependency.
- `server/src/config/env.js`:
  - Added `APP_URL`, `TRUST_PROXY`, `ALLOW_LOCAL_DB`, `UPLOADS_DIR`, and `SMTP_CONFIGURED`.
  - Enforced production startup checks rejecting short/example `JWT_SECRET`, missing/example `ADMIN_PASSWORD`, localhost `MONGO_URI` (unless `ALLOW_LOCAL_DB=true`), and missing/invalid `APP_URL`.
- `server/src/server.js`:
  - Redacted `MONGO_URI` credentials on startup log (`Connected to MongoDB (<host>)`).
  - Added `SIGTERM`/`SIGINT` graceful shutdown (`server.close`, `clearInterval`, `mongoose.connection.close`), `unhandledRejection` logging, production SMTP disabled warning, and writable `UPLOADS_DIR` check.
- `server/src/app.js`:
  - Configured `trust proxy` (`env.TRUST_PROXY`), disabled `x-powered-by`, added `compression()`, enabled `cors()` in production only when `CLIENT_URL` differs from `APP_URL`, added `GET /api/health` (`200`/`503` based on MongoDB readyState), set cache headers (`/uploads` 7d, `/assets` 1y `immutable`, `index.html`/SPA `no-cache`), and configured Helmet CSP `img-src` (`'self'`, `data:`, `blob:`).
  - **CSP `upgrade-insecure-requests` choice**: Kept `upgrade-insecure-requests` enabled in production when `APP_URL` starts with `https://`, and omitted it when `!IS_PROD` or `APP_URL` begins with `http://` so local HTTP production verification (`http://localhost:5000`) loads local scripts, styles, and uploads cleanly without forced HTTPS upgrades.
- `server/src/middleware/errorHandler.js`:
  - Returned `400` `"Request body is not valid JSON"` on `entity.parse.failed` errors and logged production `500` errors (`method`, `path`, `message`, `stack` only, without request bodies or cookies).
- `server/src/utils/authCookie.js`, `server/src/models/User.js`, `server/src/middleware/auth.js`, `server/src/controllers/authController.js`, `server/src/routes/authRoutes.js`, `server/src/services/mail.js`, `server/src/controllers/metaController.js`:
  - Centralized JWT cookie options/clearing in `authCookie.js`.
  - Added `User.tokenVersion` (`tv` JWT claim), verified it in `middleware/auth.js`, and incremented it on password reset, admin ban, and account deletion.
  - Built password reset links from `env.APP_URL`, switched reset email sending to non-blocking fire-and-forget with error logging, added `passwordResetEnabled` to `GET /api/meta`, and returned `503` from forgot/reset routes when disabled in production.
  - Enforced 8–72 character password length on server routes (`register`, `reset-password`) and client forms (`Register.jsx`, `ResetPassword.jsx`), and required current password (`400`/`401`) in `DELETE /api/auth/me` and `MyActivity.jsx` (`client/src/api/auth.js`, `client/src/context/MetaContext.jsx`, `client/src/pages/Login.jsx`).
- `server/src/routes/adminRoutes.js`, `server/src/controllers/adminController.js`, `client/src/components/admin/AdminUsers.jsx`, `client/src/pages/Admin.jsx`:
  - Removed `'admin'` role promotion from user update validation, controller, and Admin UI menu; rewrote `listAuditLogs` to filter `action` prefix and `q` (matching user IDs, `action`, `targetType`, and `meta.*` escaped regex) directly in MongoDB with `countDocuments`, `skip`, and `limit`.
- `server/src/middleware/upload.js`, `server/src/models/Notification.js`, `server/src/seed/seed.js`, `server/tests/claims.test.js`:
  - Switched upload storage/cleanup to `env.UPLOADS_DIR`, added a 90-day TTL index on `Notification.createdAt`, guarded `seed.js` against running in production without `--force`, and added integration tests for health, delete-account password checks, role validation, `tokenVersion` revocation, and invalid JSON handling.

### Part 3 — Data and privacy fixes
- `server/src/utils/serialize.js`, `client/src/components/items/ItemCard.jsx`, `client/src/components/items/PhotoFrame.jsx`:
  - Scoped sensitive item field/photo redaction (`detailsHidden`, `imagesHidden`) to `type === 'found'` when viewed by non-owners/non-admins so sensitive lost items remain recognizable to finders.
  - Stripped internal fields (`approvedClaim`, `isHidden`, `isDemo`, `__v`) from `serializeItem` responses to non-admin callers.
  - Updated `ItemCard.jsx` and `PhotoFrame.jsx` thumbnails to hide photos based on `imagesHidden` rather than blocking sensitive lost item photos.
- `server/src/controllers/itemController.js`:
  - Clamped `page` to `pages` in `listItems` so out-of-range page requests return the last page instead of an empty list.
  - Extended `listItems` search (`q`) to match campus zone labels (`ZONES`) and `locationDetail`, fall back to case-insensitive escaped regex when `$text` yields no matches or `q.length < 4`, and restrict non-owner/non-admin searches on sensitive `found` items to `title` and location fields only.
- `server/tests/claims.test.js`:
  - Added integration checks covering internal field omission, visible sensitive lost-item details, page clamping, zone/partial-word search, and sensitive-found search redaction.

### Part 4 — Frontend robustness
- `client/src/components/layout/ErrorBoundary.jsx`, `client/src/components/layout/ErrorBoundary.module.css`, & `client/src/App.jsx`:
  - Added `ErrorBoundary` wrapping app routes with friendly recovery UI ("Reload page" and home link), `console.error` reporting, and single-shot automatic reload via `sessionStorage` on dynamic chunk load failures.
- `client/src/api/client.js`, `client/src/context/AuthContext.jsx`, `client/src/pages/Login.jsx`, `client/src/components/layout/Header.jsx`, `client/src/components/layout/Header.module.css`, `client/src/components/layout/ProtectedRoute.jsx`, & `client/src/components/layout/AdminRoute.jsx`:
  - Caught fetch network failures in `apiRequest` to throw `ApiError("Can't reach CampusLost right now. Check your connection and try again.", 0)` and emit `campuslost:network-error`/`campuslost:network-ok`.
  - Dispatched `campuslost:session-expired` on unexpected `401` responses (excluding auth endpoints), clearing user state in `AuthContext`, redirecting to `/login` with `state.from` and `"Your session expired. Please log in again."`, and restoring the original path after login.
  - Added `connectionError` tracking in `AuthContext` so network failures on `/auth/me` or background calls display a connection banner with Retry in `Header.jsx` and avoid falsely kicking users out on protected routes.
- `client/src/pages/ItemDetail.jsx`, `client/src/pages/ClaimDetail.jsx`, & `client/src/pages/ClaimNew.jsx`:
  - Displayed a clean `"Report not found"` state (`"This report doesn't exist or was removed."` + `"Browse reports"`, without `"Try again"`) on `400` invalid ID and `404` responses, reserving `"Try again"` for network and `5xx` errors.
- `client/src/pages/Home.jsx`:
  - Always rendered `"How matching works"` and its 3 steps using either a live database match or a static `STATIC_EXAMPLE_MATCH` labeled `"Example"`.
- `client/index.html`:
  - Added `<meta name="theme-color" content="#0F1B2D" />`, Open Graph title/description/type tags, and `<noscript>` fallback message.

### Part 5 — Docs
- `README.md` & `server/.env.example`:
  - Documented every production environment variable (`APP_URL`, `TRUST_PROXY`, `ALLOW_LOCAL_DB`, `UPLOADS_DIR`, `ALLOWED_EMAIL_DOMAIN`, `JWT_SECRET`, `ADMIN_*`, `SMTP_*`) and added the `## Deployment` guide covering single-service build/start commands, same-domain deployment, persistent disk for `UPLOADS_DIR`, `/api/health`, seed protection, and single-instance operation.

### Fix delete-account 401 and session-expiry edge cases
- `server/src/controllers/authController.js`:
  - Changed `deleteMe` wrong-password response from `401` to `400` (`"Current password is incorrect"` with `fields.password`) so client 401 session-expiry handling does not log out the user on a typo.
- `client/src/pages/MyActivity.jsx`:
  - Displayed `err?.fields?.password` inline under the current password input inside the delete-account confirmation dialog.
- `client/src/context/AuthContext.jsx` & `client/src/pages/AdminLogin.jsx`:
  - Tracked active `user` in `userRef` so `handleSessionExpired` ignores `401` events when no user is logged in, and routed `/admin*` session expirations to `/admin/login` with `state.from` and the session-expiry message rendered above the admin login form.
- `server/tests/claims.test.js`:
  - Updated test 10 to assert wrong current password returns `400` with `fields.password` and leaves the active session working (`GET /api/auth/me` returns the signed-in user).

### Live two-session testing fixes
- **Owner lost-report linking on claims** (`client/src/pages/ClaimNew.jsx`, `client/src/components/claims/ClaimForm.jsx`, `server/src/controllers/claimController.js`):
  - Preselected the claimant's highest-scoring non-dismissed matched lost report in `"Link one of your lost reports"` on `/items/:id/claim`, while keeping `"Do not link a lost report"` available.
  - Updated `createClaim` to automatically link the claimant's lost item when omitted if they have exactly one lost report with an active `Match` to the found item.
  - Updated `completeClaim` to include `"If this was your lost report <title>, it is now closed."` in the completion notification only when a lost report was linked.
- **`"I found this"` links found report to lost report (`forLost`)** (`client/src/pages/ItemDetail.jsx`, `client/src/pages/ReportItem.jsx`, `client/src/pages/ReportItem.module.css`, `server/src/models/Match.js`, `server/src/routes/itemRoutes.js`, `server/src/controllers/itemController.js`, `server/src/services/matchService.js`, `client/src/components/items/MatchBreakdown.jsx`, `client/src/components/items/MatchBreakdown.module.css`):
  - Added `forLost=<lostItemId>` to `/report/found` links from lost item detail pages; loaded and displayed `"You're reporting that you found: <title> (<refCode>). The owner will be notified."` on `ReportItem.jsx` (ignoring invalid/non-open/own items) and appended `forLost` on submit.
  - Added optional `forLost` validation (`isMongoId`, `found` items only) and validated target eligibility (open/matched, not hidden, `type: 'lost'`, different reporter) in `createItem`, upserting a `Match` with `source: 'finder-reported'` even below `MATCH_THRESHOLD`, moving `'open'` items to `'matched'`, and notifying the lost item reporter once.
  - Protected `finder-reported` matches from `findMatchesFor` stale-match cleanup and showed `"Reported by the finder"` instead of score breakdown in `MatchBreakdown.jsx`.
- **Handover confirmation dialog** (`client/src/pages/ClaimDetail.jsx`):
  - Added a `ConfirmDialog` before `"Mark as returned"` (`"Mark <title> as returned to <claimant name>? This closes the claim and can't be undone."`); verified admin handover flows already prompt confirmation.
- **Connection banner flow & Retry** (`client/src/components/layout/Header.jsx`, `client/src/components/layout/Header.module.css`, `client/src/context/AuthContext.jsx`):
  - Moved the connection banner out of `<header>` into normal document flow below the fixed header so it pushes content down instead of overlapping `PageHero`, and added `retryConnection()` in `AuthContext.jsx` so Retry re-checks server reachability and triggers `navigate(0)` on success.
- **Match notification details** (`server/src/services/matchService.js`):
  - Updated match notifications on both sides to include the titles of both the lost and found reports.
- **Not-found tab titles** (`client/src/pages/ItemDetail.jsx`, `client/src/pages/ClaimDetail.jsx`, `client/src/pages/ClaimNew.jsx`):
  - Set `document.title` to `"Report not found | CampusLost"` whenever the not-found state is displayed.
- **Automated tests** (`server/tests/claims.test.js`):
  - Added tests covering auto-linking a matched lost report without `lostItem`, completion notice behavior for linked vs. unlinked claims, match notification text for both sides, and `forLost` linking plus ignoring invalid targets (own, closed, hidden, or found items) and deduplicating against `findMatchesFor`.

## UI/UX review fixes and features

### Part 1 — Sensitive found item title privacy
- `server/src/utils/serialize.js`: Added `publicTitle(item, viewer)` returning `"<Category label> found at <Zone label>"` for sensitive found items when viewed by non-owners/non-admins, and applied it inside `serializeItem`.
- `server/src/controllers/itemController.js`: Updated `buildSearchClauses` so non-owner/non-admin searches match sensitive found items only on category label, location (`zone` label / `locationDetail`), and `refCode` (excluding real title, description, brand, and color), and used `publicTitle(item)` when notifying claimants on report close.
- `server/src/services/matchService.js`, `server/src/controllers/claimController.js`, `server/src/controllers/authController.js`, & `server/src/controllers/adminController.js`: Used `publicTitle` for non-finder/non-admin notifications (match notices to lost owners, claim messages/decisions/completions to claimants, account-deletion closures, and admin desk closure/handover notices).
- `server/tests/claims.test.js`: Updated search privacy assertions and added an end-to-end test verifying generated titles for strangers, real titles for owners/admins, search exclusion for `"leather"`/`"brown"`, and generated titles in match/claim notifications.

### Part 2 — Item detail layout above the fold
- `client/src/components/items/PhotoFrame.jsx` & `client/src/components/items/PhotoFrame.module.css`: Replaced the large 4:3 empty box when `imagesHidden` or `!src` with a compact `96px`-tall slim band showing category icon, category label, and `"Photo hidden to protect the owner"` when hidden.
- `client/src/pages/ItemDetail.jsx` & `client/src/pages/ItemDetail.module.css`: Moved item action buttons (`Start a claim`, `I found this`, `Edit report`, `Close report`, `Flag this report`) to the top of `.details` before the facts table, added a `< 640px` sticky bottom action bar with `env(safe-area-inset-bottom)` padding for non-owners on available reports, and consolidated security messaging into a single `.securityNotice` box.
- `client/src/components/items/ItemFacts.jsx`: Removed the duplicate `"Details hidden for security..."` table row.

### Part 3 — Matches tab and My activity naming
- `server/src/controllers/matchController.js`: Filtered `getMyMatches` to exclude `'claimed'` matches and any matches whose lost or found item has status `'returned'`, `'closed'`, or `'expired'`.
- `client/src/components/items/MatchBreakdown.jsx` & `client/src/components/items/MatchBreakdown.module.css`: Added `belongsToLabel` (`"For your lost/found report: <title> (<refCode>)"`) and optional primary `Claim this` button (`claimTo`).
- `client/src/pages/MyActivity.jsx`, `client/src/pages/MyActivity.module.css`, `client/src/components/layout/Header.jsx`, `client/src/pages/ClaimDetail.jsx`, `client/src/pages/AdminLogin.jsx`, & `client/src/pages/Privacy.jsx`: Renamed `"Student portal"` / header `"My reports"` navigation to `"My activity"`, added match ownership labels and `"Claim this"` links on the Matches tab, and removed `"Delete my account"` from the activity summary bar (moving to Settings in Part 6).
- `server/tests/claims.test.js`: Added a test verifying `getMyMatches` excludes matches involving closed items or `'claimed'` status.

### Part 4 — Smaller UI fixes
- `server/src/utils/serialize.js`, `client/src/components/items/ItemCard.jsx`, & `server/tests/claims.test.js`: Set `imagesHidden` on sensitive found items only when at least one photo was uploaded (`rawImages.length > 0`) so items without photos render normal category placeholders instead of `"Photo hidden"`.
- `client/src/pages/ItemDetail.module.css`, `client/src/pages/ClaimDetail.module.css`, `client/src/pages/ClaimNew.module.css`, `client/src/components/layout/Footer.module.css`, `client/src/pages/MyActivity.module.css`, & `client/src/pages/Home.module.css`: Enforced `44px` minimum tap targets via padding on mobile/touch viewports for breadcrumb chips, footer links, `"Flag this report"`, inline portal/home links, and tab controls.
- `client/src/components/items/ItemForm.jsx` & `client/src/components/items/ItemForm.module.css`: Added the lock-icon category legend (`"Sensitive: handed to the Security desk"`), compact 3-column mobile category tiles on phones, and single-line step labels (`What`, `Where`, `Submit`/`Save`) below `520px`.
- `client/src/pages/Home.jsx` & `client/src/pages/Home.module.css`: Added the signed-in `"Your activity"` strip above `"Recently handed in"` linking to My activity tabs (`Open reports`, `New matches`, `Claims waiting on you`).
- `client/src/styles/base.css`, `client/src/components/layout/PageLayout.jsx`, `client/src/components/layout/AdminPortalLayout.jsx`, & `client/src/pages/AdminLogin.jsx`: Added a focus-visible `"Skip to content"` link jumping to `<main id="main">`.

### Part 5 — Email notifications
- `server/src/models/User.js` & `server/src/utils/serialize.js`: Added `emailNotifications` boolean preference (`default: true`) on `User` and included it in `sanitizeUser`.
- `server/src/services/mail.js`: Extracted shared `createTransport()` and `sendMail()` helpers used by both password reset emails and notification emails.
- `server/src/services/notify.js`: Dispatched background emails after `createNotification` and `notifyMany` when SMTP is configured and `emailNotifications !== false` (logging `[email] to <address>: <subject>` in development without SMTP), with per-kind subjects, `APP_URL + link`, Settings opt-out note, and a 15-minute cooldown per `(user, claim link)` for `'message'` notifications.
- `server/tests/claims.test.js`: Added tests verifying notifications succeed with SMTP off, respect `emailNotifications: false`, format links/subjects, and debounce repeated message emails.

### Part 6 — Settings page
- `server/src/controllers/authController.js` & `server/src/routes/authRoutes.js`: Added `PATCH /api/auth/me` (updating validated `name`, `phone`, `usn`, and `emailNotifications`, ignoring `email` and `role`) and `POST /api/auth/change-password` (`authLimiter`, `400` on wrong/same password, `403` for the fixed admin account, increments `tokenVersion`, and re-issues the current session cookie).
- `client/src/api/auth.js`, `client/src/context/AuthContext.jsx`, `client/src/pages/Settings.jsx`, `client/src/pages/Settings.module.css`, `client/src/App.jsx`, & `client/src/components/layout/Header.jsx`: Added the protected `/settings` page with Profile, Password, Notifications toggle, and Danger zone (including the moved Delete my account dialog), plus `Settings` links in the header account menu and mobile drawer.
- `server/tests/claims.test.js`: Added tests for `PATCH /api/auth/me` email/role immutability, `400` on wrong password in `change-password`, revocation of other sessions while keeping the current session authenticated, and `403` on the admin account.

### Part 7 — Handover code
- `server/src/models/Claim.js`: Added `handoverCode` (`select: false`), `handoverAttempts` (default `0`), and `handoverLockedUntil`.
- `server/src/controllers/claimController.js` & `server/src/routes/claimRoutes.js`: Generated a 4-digit `handoverCode` via `crypto.randomInt` on approval for non-admin-only claims (without putting it into notifications or emails), exposed `handoverCode` in `GET /api/claims/:id` only to the claimant while approved (plus `handoverRequired`), verified submitted `code` in `completeClaim` with 5-attempt / 15-minute lockout (`400` / `429`) while keeping admin and legacy code-free claims working.
- `client/src/api/claims.js`, `client/src/pages/ClaimDetail.jsx`, & `client/src/pages/ClaimDetail.module.css`: Displayed `"Your handover code: <code>. Show this to the finder when you collect your item."` to the approved claimant and added a numeric `one-time-code` input with inline error display inside the finder's `"Mark as returned"` confirmation dialog.
- `server/tests/claims.test.js`: Updated finder-handover completion tests to pass the claimant's code and added tests for code visibility, wrong-code rejection and counting, 5-attempt lockout, and legacy claim completion without a code.
