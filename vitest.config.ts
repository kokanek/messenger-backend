import { defineConfig } from "vitest/config";

// One project per workspace. The end-to-end test is Playwright's, not Vitest's:
// `npm run test:e2e` (playwright.config.ts).
// `needsDatabases`: the services' tests are integration tests and wait for the test databases
// first. The shared package's tests are unit tests: no database, so they run without Docker.
const workspace = (name: string, root: string, needsDatabases = true) => ({
  extends: true as const,
  test: {
    name,
    root,
    include: ["test/**/*.test.ts"],
    globalSetup: needsDatabases ? ["../../test/wait-for-databases.ts"] : [],
  },
});

export default defineConfig({
  resolve: { conditions: ["development"] },
  ssr: { resolve: { conditions: ["development"] } },
  test: {
    // Integration tests in one service share one test database, so run files one at a time.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
    projects: [
      workspace("shared", "packages/shared", false),
      workspace("auth-service", "services/auth-service"),
      workspace("message-service", "services/message-service"),
      workspace("conversation-service", "services/conversation-service"),
    ],
  },
});
