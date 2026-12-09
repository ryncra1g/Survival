import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    // This machine is slow: a few tests that build many plans or PDFs run past the 5 s default. A longer limit changes no test logic.
    testTimeout: 90_000,
    hookTimeout: 90_000,
  },
  resolve: {
    alias: {
      "@": import.meta.dirname,
      // Route handlers can be unit-tested (tests/authz.test.ts); "server-only" only guards client bundles.
      "server-only": `${import.meta.dirname}/tests/stubs/server-only.ts`,
    },
  },
});
