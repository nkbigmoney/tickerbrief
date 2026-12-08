import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url)).replace(/\/$/, "");

export default defineConfig({
  resolve: {
    alias: {
      "server-only": `${root}/tests/stubs/server-only.ts`,
      "@": root,
    },
  },
  test: { environment: "node", include: ["tests/**/*.test.ts"] },
});
