/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Serves /api/* and the password gate from the real handlers in api/ and middleware.js,
// so the dev server behaves like Vercel. Runs before Vite's own middleware.
function vercelDev(): Plugin {
  return {
    name: "vercel-dev",
    apply: "serve",
    // Imported here, not at the top: builds (on Vercel too) never load the dev server code.
    async configureServer(server) {
      // A computed URL so the config bundler doesn't follow it.
      const { devApi, loadEnvLocal } = await import(new URL("./scripts/dev-api.mjs", import.meta.url).href);
      loadEnvLocal();
      server.middlewares.use(devApi({ loginPage: fileURLToPath(new URL("./public/login.html", import.meta.url)) }));
    },
  };
}

export default defineConfig({
  plugins: [react(), vercelDev()],
  server: { port: Number(process.env.PORT || 3000), strictPort: true },
  preview: { port: Number(process.env.PORT || 3000) },
  build: { outDir: "dist", sourcemap: true },
  test: {
    include: ["src/**/*.test.{ts,tsx}"],
    environment: "node",
  },
});
