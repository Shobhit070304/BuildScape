export interface AssistantChatMessage {
  role: "user" | "assistant";
  text: string;
}

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  username?: string;
  avatar?: string;
  bio?: string;
  location?: string;
  githubUrl?: string;
  twitterUrl?: string;
  portfolioUrl?: string;
  linkedinUrl?: string;
  skills?: string[];
  savedProjects?: string[];
  role?: "user" | "admin";
  emailNotifications?: boolean;
  authProviders?: ("google" | "github")[];
  createdAt?: string;
}

export interface NotificationItem {
  id: string;
  type: "welcome" | "discussion_reply" | "solution_accepted" | "issue_resolved";
  title: string;
  message: string;
  link: string;
  read: boolean;
  createdAt: string;
}

export interface UserSessionItem {
  id: string;
  provider: "google" | "github";
  deviceLabel: string;
  ipAddress: string;
  lastActiveAt: string;
  createdAt: string;
  isCurrent: boolean;
}

export type DiscussionCategory = "general" | "question" | "showcase" | "architecture" | "tip";

export interface DiscussionAuthor {
  id: string;
  name: string;
  username: string;
  avatar?: string;
  bio?: string;
}

export interface DiscussionItem {
  id: string;
  title: string;
  content: string;
  category: DiscussionCategory;
  projectSlug?: string;
  projectTitle?: string;
  phaseId?: string;
  phaseTitle?: string;
  upvoteCount: number;
  replyCount: number;
  views: number;
  isResolved: boolean;
  hasUpvoted: boolean;
  author: DiscussionAuthor;
  createdAt: string;
  updatedAt: string;
}

export interface DiscussionDetail extends DiscussionItem {
  acceptedCommentId?: string | null;
}

export interface DiscussionCommentItem {
  id: string;
  discussionId: string;
  content: string;
  parentId?: string | null;
  upvoteCount: number;
  isAcceptedSolution: boolean;
  hasUpvoted: boolean;
  author: DiscussionAuthor;
  createdAt: string;
  updatedAt: string;
}

export interface PublicUserProfile {
  id: string;
  name: string;
  username: string;
  avatar?: string;
  bio?: string;
  location?: string;
  githubUrl?: string;
  twitterUrl?: string;
  portfolioUrl?: string;
  linkedinUrl?: string;
  skills: string[];
  createdAt: string;
}

export interface PublicUserStats {
  completedProjectsCount: number;
  enrolledProjectsCount: number;
  discussionsCount: number;
  solutionsCount: number;
}

export interface PublicUserProject {
  title: string;
  slug: string;
  shortDescription: string;
  track: string;
  difficulty: string;
  estimatedHours: number;
  techStack: string[];
  icon?: string;
  isCompleted: boolean;
  completedAt?: string;
  enrolledAt: string;
}

export interface EnrolledProjectItem {
  enrollmentId: string;
  enrolledAt: string;
  updatedAt?: string;
  completedAt?: string;
  currentPhaseIndex: number;
  currentPhaseId?: string;
  currentPhaseTitle?: string;
  completedCount: number;
  totalPhases: number;
  completedPhases: string[];
  project: {
    _id: string;
    slug: string;
    title: string;
    tagline: string;
    track: string;
    difficulty: string;
    estimatedHours: number;
    techStack: string[];
  };
}

export interface ApiPhase {
  id: string;
  orderIndex: number;
  title: string;
  summary?: string;
  tasks?: { id: string; title: string }[];
  estimatedMinutes?: number;
  content?: string;
}

export interface ApiProject {
  _id: string;
  learnerCount?: number;
  slug: string;
  title: string;
  tagline: string;
  description?: string;
  category?: string;
  whatYouWillLearn?: string[];
  prerequisites?: string[];
  deliverable?: string;
  isPublished?: boolean;
  track: string;
  difficulty: string;
  estimatedHours: number;
  techStack: string[];
  phases?: ApiPhase[];
}

export interface ProjectPayload {
  slug: string;
  title: string;
  tagline: string;
  description?: string;
  category?: string;
  whatYouWillLearn?: string[];
  prerequisites?: string[];
  deliverable?: string;
  isPublished?: boolean;
  track: string;
  difficulty: string;
  estimatedHours: number;
  techStack: string[];
  phases: {
    id: string;
    orderIndex: number;
    title: string;
    summary?: string;
    tasks?: { id: string; title: string }[];
    estimatedMinutes?: number;
    content: string;
  }[];
}

export interface CompletedPhaseItem {
  phaseId: string;
  completedAt: string;
  verified?: boolean;
}

export interface ProgressResponse {
  enrolled: boolean;
  currentPhaseIndex: number;
  completedAt?: string;
  completedPhases: CompletedPhaseItem[];
  completedTasks?: Record<string, string[]>;
}

export interface VerifyPhaseResponse {
  success: boolean;
  verified: boolean;
  feedback: string;
  currentPhaseIndex?: number;
  completedAt?: string;
  completedPhases?: CompletedPhaseItem[];
  completedTasks?: Record<string, string[]>;
}

export type CurriculumIssueCategory = "outdated" | "broken" | "unclear" | "other";
export type CurriculumIssueStatus = "open" | "in_review" | "resolved";

export interface AdminCurriculumIssue {
  _id: string;
  phaseId: string;
  phaseTitle: string;
  category: CurriculumIssueCategory;
  message: string;
  status: CurriculumIssueStatus;
  createdAt: string;
  updatedAt: string;
  projectId: { _id: string; slug: string; title: string };
  userId: { _id: string; name: string; username?: string };
}

export interface UserReportedIssue {
  _id: string;
  phaseId: string;
  phaseTitle: string;
  category: CurriculumIssueCategory;
  message: string;
  status: CurriculumIssueStatus;
  createdAt: string;
  updatedAt?: string;
  projectId?: { _id: string; slug: string; title: string } | null;
}

export interface AdminUserItem {
  id: string;
  name: string;
  username: string;
  email: string;
  avatar?: string;
  role: "user" | "admin";
  bio?: string;
  location?: string;
  skills: string[];
  createdAt: string;
  enrolledCount: number;
  completedCount: number;
}

export interface AdminDiscussionItem {
  id: string;
  title: string;
  category: DiscussionCategory;
  projectSlug?: string;
  projectTitle?: string;
  upvoteCount: number;
  replyCount: number;
  views: number;
  isResolved: boolean;
  author: {
    id: string;
    name: string;
    username: string;
    avatar?: string;
  };
  createdAt: string;
}

export interface AdminMetricsResponse {
  metrics: {
    uptimeSeconds: number;
    memoryMb: number;
    http: {
      requestsTotal: number;
      status2xx: number;
      status4xx: number;
      status5xx: number;
      avgLatencyMs: number;
      p95LatencyMs: number;
    };
    cache: {
      l1Hits: number;
      l2Hits: number;
      misses: number;
      hitRatePercent: number;
    };
    ai: {
      requestsTotal: number;
      fallbacksUsed: number;
      failures: number;
    };
  };
  queue: {
    pending: number;
    processing: number;
    completed: number;
    deadLetter: number;
    deadLetterJobs: Array<{
      id: string;
      type: string;
      attempts: number;
      maxAttempts: number;
      lastError: string;
      updatedAt: string;
    }>;
  };
}

export interface UserActivityDay {
  date: string;
  count: number;
  level: number;
}

export interface UserActivityResponse {
  calendar: UserActivityDay[];
  totalContributions: number;
  currentStreak: number;
  longestStreak: number;
}

export interface GlobalReviewItem {
  id: string;
  rating: number;
  headline: string;
  comment: string;
  createdAt: string;
  user: {
    id: string;
    name: string;
    username: string;
    avatar?: string;
    githubUrl?: string;
  };
}

export interface GlobalReviewsResponse {
  reviews: GlobalReviewItem[];
  stats: {
    averageRating: number;
    totalReviews: number;
  };
}

export interface MyReviewResponse {
  review: {
    id: string;
    rating: number;
    headline: string;
    comment: string;
    createdAt: string;
    updatedAt: string;
  } | null;
}
