import { defineConfig } from "hamur"
import type {} from "@hamur/seo"
import { THEME_SCRIPT } from "./lib/theme.ts"
import { docsEntries } from "./build/docs-loader.ts"
import { SECTIONS, llmsSections, pagesOf } from "./lib/nav-groups.ts"
import { readOlderMajor } from "./build/older-major.ts"
import { changelogSource } from "./build/changelog-source.ts"
import { hamurVersion, homeSource } from "./build/home-source.ts"
import { firstPartySentence } from "./lib/module-list.ts"
import content from "@hamur/content"
import fonts from "@hamur/fonts"
import ogImage from "@hamur/og-image"
import seo from "@hamur/seo"

const BASE =
  "Hamur is a full-stack web framework for Bun: one core for React, Vue, Preact, Svelte, Solid, Angular and plain HTML, with file routing, data loading, a server, a build and deploy presets."

const LATIN =
  "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD"

const older = await readOlderMajor()
const [changelog, home, docsVersion] = await Promise.all([
  changelogSource(),
  homeSource(import.meta.dir),
  hamurVersion(),
])
const published = new Set([
  "/docs",
  "/roadmap",
  "/changelog",
  ...(await docsEntries(import.meta.dir)).map((entry) => entry.path),
])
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
        description: `${BASE} ${firstPartySentence()}`,
        sections: llmsSections(),
      },
    }),
    seo(
      older
        ? { linkChecker: { failOnError: true }, sitemap: false, robots: false }
        : { linkChecker: { failOnError: true }, sitemap: { sources: ["/_sitemap/docs"] } },
    ),
    fonts({
      // Every family has its file in public/fonts, so no build asks a font host.
      priority: ["local"],
      families: [
        {
          name: "Inter",
          src: "public/fonts/inter-latin-opsz-700.woff2",
          weights: ["100 900"],
          unicodeRange: LATIN,
        },
        { name: "Paper Mono", src: "public/fonts/paper-mono-600.woff2", weights: ["400 600"] },
      ],
    }),
    // The module finds a local file as <family>-<weight>, hence these names; the pictures use one weight of each.
    ogImage({ fonts: ["Inter Latin Opsz:700", "Paper Mono:600"], emoji: false }),
  ],
  site: { url: "https://server.hamur.dev", name: "Hamur" },
  runtimeConfig: {
    changelog,
    home,
    public: { docsMissingPages, docsVersion, ...(older && { docsOlderMajor: older }) },
  },
  hooks: {
    // @hamur/seo adds these two only on the preset named static.
    "prerender:routes": (routes) => {
      routes.add("/error-messages.json")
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
        { name: "theme-color", content: "#ffcb45", media: "(prefers-color-scheme: light)" },
        { name: "theme-color", content: "#22376a", media: "(prefers-color-scheme: dark)" },
      ],
      link: [
        { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
        { rel: "preconnect", href: "https://app.useyuva.com" },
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
