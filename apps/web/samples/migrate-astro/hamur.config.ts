import { defineConfig } from "hamur"
import image from "@hamur/image"
import content from "@hamur/content"
import seo from "@hamur/seo"

export default defineConfig({
  framework: "react",
  preset: "node",
  experimental: { islands: true },
  modules: [image, content, seo],
  app: { baseURL: "/docs/", trailingSlash: "redirect" },
  routeRules: {
    "/old/:slug": { redirect: { to: "/blog/:slug", status: 301 } },
    "/blog/**": { prerender: true },
  },
})
