export function getApiUrl(): string {
  if (typeof window === "undefined") {
    const internalUrl = process.env.INTERNAL_API_URL?.trim();
    if (internalUrl) return internalUrl.replace(/\/+$/, "");
  }
  const url = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!url) throw new Error("NEXT_PUBLIC_API_URL is required");
  return url.replace(/\/+$/, "");
}

export async function streamAssistantChat(
  projectSlug: string,
  phaseId: string,
  taskId: string,
  message: string,
  onDelta: (text: string) => void,
  signal?: AbortSignal
): Promise<void> {
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 60_000);
  const abortFromCaller = () => controller.abort();
  signal?.addEventListener("abort", abortFromCaller, { once: true });

  try {
    const response = await fetch(`${getApiUrl()}/api/assistant/chat`, {
      method: "POST",
      credentials: "include",
      signal: controller.signal,
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify({ projectSlug, phaseId, taskId, message }),
    });
    if (!response.ok) {
      const error = await response.json().catch(() => ({ message: response.statusText }));
      throw new Error(error.message ?? error.error ?? "Assistant request failed");
    }
    if (!response.body) throw new Error("Streaming is not supported by this browser");

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let finished = false;
    const handleEvent = (event: string) => {
      const dataLine = event.split("\n").find((line) => line.startsWith("data:"));
      if (!dataLine) return;
      const data = JSON.parse(dataLine.slice(5).trim()) as { type: string; text?: string; message?: string };
      if (data.type === "delta" && data.text) onDelta(data.text);
      if (data.type === "error") throw new Error(data.message || "Assistant request failed");
      if (data.type === "done") finished = true;
    };

    try {
      while (true) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done }).replaceAll("\r\n", "\n");
        let boundary = buffer.indexOf("\n\n");
        while (boundary !== -1) {
          handleEvent(buffer.slice(0, boundary));
          buffer = buffer.slice(boundary + 2);
          boundary = buffer.indexOf("\n\n");
        }
        if (done) break;
      }
      if (buffer.trim()) handleEvent(buffer);
      if (!finished) throw new Error("The assistant connection ended before completing the answer.");
    } finally {
      reader.releaseLock();
    }
  } catch (error) {
    if (timedOut) throw new Error("The assistant timed out. Please try again.");
    if (signal?.aborted) throw new Error("Assistant request cancelled");
    throw error;
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}

let unauthorizedListener: (() => void) | null = null;

export function setUnauthorizedListener(listener: (() => void) | null): void {
  unauthorizedListener = listener;
}

export async function request<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const apiUrl = getApiUrl();
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const controller = new AbortController();
  let timedOut = false;
  const timeout = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, 15_000);

  const callerSignal = options.signal;
  const abortFromCaller = () => controller.abort();
  if (callerSignal?.aborted) {
    controller.abort();
  } else {
    callerSignal?.addEventListener("abort", abortFromCaller, { once: true });
  }

  try {
    const res = await fetch(`${apiUrl}${cleanPath}`, {
      ...options,
      signal: controller.signal,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...options.headers,
      },
    });

    if (!res.ok) {
      if (res.status === 401 && cleanPath !== "/api/auth/me") {
        unauthorizedListener?.();
      }
      const err = await res.json().catch(() => ({ message: res.statusText }));
      throw new Error(err.message ?? err.error ?? "Request failed");
    }

    return (await res.json()) as T;
  } catch (error) {
    if (timedOut) {
      throw new Error("The server took too long to respond. Check your connection and try again.");
    }
    throw error;
  } finally {
    clearTimeout(timeout);
    callerSignal?.removeEventListener("abort", abortFromCaller);
  }
}
