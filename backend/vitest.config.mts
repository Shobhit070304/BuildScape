import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    include: ["tests/**/*.test.ts"],
    fileParallelism: false,
    testTimeout: 60_000,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: "test",
      CORS_ORIGIN: "http://localhost:3000",
      MONGODB_URI: "mongodb://127.0.0.1:27017/buildscape_test",
      JWT_SECRET: "test-jwt-secret-must-be-at-least-32-characters-long",
      GOOGLE_CLIENT_ID: "test-google-client-id.apps.googleusercontent.com",
      RESEND_API_KEY: "",
      UPSTASH_REDIS_REST_URL: "",
      UPSTASH_REDIS_REST_TOKEN: "",
      GROQ_API_KEY: "",
    },
  },
});
