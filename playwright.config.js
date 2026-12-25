import { defineConfig, devices } from "@playwright/test";

// Chez GitHub : Chromium et WebKit (le moteur de l'iPhone). Sur le PC : Edge, déjà installé.
const enLigne = Boolean(process.env.CI);
const { defaultBrowserType: _, ...iphone } = devices["iPhone 13"];

export default defineConfig({
  testDir: "essais",
  fullyParallel: true,
  forbidOnly: enLigne,
  retries: 0,
  reporter: enLigne ? [["github"], ["list"]] : "list",
  use: { baseURL: "http://localhost:8123", locale: "fr-FR", screenshot: "only-on-failure" },
  webServer: { command: "node outils/servir.js 8123", url: "http://localhost:8123", reuseExistingServer: !enLigne },
  projects: enLigne
    ? [
      { name: "android", use: { ...devices["Pixel 7"] } },
      { name: "iphone", use: { ...iphone, browserName: "webkit" } },
    ]
    : [{ name: "android", use: { ...devices["Pixel 7"], channel: "msedge" } }],
});
