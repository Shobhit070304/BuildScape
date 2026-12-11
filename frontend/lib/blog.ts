export interface BlogPost {
  id: string;
  slug: string;
  number: string;
  title: string;
  excerpt: string;
  publishedAt: string;
  readingTime: string;
  category: "Engineering" | "Product" | "Founder Log";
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
    id: "post-3",
    slug: "engineering-update-april-2026",
    number: "03",
    title: "How to use a BuildScape project guide",
    excerpt:
      "A short overview of how project guides break a larger build into manageable steps.",
    publishedAt: "Apr 5, 2026",
    readingTime: "3 min read",
    category: "Engineering",
    author: {
      name: "Shobhit Sharma",
      role: "Lead Architect & Founder",
    },
    content: {
      lead:
        "BuildScape provides structured project guides for developers who want a clear next step while building in their own editor.",
      sections: [
        {
          heading: "The Flaw of Traditional Coding Tutorials",
          paragraphs: [
            "Most online tutorials suffer from the 'tutorial hell' trap: an instructor walks you through code in a pre-configured environment with zero edge cases. As soon as you open a blank editor, dependency drift, missing flags, and architectural confusion stall your momentum.",
            "BuildScape provides architecture guidance and task checklists. Marking a task complete records your progress; it does not run or inspect your code.",
          ],
          callout: {
            type: "note",
            title: "Zero Video Paywalls",
            text: "The sample project works without an account and saves progress in this browser. Signed-in learners can save progress on full projects.",
          },
        },
        {
          heading: "Use each task as a small step",
          paragraphs: [
            "Follow the guide in your editor, then run the application and any tests locally. BuildScape does not run tests on your behalf.",
          ],
        },
        {
          heading: "What's Coming Next",
          paragraphs: [
            "Try the no-account sample first. Create an account when you are ready to save progress on a full project guide.",
            "You can share a public repository and optional demo in the Community Showcase.",
          ],
        },
      ],
    },
  },
  {
    id: "post-2",
    slug: "introducing-project-showcase",
    number: "02",
    title: "Sharing a project repository on BuildScape",
    excerpt:
      "You can share a public GitHub repository and optional live demo alongside a project guide record.",
    publishedAt: "Mar 29, 2026",
    readingTime: "2 min read",
    category: "Product",
    author: {
      name: "Shobhit Sharma",
      role: "Lead Architect & Founder",
    },
    content: {
      lead:
        "A project repository can help explain what you built and the choices you made while learning.",
      sections: [
        {
          heading: "Why a public repository can help",
          paragraphs: [
            "The Community Showcase lists public repository records. Other developers can open the repository or optional live demo and review them for themselves.",
          ],
        },
        {
          heading: "Repository checks recorded by BuildScape",
          paragraphs: [
            "BuildScape checks public repository metadata, recent commit history, and a GitHub-reported status named buildscape/acceptance. It does not inspect source code or independently audit test quality.",
            "The resulting public record describes checks observed at submission time. It is not a certificate of skill or proof that software is production-ready.",
          ],
          callout: {
            type: "tip",
            title: "Share with context",
            text: "If you share a repository, explain what you built and which parts you would improve next.",
          },
        },
      ],
    },
  },
  {
    id: "post-1",
    slug: "one-month-of-buildscape",
    number: "01",
    title: "Designing project guides for independent learning",
    excerpt:
      "A short overview of how structured project guidance can help learners move from an idea to a working project.",
    publishedAt: "Mar 16, 2026",
    readingTime: "3 min read",
    category: "Founder Log",
    author: {
      name: "Shobhit Sharma",
      role: "Lead Architect & Founder",
    },
    content: {
      lead:
        "BuildScape focuses on project guides that give learners clear steps while they build in their own editor.",
      sections: [
        {
          heading: "Make the next step clear",
          paragraphs: [
            "A useful guide breaks a large goal into clear steps, explains why each step matters, and lets the learner choose how to implement it.",
          ],
        },
        {
          heading: "Keep the guide honest",
          paragraphs: [
            "Checklist completion is self-reported. Learners should run their application and tests in their own environment, while the product states clearly what it can verify.",
          ],
        },
        {
          heading: "Share useful feedback",
          paragraphs: [
            "If a task is confusing or incorrect, use the report action in the project workspace to share feedback.",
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

