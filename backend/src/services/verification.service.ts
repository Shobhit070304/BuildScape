import { randomBytes } from "node:crypto";
import { HttpError } from "./httpError";

interface RepoDetails { owner: string; repo: string }
interface BlueprintSignature { manifests: string[]; keywords: string[] }
interface GitHubRepository { fork: boolean; default_branch: string }
interface GitHubCommit { sha: string }
interface GitHubCommitStatus { state: string; statuses: Array<{ context: string; state: string; target_url?: string | null }> }
interface GitHubContent { content?: string; encoding?: string }

const ACCEPTANCE_CONTEXT = "buildscape/acceptance";
const BLUEPRINT_SIGNATURES: Record<string, BlueprintSignature> = {
  "spendwise-react-typescript": { manifests: ["package.json"], keywords: ["recharts", "zod", "vite", "tailwind", "react"] },
  "habitly-go-rest-api": { manifests: ["go.mod"], keywords: ["chi", "pgx", "postgres", "jwt", "go-chi"] },
  "jobtrail-springboot-react": { manifests: ["pom.xml"], keywords: ["spring", "react", "tanstack", "flyway", "testcontainers"] },
  "cardforge-fastapi-ai": { manifests: ["pyproject.toml"], keywords: ["fastapi", "sqlmodel", "pydantic"] },
  "logscope-rust-cli": { manifests: ["Cargo.toml"], keywords: ["clap", "serde", "assert_cmd", "predicates"] },
  "snipurl-go-url-shortener": { manifests: ["go.mod", "main.go"], keywords: ["pgx", "net/http", "crypto/rand"] },
  "writespace-nextjs-blog": { manifests: ["package.json"], keywords: ["next", "gray-matter", "mdx", "tailwindcss"] },
};

function parseGitHubUrl(urlStr: string): RepoDetails {
  const match = urlStr.trim().match(/^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/([A-Za-z0-9_.-]+?)(?:\.git)?\/?$/i);
  if (!match?.[1] || !match[2]) {
    throw new HttpError(400, "Use a repository URL like https://github.com/your-name/your-project.");
  }
  return { owner: match[1], repo: match[2] };
}

function parseGitHubProfile(urlStr: string | undefined): string {
  if (!urlStr) throw new HttpError(400, "Add your GitHub profile URL to your BuildScape profile before submitting a repository.");
  const match = urlStr.trim().match(/^https?:\/\/(?:www\.)?github\.com\/([A-Za-z0-9_.-]+)\/?$/i);
  if (!match?.[1]) throw new HttpError(400, "Your profile needs a valid GitHub profile URL.");
  return match[1].toLowerCase();
}

function validateLiveUrl(value?: string): string | undefined {
  if (!value?.trim()) return undefined;
  try {
    const url = new URL(value.trim());
    if (url.protocol !== "https:" || url.username || url.password) throw new Error("invalid");
    return url.toString();
  } catch {
    throw new HttpError(400, "The live demo must be a valid HTTPS URL.");
  }
}

function certificateId(slug: string): string {
  const prefix = slug.replace(/[^a-zA-Z0-9]/g, "").slice(0, 4).toUpperCase();
  return `BC-${prefix}-${randomBytes(6).toString("hex").toUpperCase()}`;
}

async function githubJson<T>(url: string): Promise<T> {
  const headers: Record<string, string> = {
    "User-Agent": "BuildScape-Verifier/3.0",
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN?.trim()) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN.trim()}`;
  let response: Response;
  try {
    response = await fetch(url, { headers, signal: AbortSignal.timeout(8_000) });
  } catch {
    throw new HttpError(503, "GitHub could not be reached. Please retry in a moment.");
  }
  if (response.status === 404) throw new HttpError(400, "The repository or required file could not be found. Check that the repository is public.");
  if (response.status === 403 || response.status === 429) throw new HttpError(503, "GitHub is rate limiting verification. Please retry later.");
  if (!response.ok) throw new HttpError(503, `GitHub verification is temporarily unavailable (HTTP ${response.status}).`);
  return response.json() as Promise<T>;
}

export const verificationService = {
  async verifyProjectSubmission(
    slug: string,
    githubUrl: string,
    liveUrl: string | undefined,
    userContext: { githubUrl?: string }
  ) {
    const { owner, repo } = parseGitHubUrl(githubUrl);
    const linkedHandle = parseGitHubProfile(userContext.githubUrl);
    if (owner.toLowerCase() !== linkedHandle) {
      throw new HttpError(400, "The repository owner must match the GitHub profile linked on your BuildScape account.");
    }

    const base = `https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;
    const repository = await githubJson<GitHubRepository>(base);
    if (repository.fork) throw new HttpError(400, "Submit your own repository rather than a direct fork.");

    const signature = BLUEPRINT_SIGNATURES[slug];
    if (!signature) throw new HttpError(409, "This project does not have repository checks configured yet.");

    const [commits, contents] = await Promise.all([
      githubJson<GitHubCommit[]>(`${base}/commits?per_page=10`),
      Promise.all(signature.manifests.map((file) => githubJson<GitHubContent>(`${base}/contents/${file}`))),
    ]);
    if (!Array.isArray(commits) || commits.length < 2 || !commits[0]?.sha) {
      throw new HttpError(400, "Push at least two commits to your repository before submitting it.");
    }

    const fingerprintMatched = new Set<string>();
    for (const content of contents) {
      if (!content?.content || content.encoding !== "base64") continue;
      const text = Buffer.from(content.content, "base64").toString("utf8").toLowerCase();
      for (const keyword of signature.keywords) if (text.includes(keyword.toLowerCase())) fingerprintMatched.add(keyword);
    }
    if (fingerprintMatched.size === 0) {
      throw new HttpError(400, "No project files matched this guide. Check that the repository contains its required dependencies and manifests.");
    }

    const latestCommitSha = commits[0].sha;
    const status = await githubJson<GitHubCommitStatus>(`${base}/commits/${encodeURIComponent(latestCommitSha)}/status`);
    const acceptanceStatus = status.statuses?.find((item) => item.context === ACCEPTANCE_CONTEXT);
    if (status.state !== "success" || acceptanceStatus?.state !== "success") {
      throw new HttpError(400, `Run your project checks in GitHub Actions and publish a passing commit status named "${ACCEPTANCE_CONTEXT}" on the default branch.`);
    }

    return {
      certificateId: certificateId(slug),
      verifiedAt: new Date(),
      verificationDetails: {
        commitCount: commits.length,
        repoOwner: owner,
        repoName: repo,
        commitSha: latestCommitSha,
        checkStatusUrl: acceptanceStatus.target_url || undefined,
        fingerprintMatched: Array.from(fingerprintMatched),
        verifiedChecks: [
          "Public repository is not a direct fork",
          "Repository owner matches the GitHub profile on the BuildScape account",
          `Project files matched: ${Array.from(fingerprintMatched).join(", ")}`,
          `GitHub reports ${ACCEPTANCE_CONTEXT} passing on the latest commit`,
          "At least two recent commits found",
        ],
      },
      githubRepoUrl: `https://github.com/${owner}/${repo}`,
      liveDemoUrl: validateLiveUrl(liveUrl),
    };
  },
};
