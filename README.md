# RecoveryFlow

RecoveryFlow is a campus Lost & Found web application built with React, TypeScript, Tailwind CSS, and Supabase. It helps students, faculty, and campus staff report lost or found belongings, surface possible matches automatically, verify ownership privately, and track item recovery.

---

## Problem Statement & Solution

**The Problem:** On college campuses, lost and found reports are often fragmented across physical desks, group chats, and bulletin boards. Publicly posting detailed descriptions can also expose identifying details that bad actors could use to falsely claim someone else's belongings.

**The Solution:** RecoveryFlow centralizes Lost and Found reporting into a single authenticated campus dashboard:
- General listings are browsable without exposing reporter identities.
- A deterministic, client-side text similarity engine compares **Lost** reports only against **Found** reports to surface transparent match suggestions.
- Ownership claims store private verification answers visible **only** to the claimant and the item's owner.
- Atomic PostgreSQL functions enforce status transitions from `open` / `matched` to `claimed` and `recovered`.

---

## Core Features

- **Authentication:** Real email/password Sign Up and Sign In using Supabase Auth, session persistence and restoration (`getSession()` and `onAuthStateChange()`), email confirmation handling, and Sign Out.
- **Lost & Found Reporting:** Separate responsive forms for **Report Lost Item** and **Report Found Item** (`public.items`), enforcing required-field validation, authenticated `user_id` attribution, `item_type` (`lost` or `found`), and initial `status = 'open'`.
- **Reports Feed & Filtering:** Browse active `open` and `matched` campus items via `public.get_available_items()`, with filters for **All**, **Lost**, and **Found**, clear visual differentiation, and loading/empty/error states.
- **Text-Based Intelligent Matching:** Compares Lost items against Found items across item name, category, description, and campus location, displaying a percentage match score, confidence tier, and specific match reasons labeled clearly as **possible matches only** (not confirmed ownership).
- **Private Ownership Verification:** Claimants submit private `verification_answers` on eligible Found items (`public.claims`), view their submitted claims (`Pending`, `Approved`, `Rejected`) in **My Claims**, and can withdraw `Pending` claims.
- **Claim Approval & Rejection:** Item owners review incoming claims and private answers in **Incoming Claims**, approving or rejecting via the atomic `review_claim()` RPC.
- **Recovery Tracking:** Item owners view their `Claimed` and `Recovered` items in **Recovery Tracking** and confirm final handoff with **Mark as Recovered** (`mark_item_recovered()` RPC).

---

## How the Matching Algorithm Works

The matching engine in `src/lib/matching.ts` runs locally in the browser with no external AI keys or paid APIs:

1. **Strict Lost-vs-Found Pairing:** Partitions available items so Lost items are compared **only** against Found items (never Lost-to-Lost or Found-to-Found).
2. **Normalization & Campus Synonyms:** Lowercases text, removes punctuation and common stop words, applies light plural stemming (e.g., `backpacks` → `backpack`), and normalizes common campus abbreviations/synonyms (e.g., `lib` → `library`, `2f` → `second floor`, `bldg` → `building`, `navy` → `blue`).
3. **Weighted Multi-Field Scoring (0–100%):**
   - **Item Name (40%):** Blended Jaccard and overlap token similarity plus character bigram (Sørensen–Dice) similarity.
   - **Category (20%):** Exact normalized category match or token similarity.
   - **Description (25%):** Blended Jaccard and overlap token similarity, collecting shared keywords.
   - **Location (15%):** Token overlap plus bigram fallback for building/floor variations.
4. **Noise Gating & Transparency:** Requires a substantive item-level signal (`nameSim >= 0.25`, or matching category with `descSim >= 0.25`) and a minimum score of `30%`. Outputs confidence tiers (`High Similarity` ≥ 75%, `Moderate Similarity` 50–74%, `Low Similarity` 30–49%) along with human-readable match reasons.

---

## Security Architecture & Supabase RLS

The database schema in `supabase/migrations/20261210000000_initial_schema.sql` enforces defense-in-depth across three tables (`public.profiles`, `public.items`, `public.claims`):

- **Row Level Security Enabled Everywhere:** `anon` and `PUBLIC` have zero table or function privileges; access requires an authenticated Supabase session (`auth.uid()`).
- **Least-Privilege Column Grants:**
  - `public.items`: Direct `UPDATE` is allowed only on descriptive fields while `open` or `matched`; `id`, `user_id`, `status`, and `created_at` cannot be directly modified by clients. `INSERT` omits `status` so rows always start as `'open'`.
  - `public.claims`: Direct `UPDATE` is completely revoked; `INSERT` only accepts `(item_id, claimant_id, verification_answers)` with non-empty `jsonb` validation.
- **Identity & Privacy Isolation:**
  - Direct `SELECT` on `public.items` is restricted to the item owner (`auth.uid() = user_id`).
  - General browsing uses `public.get_available_items()` (`SECURITY DEFINER`, `SET search_path = ''`), which returns only `open`/`matched` items and omits reporter `user_id` UUIDs.
  - `public.claims` `SELECT` is restricted strictly to the claimant (`auth.uid() = claimant_id`) or the parent item's owner, keeping `verification_answers` private.
- **Controlled `SECURITY DEFINER` Workflows:**
  - `private.is_item_claimable()` lives in a non-exposed `private` schema, uses `VOLATILE` + `SELECT ... FOR UPDATE` on the target item row, and verifies non-ownership and claimable status while serializing concurrent transactions.
  - `public.review_claim()` locks the parent item then the claim, verifies item ownership and `pending` state, atomically rejects competing pending claims upon approval, and transitions the item to `'claimed'` (backed by partial unique index `idx_claims_one_approved_per_item`).
  - `public.mark_item_recovered()` verifies item ownership, `'claimed'` status, and an `'approved'` claim before transitioning the item to `'recovered'`.

---

## Technology Stack

- **Frontend:** React 19, TypeScript, Vite 6
- **Styling:** Tailwind CSS v4 (`@tailwindcss/vite`), Lucide React icons
- **Backend & Auth:** Supabase Auth, Supabase PostgreSQL, Row Level Security (RLS), PL/pgSQL RPC functions

---

## Project Folder Structure

```text
recoveryflow/
├── e2e/
│   ├── helpers/
│   │   ├── authHelpers.ts           # Reusable Playwright sign-in & reporting helpers
│   │   ├── mockSupabase.ts          # Stateful in-memory Supabase auth/REST/RPC mock
│   │   └── networkGuard.ts          # Fail-closed guard blocking external network calls
│   ├── auth-and-reporting.spec.ts   # Auth persistence, sign-up, and reporting flows
│   ├── matching-and-claims.spec.ts  # Multi-user matching, claims, withdrawal, privacy
│   ├── responsive.spec.ts           # Mobile (375x812) and desktop (1280x800) layout checks
│   ├── review-and-recovery.spec.ts  # Competing claim review, approval, and recovery
│   └── smoke.spec.ts                # Public landing-page smoke and isolation test
├── public/
│   └── favicon.svg                  # Application SVG favicon
├── src/
│   ├── components/
│   │   ├── AuthForm.tsx             # Email/password Sign In & Sign Up form
│   │   ├── AuthForm.test.tsx        # Unit/component tests for AuthForm
│   │   ├── AuthModal.tsx            # Accessible modal wrapper for authentication
│   │   ├── AuthModal.test.tsx       # Component tests for AuthModal
│   │   ├── ClaimDetailsShared.tsx   # Shared claim status badges & answer renderer
│   │   ├── ClaimDetailsShared.test.tsx # Tests for claim badges and answer views
│   │   ├── ClaimModal.tsx           # Private ownership-verification claim modal
│   │   ├── ClaimModal.test.tsx      # Component tests for ClaimModal
│   │   ├── Dashboard.tsx            # Authenticated workspace orchestrating Phases 1–3
│   │   ├── Dashboard.test.tsx       # Component tests for Dashboard data & errors
│   │   ├── Hero.tsx                 # Public landing hero with Lost/Found CTAs
│   │   ├── HowItWorks.tsx           # 3-step campus recovery overview
│   │   ├── IncomingClaimsSection.tsx# Owner claim review (Approve / Reject via RPC)
│   │   ├── IncomingClaimsSection.test.tsx # Component tests for IncomingClaimsSection
│   │   ├── ItemReportForm.tsx       # Shared Lost/Found validated reporting form
│   │   ├── ItemReportForm.test.tsx  # Component tests for ItemReportForm
│   │   ├── MatchSuggestions.tsx     # Side-by-side Lost vs Found possible matches
│   │   ├── MatchSuggestions.test.tsx# Component tests for MatchSuggestions
│   │   ├── MyClaimsSection.tsx      # Claimant tracking & pending claim withdrawal
│   │   ├── MyClaimsSection.test.tsx # Component tests for MyClaimsSection
│   │   ├── Navbar.tsx               # Responsive sticky navigation bar
│   │   ├── Navbar.test.tsx          # Component tests for Navbar
│   │   ├── RecoverySection.tsx      # Owner claimed/recovered tracking & completion RPC
│   │   ├── RecoverySection.test.tsx # Component tests for RecoverySection
│   │   ├── ReportCard.tsx           # Individual Lost/Found report card
│   │   ├── ReportFoundItemForm.tsx  # Found item form wrapper
│   │   ├── ReportLostItemForm.tsx   # Lost item form wrapper
│   │   ├── ReportsList.tsx          # Filtered reports feed (All / Lost / Found)
│   │   └── ReportsList.test.tsx     # Component tests for ReportsList
│   ├── data/
│   │   └── recoverySteps.ts         # Content for the How It Works section
│   ├── hooks/
│   │   ├── useAuth.ts               # Supabase session restoration & auth listener
│   │   └── useAuth.test.ts          # Hook tests for useAuth session lifecycle
│   ├── lib/
│   │   ├── claims.ts                # Claims & recovery Supabase queries/RPC calls
│   │   ├── claims.test.ts           # Unit tests for claims service functions
│   │   ├── items.ts                 # Item creation & fetching helpers
│   │   ├── items.test.ts            # Unit tests for item service functions
│   │   ├── matching.ts              # Client-side text-similarity matching engine
│   │   ├── matching.test.ts         # Unit tests for matching normalization & scoring
│   │   ├── supabase.ts              # Typed Supabase client initialization
│   │   └── supabase.test.ts         # Unit tests for Supabase env validation
│   ├── test/
│   │   └── setup.ts                 # Vitest DOM matcher setup and test cleanup
│   ├── types/
│   │   ├── claim.ts                 # Claim & verification answer TypeScript types
│   │   └── item.ts                  # Item & category TypeScript types
│   ├── App.tsx                      # Root application shell (public vs authenticated view)
│   ├── App.test.tsx                 # Component tests for App routing & auth states
│   ├── index.css                    # Tailwind CSS entry & base typography
│   ├── main.tsx                     # React entry point
│   └── vite-env.d.ts                # Vite client type declarations
├── supabase/
│   └── migrations/
│       └── 20261210000000_initial_schema.sql
├── .env.example                     # Environment variable template
├── .gitignore                       # Git ignore rules protecting .env files & artifacts
├── index.html                       # Root HTML document
├── package.json                     # Dependencies and npm scripts
├── playwright.config.ts             # Playwright E2E configuration (--mode test)
├── tsconfig.json                    # TypeScript project references
├── tsconfig.app.json                # App TypeScript configuration
├── tsconfig.node.json               # Vite/Vitest/Playwright TypeScript configuration
├── vite.config.ts                   # Vite configuration
└── vitest.config.ts                 # Vitest & V8 coverage configuration
```

---

## Local Setup & Installation

### 1. Prerequisites
- Node.js 20+ (tested with Node v22) and npm
- A Supabase project

### 2. Clone & Install Dependencies
```bash
git clone <your-repository-url>
cd recoveryflow
npm install
```

### 3. Configure Environment Variables
Copy `.env.example` to `.env.local` in the project root:

```bash
cp .env.example .env.local
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env.local
```

Open `.env.local` and fill in your Supabase project credentials (found in **Supabase Dashboard → Project Settings → API**):

```env
VITE_SUPABASE_URL=https://your-project-ref.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-or-publishable-key
```

> **Note:** Never commit `.env.local` or use a `service_role` key in the frontend. `.gitignore` ignores `.env`, `.env.*`, and `*.local` while keeping `.env.example` tracked.

### 4. Supabase Database Setup (Fresh Installation)
1. Open your Supabase project's **SQL Editor** (or use the Supabase CLI with `supabase db push`).
2. Run the contents of `supabase/migrations/20261210000000_initial_schema.sql` to create the `private` schema, `profiles`, `items`, and `claims` tables, indexes, RLS policies, and `SECURITY DEFINER` functions.
3. In **Authentication → Providers**, ensure **Email** authentication is enabled. (If testing locally without configuring custom SMTP, review your project's email confirmation settings under **Authentication → Providers → Email**.)

### 5. Automated Testing Setup (Fresh Clone)
All unit, component, and end-to-end tests are isolated from production Supabase:

- **Unit & component tests (Vitest):** `vitest.config.ts` supplies dummy test environment variables automatically and uses mocked Supabase/service calls, so `npm run test` works immediately after `npm install`.
- **End-to-end tests (Playwright):**
  1. Install the Chromium browser used by Playwright once after `npm install`:
     ```bash
     npx playwright install chromium
     ```
  2. Create a local `.env.test` file in the project root (`.gitignore` excludes `.env.test` via `.env.*`) containing **only dummy, non-production test values** so Vite (`--mode test`) overrides any `.env.local` values and never points to a real Supabase project:
     ```env
     VITE_SUPABASE_URL=https://e2e.supabase.invalid
     VITE_SUPABASE_ANON_KEY=e2e-anon-key-not-for-production
     ```
     > **Security:** Never place real Supabase project URLs, anon keys, `service_role` keys, or real user credentials in `.env.test`. The dummy `.invalid` origin is intercepted locally by `e2e/helpers/mockSupabase.ts`, while `e2e/helpers/networkGuard.ts` aborts unexpected external network requests.

---

## Commands

### Development & Build
- **Start local development server:**
  ```bash
  npm run dev
  ```
- **Type-check without emitting files:**
  ```bash
  npx tsc --noEmit
  ```
- **Create production build:**
  ```bash
  npm run build
  ```
- **Preview production build locally:**
  ```bash
  npm run preview
  ```

### Automated Testing
- **Run unit and component tests once (`Vitest`):**
  ```bash
  npm run test
  ```
  Executes all `src/**/*.test.{ts,tsx}` suites in a `jsdom` environment with locally scoped mocks (`vitest.config.ts`).
- **Run unit and component tests in watch mode:**
  ```bash
  npm run test:watch
  ```
  Re-runs affected Vitest unit and component tests automatically during development.
- **Run tests with V8 code coverage:**
  ```bash
  npm run test:coverage
  ```
  Generates terminal, HTML, and LCOV coverage reports in `coverage/` (Git-ignored) across `src/` while excluding test files and config files.
- **Run Playwright end-to-end tests (`Chromium`):**
  ```bash
  npm run test:e2e
  ```
  Starts Vite in `--mode test` on `http://127.0.0.1:5174` using `.env.test` and runs multi-user, RLS-rule, and responsive browser flows in `e2e/` against the stateful in-memory mock backend.

---

## Current Limitations & Future Improvements

- **Image Uploads Not Yet Implemented:** `image_url` is currently stored as `null` when creating reports. Adding image uploads will require configuring a Supabase Storage bucket with `storage.objects` RLS policies and upload UI.
- **No Post-Approval Messaging:** Once a claim is approved, there is no built-in in-app chat or automated contact-sharing flow yet to coordinate handoff details.
- **Text-Only Matching:** Matching uses deterministic client-side text similarity rather than computer vision or external LLM APIs.
- **Claimed Item Metadata for Claimants:** Because `get_available_items()` only returns `open` and `matched` items and `public.items` `SELECT` is owner-only, claimants see `item_id`, status, and their submitted answers in **My Claims** after an item transitions to `claimed` or `recovered`.
- **Single Claim Attempt per Item:** The `claims_unique_item_claimant` constraint allows one claim row per user per item; rejected claims cannot currently be resubmitted by the same user.
