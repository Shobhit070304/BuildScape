export interface PhaseDecision {
  title: string;
  body: string;
}

/**
 * Extracts `**Decision...**` callouts from a phase's Markdown content
 * so learners can review architectural trade-offs in one collapsible panel.
 */
export function extractPhaseDecisions(content: string): PhaseDecision[] {
  if (!content) return [];
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const decisions: PhaseDecision[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    const match = line.match(/^\*\*Decision(?::\s*([^.*]+?\.?))?\*\*\s*(.*)$/i);
    if (!match) continue;

    const rawTitle = (match[1] || "Architectural trade-off").replace(/\.$/, "").trim();
    const parts: string[] = [];
    if (match[2]?.trim()) parts.push(match[2].trim());

    // Include up to a few immediate follow-up lines if they form a table or short paragraph.
    let j = i + 1;
    while (j < lines.length) {
      const next = lines[j].trim();
      if (!next) {
        // Allow one blank line if followed by a markdown table.
        if (j + 1 < lines.length && lines[j + 1].trim().startsWith("|")) {
          j++;
          continue;
        }
        break;
      }
      if (next.startsWith("#") || next.startsWith("**") || next === "---") break;
      parts.push(next);
      j++;
      if (parts.length >= 10) break;
    }

    const body = parts.join("\n").trim();
    if (body) {
      decisions.push({ title: rawTitle, body });
    }
  }

  return decisions;
}

/**
 * Extracts numbered questions from `### Reflection` or `### Reflection questions` sections.
 */
export function extractReflectionQuestions(content: string): string[] {
  if (!content) return [];
  const normalized = content.replace(/\r\n/g, "\n");
  const sectionMatch = normalized.match(
    /^###\s+Reflection(?:\s+questions)?\s*\n+([\s\S]*?)(?=\n+#{1,3}\s+|\n+---|\s*$)/im
  );
  if (!sectionMatch?.[1]) return [];

  const questions: string[] = [];
  for (const rawLine of sectionMatch[1].split("\n")) {
    const line = rawLine.trim();
    const itemMatch = line.match(/^(?:\d+\.|[-*])\s+(.+)$/);
    if (itemMatch?.[1]) {
      questions.push(itemMatch[1].trim());
    }
  }
  return questions;
}

export function downloadProjectNotesMarkdown(data: {
  projectTitle: string;
  projectSlug: string;
  deliverable?: string;
  notes: Array<{
    orderIndex: number;
    phaseTitle: string;
    content: string;
  }>;
}): void {
  const sections = [
    `# ${data.projectTitle} — Engineering Notes`,
    data.deliverable ? `\n> **Deliverable:** ${data.deliverable}` : "",
    `\nExported from BuildScape on ${new Date().toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })}.`,
    "",
    ...data.notes.map(
      (n) => `---\n\n## Phase ${n.orderIndex}: ${n.phaseTitle}\n\n${n.content.trim()}\n`
    ),
  ].filter(Boolean);

  const blob = new Blob([sections.join("\n")], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${data.projectSlug}-engineering-notes.md`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
