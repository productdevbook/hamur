import fonts from "@hamur/fonts"
import { defineConfig } from "hamur"
import { SYSTEM_FONTS } from "../ui/app/lib/system-fonts.ts"
import { THEME_SCRIPT } from "../ui/app/lib/theme.ts"
import { SITE_URL } from "./data/frameworks.ts"
import siteImages from "./scripts/images.ts"

export default defineConfig(() => ({
  framework: "react",
  preset: "cloudflare",
  use: [
    fonts({
      families: [
        { name: "Onest", provider: "npm", weights: ["100 900"], subsets: ["latin-ext", "latin"] },
        { name: "JetBrains Mono", provider: "npm", weights: ["100 800"], subsets: ["latin"] },
        ...SYSTEM_FONTS.map((name) => ({ name, provider: "none" as const })),
      ],
    }),
    siteImages(),
  ],
  site: { url: SITE_URL, name: "Hamur Migrate" },
  cloudflare: { observability: true },
  // A page and a prompt follow the query of their address, so the Worker writes them.
  prerender: { routes: ["/llms.txt", "/robots.txt", "/sitemap.xml"], crawl: false },
  app: {
    head: {
      templateParams: { separator: "·" },
      htmlAttrs: { lang: "en", "data-wall": "lime" },
      hydrationSafe: ["data-theme"],
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "theme-color", content: "#cbe457", media: "(prefers-color-scheme: light)" },
        { name: "theme-color", content: "#b5cd49", media: "(prefers-color-scheme: dark)" },
        { name: "author", content: "productdevbook" },
      ],
      link: [
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
        { rel: "icon", href: "/favicon-32.png", sizes: "32x32", type: "image/png" },
        { rel: "apple-touch-icon", href: "/apple-touch-icon.png" },
      ],
      script: [{ innerHTML: THEME_SCRIPT, key: "theme" }],
    },
  },
}))
