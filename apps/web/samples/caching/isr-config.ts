import { defineConfig, env } from "hamur"

export default defineConfig(() => ({
  framework: "react",
  preset: "vercel",
  routeRules: {
    "/news": { prerender: true, isr: 60 },
    "/blog/**": { isr: true, cache: { tags: ["posts"] } },
    "/blog/drafts/**": { isr: false },
  },
  server: {
    revalidate: { token: env("REVALIDATE_TOKEN") },
    cdnPurge: { vercel: { projectId: "prj_example", token: env("VERCEL_PURGE_TOKEN") } },
  },
}))
