export interface BlogPost {
  id: string;
  slug: string;
  number: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  readingTime: string;
  author: {
    name: string;
    role: string;
    avatar?: string;
  };
  content: {
    lead: string;
    sections: {
      heading?: string;
      paragraphs: string[];
      codeSnippet?: {
        language: string;
        code: string;
      };
      callout?: {
        type: "note" | "tip" | "warning";
        title: string;
        text: string;
      };
    }[];
  };
}

export const BLOG_POSTS: BlogPost[] = [
  {
    id: "post-1",
    slug: "buildscape-architecture",
    number: "01",
    title: "How BuildScape Works Under the Hood: Full Architecture",
    excerpt:
      "A clear, plain-English walkthrough of BuildScape's Next.js frontend, Express backend, MongoDB data model, Redis cache, and Groq-powered AI tutor.",
    publishedAt: "Apr 5, 2026",
    readingTime: "5 min read",
    author: {
      name: "Shobhit Sharma",
      role: "Creator, BuildScape",
    },
    content: {
      lead:
        "BuildScape is intentionally lean: you build the project on your own machine, while our web app handles structured guides, checklists, notes, community threads, and scoped AI help.",
      sections: [
        {
          heading: "1. The Big Picture",
          paragraphs: [
            "BuildScape splits into two decoupled apps: a Next.js 16 (React 19 + TypeScript + Tailwind CSS) frontend for fast server-rendered pages and an Express + TypeScript backend API backed by MongoDB and Upstash Redis.",
            "Unlike browser-sandbox platforms, BuildScape does not execute or host your code. Everything in the guide happens in your own editor and terminal, while the platform stores your place, checklists, notes, and discussions.",
          ],
          codeSnippet: {
            language: "text",
            code: "Browser (Next.js App Router)\n  ├── Server-rendered pages (/, /projects, /tracks/*, /discussions)\n  └── Authenticated API calls (credentials: include)\n        │\n        ▼\nExpress API (routes -> controllers -> services -> repositories)\n  ├── MongoDB (projects, enrollments, task progress, notes, discussions)\n  ├── Upstash Redis (cache, sessions, rate limits, 7-day AI chat memory)\n  ├── Groq LLM (SSE-streamed task-scoped AI Tutor replies)\n  └── Resend API (transactional & support emails)",
          },
        },
        {
          heading: "2. Authentication & Session Security",
          paragraphs: [
            "You can sign in with Google or GitHub OAuth—and connect both providers to the same account later from Security & Account. When you sign in, the backend creates a UserSession record in MongoDB, caches the session in Redis, and sets an HttpOnly, SameSite session cookie holding a signed JWT.",
            "Every session stores its device label and IP address so you can view active logins, revoke a single session, or sign out of all devices at once. Unsafe cookie-based writes also pass through origin-checked CSRF protection.",
          ],
        },
        {
          heading: "3. MongoDB Data Model",
          paragraphs: [
            "Curriculum guides live as Project documents containing embedded ordered phases and Task N.M checklists parsed from Markdown files. Learner state stays normalized across separate indexed collections: UserProjectEnrollment (active phase and completion timestamp), UserTaskProgress (completed phases), UserMilestoneTaskProgress (individual task checkboxes), and UserPhaseNote (private Markdown notes per phase).",
            "Community threads and nested replies live in Discussion and DiscussionComment using atomic upvote updates. Notifications auto-expire after 60 days via a MongoDB TTL index, and lightweight anonymous product events expire after 90 days.",
          ],
        },
        {
          heading: "4. Two-Layer Caching & Rate Limiting (Upstash Redis)",
          paragraphs: [
            "Public project lists, project details, enrollment counts, public stats, review summaries, and profile activity heatmaps use a two-tier cache: a short 20-second in-process L1 map in front of a shared Upstash Redis store with singleflight deduplication so concurrent cache misses never pile onto MongoDB.",
            "When projects, enrollments, signups, or reviews change, the backend invalidates the exact Redis and L1 keys involved. If Redis is temporarily unreachable, catalog reads and session checks fall back cleanly to MongoDB.",
          ],
        },
        {
          heading: "5. Task-Scoped AI Tutor & Transactional Emails",
          paragraphs: [
            "The AI Assistant streams responses over Server-Sent Events (SSE) using Groq. Before streaming, the backend checks project enrollment, enforces a Redis sliding-window rate limit, slices only the relevant task section plus your completion status and recent chat turns (saved for 7 days in Redis), and caches repeated starter prompts for 24 hours.",
            "Transactional notifications (welcome emails on signup, discussion replies, accepted solutions, resolved curriculum reports, and contact-form messages) are delivered through Resend—while honoring your per-account email notification toggle.",
          ],
          callout: {
            type: "note",
            title: "Privacy & Control",
            text: "From Security & Account on your profile, you can export your entire account history as JSON anytime, export all phase notes as Markdown, or permanently delete your account inside a database cleanup flow.",
          },
        },
      ],
    },
  },
  {
    id: "post-2",
    slug: "how-to-use-buildscape-well",
    number: "02",
    title: "How to Use BuildScape Well (Without Getting Stuck)",
    excerpt:
      "A simple, practical workflow for picking the right project, coding locally in your editor, using notes and the AI tutor properly, and actually finishing builds.",
    publishedAt: "Apr 5, 2026",
    readingTime: "4 min read",
    author: {
      name: "Shobhit Sharma",
      role: "Creator, BuildScape",
    },
    content: {
      lead:
        "BuildScape works best when you treat it like an architecture field manual beside your own terminal—not another passive checklist to race through.",
      sections: [
        {
          heading: "1. Start With the Free Sample Before Signing Up",
          paragraphs: [
            "If you want to see how the workspace feels first, open /try. It gives you a short, zero-dependency Node.js Bookmark API guide where progress stays right in your browser.",
            "Once you like the rhythm—reading the phase brief, coding a task on your machine, running the verification command, and ticking it off—sign in with Google or GitHub to save full projects to your account.",
          ],
        },
        {
          heading: "2. Pick One Track & Honest Difficulty Level",
          paragraphs: [
            "Browse by language track (Golang, TypeScript, Python, Rust, Spring Boot, or React). Check Prerequisites, What You Will Learn, and the estimated hours on a project overview page before enrolling.",
            "Beginner builds cover 8 core phases to get solid end-to-end muscle memory. Intermediate builds expand to 11 phases around concurrency, durability, and caching, while Advanced builds go 13 phases deep into distributed consensus, queues, and fault tolerance.",
          ],
        },
        {
          heading: "3. Build Locally and Verify Before Checking Off Tasks",
          paragraphs: [
            "Every phase breaks work into concrete Task N.M steps with diagrams, code architecture choices, and a Try it check. Never tick a checkbox after only reading—write the code in your editor, run your server or tests locally, and confirm it behaves as expected first.",
            "Checking all tasks in a phase automatically marks that phase complete and updates your Resume banner on your profile and project library so you always pick up at the exact phase where you stopped.",
          ],
          callout: {
            type: "tip",
            title: "Workspace Shortcuts",
            text: "Inside any project workspace, press [ and ] to jump between previous and next phases, n to toggle private Markdown notes, and a to open the AI Tutor.",
          },
        },
        {
          heading: "4. Use Architecture Decisions, Reflections & the AI Tutor Together",
          paragraphs: [
            "At the top of a phase, expand Architecture Decisions in This Phase to review why specific tradeoffs (locks, timeouts, indexes, queues) were chosen over alternatives.",
            "When you hit an error, open the AI Assistant (a), pick the exact task you are working on, and use Paste error / snippet (up to 4,000 characters) with your real stack trace. At the bottom of a phase, try Check Your Understanding and click Discuss with AI Tutor to stress-test your mental model in your own words.",
          ],
        },
        {
          heading: "5. Keep Engineering Notes & Share Useful Feedback",
          paragraphs: [
            "Use the Notes drawer (n) to jot down commands you struggled with, edge cases you caught, or latency numbers you measured. Anytime you finish a phase—or the whole project—click Export All (.md) from the workspace or your Profile to download one clean Markdown engineering log for your GitHub README or interview review.",
            "Finally, if you want feedback on an approach, click Discuss to open Community Discussions pre-filtered to that project—and use Report if you ever spot an outdated command or broken snippet.",
          ],
        },
      ],
    },
  },
];

export function getAllBlogPosts(): BlogPost[] {
  return BLOG_POSTS;
}

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}

