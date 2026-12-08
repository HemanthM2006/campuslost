# CampusLost

CampusLost is a lost and found web platform built for students and staff of the Atria campus. Users can report lost or found belongings with real campus zones and indoor floors, browse and filter active listings, and review transparent automatic match suggestions. Claims follow a verified handover workflow either with the finder or through the Security desk in the Admin building for sensitive items.

## Requirements

- Node.js 20+ (verified on Node.js v24.12.0)
- MongoDB running locally on `127.0.0.1:27017`

## Setup

1. Install dependencies in all three packages:

```bash
npm install
npm --prefix server install
npm --prefix client install
```

2. Create `server/.env` from `server/.env.example`:

```bash
cp server/.env.example server/.env
```

3. Seed the database and start development servers:

```bash
npm run seed
npm run dev
```

Frontend runs at `http://localhost:5173` (proxying `/api` and `/uploads` to `http://localhost:5000`).

### Environment Variables (`server/.env`)

| Variable | Default | Purpose |
|----------|---------|---------|
| `PORT` | `5000` | Express server port |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/campuslost` | Local MongoDB connection string |
| `JWT_SECRET` | `change-me` | Secret for signing session JWT cookies (must be changed in production) |
| `CLIENT_URL` | `http://localhost:5173` | Allowed CORS origin in development |
| `ALLOWED_EMAIL_DOMAIN` | `""` | Optional email domain suffix enforced on registration (e.g. `atria.edu`) |
| `MATCH_THRESHOLD` | `50` | Minimum score (`0` to `100`) to save a `Match` document |
| `RETENTION_DAYS` | `60` | Days before `open` or `matched` reports automatically expire |
| `NODE_ENV` | `development` | Set to `production` so Express serves `client/dist` and sets secure cookies |
| `ADMIN_EMAIL` | `admin@campus.edu` | Email for the single fixed Security desk admin account created/synced at server start |
| `ADMIN_PASSWORD` | _required for admin_ | Password hashed with bcrypt on server start for the Security desk admin account |
| `SMTP_HOST` | `""` | Optional SMTP host for sending password reset emails via `nodemailer` |
| `SMTP_PORT` | `587` | Optional SMTP port (uses TLS when `465`) |
| `SMTP_USER` | `""` | Optional SMTP username |
| `SMTP_PASS` | `""` | Optional SMTP password |
| `MAIL_FROM` | `""` | Sender email address for password reset messages |

### Scripts

| Command (from root) | Action |
|---------------------|--------|
| `npm run dev` | Starts backend (`nodemon`) and frontend (`vite`) together |
| `npm run build` | Builds the production React bundle into `client/dist` |
| `npm start` | Starts the Express server (`server/src/server.js`) |
| `npm run seed` | Wipes the database, seeds users and 18 sample items, and runs matching |
| `npm test` | Runs matcher and claim/security unit tests (`node --test`; requires local MongoDB running on `127.0.0.1:27017` for `campuslost_test`) |
| `npm --prefix server run smoke` | Runs the end-to-end API smoke script |
| `node scripts/contrast.mjs` | Checks WCAG AA (`>= 4.5:1`) contrast across all color token pairs |

## Demo credentials

The single Security desk / Admin account (`ADMIN_EMAIL` and `ADMIN_PASSWORD`) is configured in `server/.env` and created or updated automatically with a bcrypt hash when the server starts (sign in at `/admin/login` to access `/admin`). Student demo accounts sign in at `/login` to access `/me`:

| Portal | Role | Email | Password |
|--------|------|-------|----------|
| Admin (`/admin/login`) | Admin | `ADMIN_EMAIL` from `server/.env` | `ADMIN_PASSWORD` from `server/.env` |
| Student (`/login`) | Student | `ananya@campus.edu` | `StudentPassword123!` |
| Student (`/login`) | Student | `rohan@campus.edu` | `StudentPassword123!` |
| Student (`/login`) | Student | `kavya@campus.edu` | `StudentPassword123!` |
| Student (`/login`) | Student | `vikram@campus.edu` | `StudentPassword123!` |

## Folder Structure

### Root & Docs

- `docs/` - Project brief, design specification, and audit checklist
- `scripts/` - Utility verification scripts such as WCAG contrast checks

### Client (`client/src/`)

- `api/` - Fetch wrapper (`credentials: "include"`) and per-resource API helpers
- `components/claims/` - Claim submission form, status timeline, and message thread
- `components/icons/` - Eight hand-written 20px SVG icons
- `components/items/` - Ledger row, item facts table, image picker, location selector, and match breakdown
- `components/layout/` - Site header, footer, page shell, and auth/admin route guards
- `components/skeletons/` - Layout-matched loading skeletons
- `components/ui/` - Reusable form controls, buttons, tabs, pagination, dialogs, and status labels
- `context/` - `AuthContext` and `MetaContext` (categories, zones, floors, desk info)
- `hooks/` - `useAsync`, `useDebounce`, and `useDocumentTitle`
- `pages/` - Route pages including Home, Browse, ItemDetail, ReportItem, MyActivity, ClaimNew, ClaimDetail, and lazy-loaded Admin
- `styles/` - Design tokens (`tokens.css`) and reset/typography (`base.css`)
- `utils/` - Date/status formatters and client-side form validators

### Server (`server/`)

- `scripts/` - End-to-end API smoke test (`smoke.js`)
- `src/config/` - Validated environment config (`env.js`) and Atria campus metadata (`campus.js`)
- `src/controllers/` - Request handlers for auth, meta, items, matches, claims, flags, notifications, and admin
- `src/middleware/` - Cookie auth guards, Multer/Sharp image stripping, rate limiters, validation, and error formatter
- `src/models/` - Mongoose schemas (`User`, `Item`, `Match`, `Claim`, `Flag`, `Notification`, `AuditLog`, `Counter`)
- `src/routes/` - Express routers mounted under `/api`
- `src/seed/` - Database seed script (`seed.js`)
- `src/services/` - Pure scoring engine (`matcher.js`), DB match sync (`matchService.js`), notifications, and expiry/retention jobs
- `src/utils/` - Tokenizer/synonyms, reference code generator, serialization privacy rules, and audit logging
- `tests/` - Node test suite for the matching engine
- `uploads/` - Processed EXIF-stripped `.webp` item photos

## Matching Algorithm

`scoreMatch(lost, found, campus)` in `server/src/services/matcher.js` computes a deterministic `0` to `100` score whenever a lost and found report are compared.

### Hard Rules (returns `null`, no match created)

- Categories differ (`lost.category !== found.category`)
- Found date is earlier than `lost.date - 1 day`
- Either item status is not `open` or `matched`
- Both items belong to the same reporter (filtered in `matchService.js`)

### Point Breakdown (100 points max)

| Component | Max Points | Scoring Rule |
|-----------|------------|--------------|
| Category | 30 | `30` when categories match |
| Text similarity | 25 | Cosine similarity of term-frequency vectors from `title`, `description`, `color`, and `brand` (lowercased, punctuation stripped, stopwords removed, trailing `s` stripped on words > 3 chars, campus synonyms mapped) multiplied by `25` |
| Location (zone & floor) | 20 | `20` same zone and same floor; `15` same zone with different or missing floor; `10` adjacent zones (`isAdjacent(a, b)` symmetric); `5` if either zone is `other`; `0` otherwise |
| Date proximity | 15 | `15` when absolute day difference `d <= 1`, decaying linearly to `0` at `14` days |
| Attributes | 10 | `5` for matching color (case-insensitive) + `5` for matching brand (case-insensitive) |

Pairs scoring at or above `MATCH_THRESHOLD` (`50`) are saved as `Match` documents, open items transition to `matched`, and both reporters receive a notification once per new match.

## Claim and Verification Flow

1. A user opens a found report and submits a claim (`POST /api/claims`) with identifying details, where lost, when lost, and an optional link to their lost report. The found item moves to `claim-pending`.
2. Private verification notes (`hiddenDetail`) and photos on sensitive items (`id-card`, `wallet`, `phone`, `keys`, `laptop`) remain hidden from claimants and public viewers.
3. The claimant, finder, and admins can exchange messages in the claim thread.
4. For standard items held `with-finder`, the finder (or an admin) approves or rejects the claim. For sensitive items or items held `at-desk`, only an admin can approve or reject.
5. After approval and in-person ID check, the finder or admin marks the claim completed (`POST /api/claims/:id/complete`). Both the found item and any linked lost item become `returned`, and competing pending claims are closed.

## Updating Campus Locations and Floors

Campus categories, zones, floors, and desk details live in `server/src/config/campus.js`:

1. Edit `ZONES` (each entry has `id`, `label`, `indoor`, and `adjacent[]`) or `FLOORS` (`id`, `label`). Adjacency is checked symmetrically by `isAdjacent(a, b)`.
2. Keep existing `id` slugs unchanged if live reports reference them, or update existing records accordingly.
3. Rerun `npm run seed` after updating locations or floors so seeded sample items and matches reflect the updated configuration.

## Screenshots

- Home page: `_placeholder_`
- Browse and filters: `_placeholder_`
- Item detail and match breakdown: `_placeholder_`
- Report item form: `_placeholder_`
- Claim review and thread: `_placeholder_`
- Admin workspace: `_placeholder_`
