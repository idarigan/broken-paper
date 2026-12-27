import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { getRequestListener } from "@hono/node-server";

// Runs the API inside the Vite dev server, so one command starts everything
const devApi = (): Plugin => ({
  name: "broken-paper-api",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      if (!req.url?.startsWith("/api/")) return next();

      server
        .ssrLoadModule("/server/app.ts")
        .then((module) => getRequestListener(module.default.fetch)(req, res))
        .catch(next);
    });
  },
});

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""));

  return {
    plugins: [react(), devApi()],
  };
});
