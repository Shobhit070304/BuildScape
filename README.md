# BuildScape — Guided Software Project Builder

BuildScape is a learning workspace with eleven full project guides across Beginner, Intermediate, and Advanced levels. Learners build in their own editor and use BuildScape to follow phases, keep a task checklist, save progress, and ask for help with the current task. Checklist progress is self-reported: BuildScape does not run or inspect a learner's code. A small Node.js sample guide is available at `/try` without an account.

---

## 🌟 Core Feature Suite

### 1. 🎯 Track-Based Guided Engineering (`/tracks/[track]`)
* Eleven full project guides across **Go**, **TypeScript/React**, **Python/FastAPI**, **Spring Boot**, and **Rust**.
* Consistent 3-tier difficulty levels: **Beginner**, **Intermediate**, and **Advanced**.
* Full-height smooth hover sidebar slider rail for instant track switching.
* Clear visual progress tracking across enrolled milestones.

### 2. 🔐 Sleek Two-Sided OAuth (`/login` & `/auth`)
* Dedicated distraction-free split auth experience matching top-tier SaaS design.
* Pure OAuth (Google & GitHub — no passwords, instant token exchange, session management, and automatic redirect to target workspace).
* Left column: Minimal greeting, OAuth sign-in buttons, and value propositions.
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
│   │   ├── profile/[username]/   # Public developer profile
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
    │   ├── services/             # Core business logic, auth & Redis caching
    │   └── scripts/              # Seed scripts & data migrations
    ├── tests/                    # Vitest + Supertest unit & integration tests
    └── data/                     # Eleven project markdown blueprints (README_1.md - README_11.md)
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
cp .env.example .env.local  # Fill in NEXT_PUBLIC_API_URL, NEXT_PUBLIC_GOOGLE_CLIENT_ID
npm install
npm run dev                       # Starts Next.js on http://localhost:3000
```

### One-Command Docker Setup
```bash
docker compose up --build
```

In another terminal, seed the eleven project blueprints into the containerized MongoDB instance:

```bash
docker compose exec backend node dist/scripts/seed.js
```

### Seed the project catalog safely

`npm run seed` adds any missing project blueprints (published by default) and leaves existing projects untouched. It does not delete catalog data.

### Product measurement

The analytics endpoint records an allow-list of product events, such as opening the sample and finishing its tour. It does not collect assistant messages, code, names, or email addresses. Events expire after 90 days and 30-day aggregates are available to admins at `/api/admin/analytics`.

---

## 🧪 Verification & Testing

To verify the codebase at any time, run:

```bash
# Backend type check, build & test suite
cd backend
npm run lint
npm run build
npm test

# Frontend type check, linter, production build & Playwright smoke tests
cd frontend
npx tsc --noEmit
npm run lint
npm run build
npm run test:e2e
```

---

## 📄 License
ISC © BuildScape Team
