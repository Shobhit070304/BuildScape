import { env } from "../config/env";

interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function getSiteOrigin(): string {
  try {
    return new URL(env.CORS_ORIGIN).origin;
  } catch {
    return "http://localhost:3000";
  }
}

function wrapEmailHtml(title: string, bodyHtml: string): string {
  const supportEmail = escapeHtml(env.SUPPORT_EMAIL);
  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#0a0a0e;color:#e5e5e5;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
    <div style="max-width:560px;margin:0 auto;background:#111118;border:1px solid #262633;border-radius:16px;padding:28px;">
      <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#a3a3a3;font-weight:700;margin-bottom:12px;">BuildScape</div>
      <h1 style="margin:0 0 14px;font-size:20px;line-height:1.35;color:#ffffff;">${escapeHtml(title)}</h1>
      <div style="font-size:14px;line-height:1.65;color:#d4d4d8;">${bodyHtml}</div>
      <hr style="border:none;border-top:1px solid #262633;margin:24px 0 16px;" />
      <p style="margin:0;font-size:12px;line-height:1.5;color:#737373;">
        Need help? Email <a href="mailto:${supportEmail}" style="color:#d4d4d8;">${supportEmail}</a>.
      </p>
    </div>
  </body>
</html>`;
}

export async function sendEmail(options: SendEmailOptions): Promise<boolean> {
  if (!env.RESEND_API_KEY) {
    return false;
  }

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8_000),
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: env.RESEND_FROM_EMAIL,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        ...(options.replyTo ? { reply_to: options.replyTo } : {}),
      }),
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      console.warn(`Resend email failed (${response.status}):`, detail.slice(0, 300));
      return false;
    }

    return true;
  } catch (error) {
    console.warn("Resend email request failed:", error);
    return false;
  }
}

export const emailService = {
  isConfigured(): boolean {
    return Boolean(env.RESEND_API_KEY);
  },

  async sendWelcomeEmail(input: { to: string; name: string }): Promise<boolean> {
    const firstName = escapeHtml(input.name.split(" ")[0] || "Builder");
    const site = getSiteOrigin();
    const html = wrapEmailHtml(
      `Welcome to BuildScape, ${firstName}`,
      `<p style="margin:0 0 12px;">Your workspace is ready. Browse a project guide, open it in your own editor, and track your progress phase by phase.</p>
       <p style="margin:0 0 18px;">You can also explore the <a href="${site}/projects" style="color:#ffffff;font-weight:600;">project catalog</a> anytime.</p>
       <a href="${site}/projects" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#ffffff;color:#050507;font-size:13px;font-weight:700;text-decoration:none;">Browse Project Guides</a>`
    );

    return sendEmail({
      to: input.to,
      subject: "Welcome to BuildScape",
      html,
      text: `Welcome to BuildScape, ${input.name}!\n\nYour workspace is ready. Browse project guides at ${site}/projects.\n\nNeed help? Email ${env.SUPPORT_EMAIL}.`,
    });
  },

  async sendDiscussionReplyEmail(input: {
    to: string;
    recipientName: string;
    replierName: string;
    discussionTitle: string;
    discussionId: string;
    replySnippet: string;
  }): Promise<boolean> {
    const site = getSiteOrigin();
    const url = `${site}/discussions/${encodeURIComponent(input.discussionId)}`;
    const snippet = input.replySnippet.slice(0, 220);
    const html = wrapEmailHtml(
      "New reply in your discussion",
      `<p style="margin:0 0 10px;"><strong>${escapeHtml(input.replierName)}</strong> replied to <strong>${escapeHtml(input.discussionTitle)}</strong>:</p>
       <blockquote style="margin:0 0 16px;padding:10px 14px;border-left:3px solid #52525b;background:#0a0a0e;color:#e4e4e7;border-radius:6px;">${escapeHtml(snippet)}</blockquote>
       <a href="${url}" style="display:inline-block;padding:9px 16px;border-radius:10px;background:#ffffff;color:#050507;font-size:13px;font-weight:700;text-decoration:none;">View Discussion</a>`
    );

    return sendEmail({
      to: input.to,
      subject: `New reply: ${input.discussionTitle.slice(0, 70)}`,
      html,
      text: `Hi ${input.recipientName},\n\n${input.replierName} replied to "${input.discussionTitle}":\n"${snippet}"\n\nView discussion: ${url}`,
    });
  },

  async sendAcceptedSolutionEmail(input: {
    to: string;
    recipientName: string;
    discussionTitle: string;
    discussionId: string;
  }): Promise<boolean> {
    const site = getSiteOrigin();
    const url = `${site}/discussions/${encodeURIComponent(input.discussionId)}`;
    const html = wrapEmailHtml(
      "Your reply was marked as the accepted solution",
      `<p style="margin:0 0 16px;">Your answer on <strong>${escapeHtml(input.discussionTitle)}</strong> was marked as the accepted solution. Thanks for helping another builder out!</p>
       <a href="${url}" style="display:inline-block;padding:9px 16px;border-radius:10px;background:#ffffff;color:#050507;font-size:13px;font-weight:700;text-decoration:none;">View Thread</a>`
    );

    return sendEmail({
      to: input.to,
      subject: `Accepted solution: ${input.discussionTitle.slice(0, 60)}`,
      html,
      text: `Hi ${input.recipientName},\n\nYour reply on "${input.discussionTitle}" was marked as the accepted solution.\n\nView thread: ${url}`,
    });
  },

  async sendIssueResolvedEmail(input: {
    to: string;
    recipientName: string;
    projectTitle: string;
    projectSlug?: string;
    phaseTitle: string;
  }): Promise<boolean> {
    const site = getSiteOrigin();
    const url = input.projectSlug ? `${site}/projects/${encodeURIComponent(input.projectSlug)}` : `${site}/profile`;
    const html = wrapEmailHtml(
      "Your reported curriculum issue was resolved",
      `<p style="margin:0 0 14px;">Thanks for reporting an issue on <strong>${escapeHtml(input.projectTitle)}</strong> (${escapeHtml(input.phaseTitle)}). Our team marked it as <strong>Resolved</strong>.</p>
       <a href="${url}" style="display:inline-block;padding:9px 16px;border-radius:10px;background:#ffffff;color:#050507;font-size:13px;font-weight:700;text-decoration:none;">Open Project</a>`
    );

    return sendEmail({
      to: input.to,
      subject: `Issue resolved: ${input.projectTitle}`,
      html,
      text: `Hi ${input.recipientName},\n\nThe curriculum issue you reported on ${input.projectTitle} (${input.phaseTitle}) has been marked as resolved.\n\nOpen project: ${url}`,
    });
  },

  async sendSupportInquiryEmail(input: {
    fromName: string;
    fromEmail: string;
    subject: string;
    message: string;
    userId?: string;
  }): Promise<boolean> {
    const html = wrapEmailHtml(
      `Support Request: ${input.subject}`,
      `<p style="margin:0 0 8px;"><strong>From:</strong> ${escapeHtml(input.fromName)} (&lt;${escapeHtml(input.fromEmail)}&gt;)</p>
       ${input.userId ? `<p style="margin:0 0 12px;"><strong>User ID:</strong> ${escapeHtml(input.userId)}</p>` : ""}
       <div style="padding:12px 14px;border-radius:8px;background:#0a0a0e;border:1px solid #262633;white-space:pre-wrap;">${escapeHtml(input.message)}</div>`
    );

    return sendEmail({
      to: env.SUPPORT_EMAIL,
      replyTo: input.fromEmail,
      subject: `[BuildScape Support] ${input.subject}`,
      html,
      text: `Support request from ${input.fromName} <${input.fromEmail}>${input.userId ? ` (User ID: ${input.userId})` : ""}\n\nSubject: ${input.subject}\n\n${input.message}`,
    });
  },
};
