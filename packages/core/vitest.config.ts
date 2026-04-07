import path from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: [
      {
        find: /^openclaw\/plugin-sdk\/(.+)$/,
        replacement: path.resolve(__dirname, "src/plugin-sdk/$1.ts"),
      },
      {
        find: "openclaw/plugin-sdk",
        replacement: path.resolve(__dirname, "src/plugin-sdk.ts"),
      },
    ],
  },
});
