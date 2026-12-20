import { defineConfig } from "hamur"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  app: { hydrate: "islands" },
  serviceWorker: { generate: "precache" },
  prerender: { errorPages: [404, 500] },
}))
