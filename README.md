# BuildScape — Guided Software Project Builder

BuildScape is a learning workspace with seven full project guides. Learners build in their own editor and use BuildScape to follow phases, keep a task checklist, save progress, and ask for help with the current task. Checklist progress is self-reported: BuildScape does not run or inspect a learner's code. A small Node.js sample guide is available at `/try` without an account.

---

## 🌟 Core Feature Suite

### 1. 🎯 Track-Based Guided Engineering (`/tracks/[track]`)
* Seven full project guides across **Go**, **TypeScript/React**, **Python/FastAPI**, **Spring Boot**, and **Rust**.
* Consistent 3-tier difficulty levels: **Beginner**, **Intermediate**, and **Advanced**.
* Full-height smooth hover sidebar slider rail for instant track switching.
* Clear visual progress tracking across enrolled milestones.

### 2. 🔐 Sleek Two-Sided Google OAuth (`/login` & `/auth`)
* Dedicated distraction-free split auth experience matching top-tier SaaS design.
* Pure Google OAuth (no passwords, instant 1-click token exchange, and automatic redirect to target workspace).
* Left column: Minimal greeting, Google sign-in button, and value propositions.
* Right column: Interactive distributed systems constellation connecting the BuildScape Core Engine with live technology nodes.

### 3. 📈 GitHub-Style Activity Heatmap & Coding Streak
* 365-day visual activity calendar aggregated from real milestone completions, task progress, enrollments, and community discussions.
* Live calculation of **Current Streak** and **Longest Streak** with timezone normalization.
* Integrated into both the private workspace dashboard (`/profile`) and public developer profiles (`/profile/[username]`).

### 4. ⭐ Global Product Reviews & Rating Wall (`/api/reviews`)
* Account-holder reviews with authenticated create, edit, and delete actions.
* Full CRUD support with Redis caching: authenticated users can submit, view, edit, and delete their platform review directly from their profile page.

### 5. 🔍 Interactive Architecture Diagram Viewer
* Interactive lightbox viewer for system architecture diagrams powered by Mermaid.
* Smooth mouse wheel zoom, click-and-drag panning, fit-to-screen reset, 2x retina PNG export, and vector SVG copy.

### 6. 🔖 "Save to Build" Bookmarking & Learning Queue
* One-click project bookmarking from any project card or catalog filter.
* Populated with full project metadata (title, track, difficulty level, estimated hours) in the personal profile queue.

### 7. ⚡ Upstash Redis High-Performance Caching
* Redis caching for project catalogs and reviews.
* Instant cache invalidation on administrative updates, submissions, and deletes.

---

## 🏗️ Project Architecture

```
Buildscape/
├── frontend/                     # Next.js 16 (App Router) + React 19 + Tailwind CSS
│   ├── app/
│   │   ├── login/                # Split-screen Google OAuth page
│   │   ├── projects/             # Projects catalog with full-page track slider rail
│   │   ├── tracks/[track]/       # Dedicated curriculum & roadmap pages per stack
│   │   ├── profile/              # Developer workspace, activity heatmap & review editor
│   │   ├── profile/[username]/   # Public verifiable developer profile
│   │   ├── verify/[id]/          # Public repository check record
│   │   ├── try/                  # No-account sample project and guided onboarding
│   │   ├── discussions/          # Community technical discussions & accepted solutions
│   │   ├── blog/                 # Architectural notes & engineering write-ups
│   │   └── admin/                # Curriculum & issue administration
│   ├── components/               # Modular UI components (Heatmap, Lightbox, PhaseViewer)
│   ├── context/                  # AuthContext (session state & saved projects)
│   └── lib/                      # API client, track metadata & utilities
│
└── backend/                      # Node.js + Express + TypeScript + MongoDB + Upstash Redis
    ├── src/
    │   ├── config/               # Database, Redis, and environment validation
    │   ├── controllers/          # Request handling (Auth, Projects, Reviews, Users)
    │   ├── middleware/           # JWT authentication, CSRF protection, error handling
    │   ├── models/               # Mongoose schemas (User, Project, Review, Enrollment)
    │   ├── services/             # Core business logic, verification & Redis caching
    │   └── scripts/              # Seed scripts & data migrations
    └── data/                     # Seven project markdown blueprints (README_1.md - README_7.md)
```

---

## 🚀 Quickstart & Local Development

### Prerequisites
* **Node.js**: v20 or newer
* **MongoDB**: Atlas or local replica set deployment
* **Google OAuth Credentials**: Web Client ID from Google Cloud Console
* **Upstash Redis** *(Optional in dev, required for caching/assistant in prod)*

### 1. Backend Setup
```bash
cd backend
cp .env.example .env     # Fill in MONGODB_URI, JWT_SECRET, GOOGLE_CLIENT_ID
npm install
npm run dev              # Starts Express API on http://localhost:4000
```

### 2. Frontend Setup
```bash
cd frontend
cp .env.local.example .env.local  # Fill in NEXT_PUBLIC_API_URL, NEXT_PUBLIC_GOOGLE_CLIENT_ID
npm install
npm run dev                       # Starts Next.js on http://localhost:3000
```

### Seed the project catalog safely

`npm run seed` adds any missing project blueprints and leaves existing projects untouched. It does not delete catalog data.

Known seeded discussion demo accounts can be removed only in a non-production environment with an explicit opt-in:

```powershell
$env:CONFIRM_DEMO_DATA_CLEANUP="1"; npm run cleanup:demo-data
```

The cleanup script targets only the three hard-coded demo Google account IDs. Verify that `MONGODB_URI` points to the intended development database before running it.

### Product measurement

The analytics endpoint records an allow-list of product events, such as opening the sample and finishing its tour. It does not collect assistant messages, code, names, or email addresses. Events expire after 90 days and 30-day aggregates are available to admins at `/api/admin/analytics`.

### Repository check records

Submissions check public GitHub repository metadata, commit history, project manifest keywords, the linked GitHub owner, and a GitHub-reported `buildscape/acceptance` commit status. BuildScape does not inspect source code or audit whether the submitted workflow runs meaningful tests. Public records describe the checks observed at submission time.

---

## 🧪 Verification & Type Safety

To verify the codebase at any time, run:

```bash
# Frontend type check & linter
cd frontend
npx tsc --noEmit
npm run lint

# Backend type check
cd backend
npm run lint
```

---

## 📄 License
ISC © BuildScape Team
