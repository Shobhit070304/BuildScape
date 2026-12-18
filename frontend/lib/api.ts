import { authApi } from "./api/auth";
import { projectsApi } from "./api/projects";
import { discussionsApi } from "./api/discussions";
import { adminApi } from "./api/admin";

export { getApiUrl, streamAssistantChat, setUnauthorizedListener } from "./api/client";
export * from "./api/types";

export const api = {
  ...authApi,
  ...projectsApi,
  ...discussionsApi,
  ...adminApi,
};
