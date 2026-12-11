import { getApiUrl } from "@/lib/api";

export type ProductEventName =
  | "sample_opened"
  | "sample_task_completed"
  | "sample_tour_completed"
  | "signup"
  | "project_enrolled"
  | "phase_completed"
  | "repository_check_passed";

/** Sends a small, allow-listed product event. No user input or account data is sent. */
export function trackProductEvent(name: ProductEventName, projectSlug?: string): void {
  try {
    void fetch(`${getApiUrl()}/api/analytics/events`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, projectSlug }),
      keepalive: true,
    }).catch(() => undefined);
  } catch {
    // Product measurement must never block a learning action.
  }
}
