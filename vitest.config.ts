import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@lens/plugin": path.resolve(__dirname, "./sdk/lens-plugin-sdk/index.ts"),
    },
  },
  test: {
    include: ["ui/**/*.test.ts", "ui/**/*.test.tsx"],
    environment: "node",
    globals: false,
  },
});
