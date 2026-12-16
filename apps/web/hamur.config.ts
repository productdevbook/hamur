import { defineConfig } from "hamur"
import type {} from "@hamur/seo"
import { THEME_SCRIPT } from "./lib/theme.ts"
import { docsEntries } from "./build/docs-loader.ts"
import { SECTIONS, llmsSections, pagesOf } from "./lib/nav-groups.ts"
import { readOlderMajor } from "./build/older-major.ts"
import content from "@hamur/content"
import seo from "@hamur/seo"

const older = await readOlderMajor()
const published = new Set(["/roadmap", ...(await docsEntries(import.meta.dir)).map((entry) => entry.path)])
// An older major can lack a page of the menu.
const docsMissingPages = SECTIONS.flatMap(pagesOf).filter((path) => !published.has(path))

export default defineConfig(() => ({
  framework: "html",
  islands: true,
  use: [
    content({
      search: { collections: ["docs"] },
      prerender: true,
      clientQuery: "local",
      raw: "body",
      llms: {
        title: "Hamur",
        description:
          "Hamur is a full-stack web framework for Bun: one core for React, Vue, Preact, Svelte, Solid, Angular and plain HTML, with file routing, data loading, a server, a build and deploy presets.",
        sections: llmsSections(),
      },
    }),
    seo(
      older
        ? { linkChecker: { failOnError: true }, sitemap: false, robots: false }
        : { linkChecker: { failOnError: true }, sitemap: { sources: ["/_sitemap/docs"] } },
    ),
  ],
  site: { url: "https://server.hamur.dev", name: "Hamur" },
  runtimeConfig: { public: { docsMissingPages, ...(older && { docsOlderMajor: older }) } },
  hooks: {
    // @hamur/seo adds these two only on the preset named static.
    "prerender:routes": (routes) => {
      if (older) return
      routes.add("/sitemap.xml")
      routes.add("/robots.txt")
    },
  },
  app: {
    ...(older && { baseURL: `/v${older.major}/` }),
    speculationRules: { prefetch: "moderate" },
    head: {
      titleTemplate: "%s · @hamur/server",
      htmlAttrs: { lang: "en" },
      meta: [
        { name: "theme-color", content: "#f8f8f6", media: "(prefers-color-scheme: light)" },
        { name: "theme-color", content: "#161616", media: "(prefers-color-scheme: dark)" },
      ],
      link: [
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
        { rel: "preconnect", href: "https://app.useyuva.com" },
        { rel: "preload", href: "/fonts/inter-latin-opsz.woff2", as: "font", type: "font/woff2", crossorigin: "" },
        { rel: "preload", href: "/fonts/paper-mono.woff2", as: "font", type: "font/woff2", crossorigin: "" },
      ],
      script: [
        { innerHTML: THEME_SCRIPT, key: "theme" },
        {
          src: "https://app.useyuva.com/yuva-analytics.js",
          defer: "",
          "data-key": "yuva_ak_LgxVPSh1Cf5YtBjvQDSgBtZ9",
          key: "analytics",
        },
      ],
    },
  },
  experimental: { mcp: true },
  markdown: { highlight: false },
}))
