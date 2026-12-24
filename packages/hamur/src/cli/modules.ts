import pkg from "../../package.json" with { type: "json" }

export interface FirstPartyModule {
  name: string
  package: string
  /** The docs path of the module's page. */
  page: string
  description: string
  libraries: string[]
  /** `package` is installed and the config is left alone; `usage` says how to use it. */
  kind: "module" | "package"
  dev?: boolean
  usage?: string
  /** The code of the options an app starts with, for a module that does not load without them. */
  options?: string
  /** The files a new app starts with, by path, for a module that does not load without them. */
  files?: Record<string, string>
}

const ALL = ["angular", "html", "preact", "qwik", "react", "solid", "svelte", "vue"]

// A module whose package gives nothing but its `./<library>` entries is refused where it ships none.
const WITHOUT_ANGULAR = ALL.filter((library) => library !== "angular")
const WITHOUT_ANGULAR_AND_QWIK = ALL.filter((library) => library !== "angular" && library !== "qwik")

const entry = (
  name: string,
  page: string,
  description: string,
  libraries: string[] = ALL,
  start: Pick<FirstPartyModule, "options" | "files"> = {},
): FirstPartyModule => ({
  name,
  package: "@hamur/" + name,
  page,
  description,
  libraries,
  kind: "module",
  ...start,
})

const CONTENT_FILES = {
  "content.config.ts": `import { defineCollection, defineContentConfig } from "@hamur/content"

export default defineContentConfig({
  collections: {
    notes: defineCollection({ type: "page", source: "notes/*.md" }),
  },
})
`,
  "content/notes/hello.md": "# Hello\n\nThe first note.\n",
}

const plain = (name: string, page: string, description: string, usage: string, dev = false): FirstPartyModule => ({
  ...entry(name, page, description),
  kind: "package",
  dev,
  usage,
})

/** The first-party modules; each is written at the version `hamur.templateVersions` of this core names. */
export const FIRST_PARTY_MODULES: FirstPartyModule[] = [
  entry("alpine", "/alpine", "Alpine.js for html apps", ["html"]),
  entry("auth", "/auth", "Sessions, providers and guards"),
  entry("blob", "/blob", "File storage with drivers"),
  entry("cms", "/cms", "Pages, posts and media edited in an admin; needs content, db, auth and blob"),
  entry("content", "/content", "Markdown and data collections", ALL, { files: CONTENT_FILES }),
  entry("css", "/styling", "CSS compilers and preprocessors"),
  entry("db", "/database", "SQL database and migrations"),
  entry("devtools", "/devtools", "Dev panel with tabs from modules"),
  entry("fonts", "/fonts", "Font providers and preloading"),
  entry("i18n", "/i18n", "Routing and messages for every library", ALL, {
    options: '{ locales: ["en"], defaultLocale: "en" }',
  }),
  entry("icon", "/icons", "Icon collections as components"),
  entry("image", "/image", "Image optimisation and responsive images"),
  entry("mail", "/mail", "Mail with MIME, transports and an outbox", ALL, {
    options: '{ from: "My app <hello@example.com>" }',
  }),
  entry("notifications", "/notifications", "Notifications by mail and webhook"),
  entry("og-image", "/og-image", "Open Graph images from a page", WITHOUT_ANGULAR),
  entry("polar", "/polar", "Payments with Polar; needs db, and auth to know who buys", ALL, {
    options: '{ products: { "pro-monthly": { interval: "month", benefits: ["pro"] } } }',
  }),
  entry("pwa", "/pwa", "Web app manifest and service worker"),
  entry("scripts", "/scripts", "Third-party scripts with a loading policy"),
  entry("seo", "/seo", "Meta tags, sitemap and robots"),
  entry("tailwind", "/styling", "Tailwind CSS 4 through Oxide, without PostCSS"),
  {
    ...plain(
      "test-utils",
      "/testing",
      "Helpers to test a Hamur app",
      'Use it in a test: import { mountSuspended } from "@hamur/test-utils/react" (or vue, preact, svelte, solid)',
      true,
    ),
    libraries: WITHOUT_ANGULAR_AND_QWIK,
  },
  plain(
    "vite-compat",
    "/vite-plugins",
    "Run Vite plugins in a Hamur build",
    'Wrap a Vite plugin: import { fromVite } from "@hamur/vite-compat" and use: [fromVite(plugin)] in hamur.config.ts',
  ),
]

const TEMPLATE_VERSIONS: Record<string, string> = pkg.hamur.templateVersions

/** The version an app writes for a first-party package: the exact entry of `hamur.templateVersions`. */
export const moduleRange = (name: string): string => TEMPLATE_VERSIONS[name]!

export function findFirstPartyModule(name: string): FirstPartyModule | undefined {
  return FIRST_PARTY_MODULES.find((item) => item.name === name)
}
