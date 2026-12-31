import { defineConfig } from "@playwright/test";

const port = Number(process.env.E2E_PORT ?? 3210);

export default defineConfig({
  testDir: "./e2e",
  // The sample records live in the memory of one server, so tests run in order.
  workers: 1,
  reporter: "line",
  use: {
    baseURL: `http://localhost:${port}`,
    locale: "fa-IR",
    contextOptions: { reducedMotion: "reduce" },
  },
  webServer: {
    command: `npm run build && npx next start -p ${port}`,
    env: { SAMPLE_DATA: "1" },
    port,
    timeout: 180_000,
  },
});
