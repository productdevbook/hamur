import pkg from "../../package.json" with { type: "json" }

export interface FirstPartyModule {
  name: string
  package: string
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

const ALL = ["html", "preact", "react", "solid", "svelte", "vue"]

const entry = (
  name: string,
  description: string,
  libraries: string[] = ALL,
  start: Pick<FirstPartyModule, "options" | "files"> = {},
): FirstPartyModule => ({
  name,
  package: "@hamur/" + name,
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

const plain = (name: string, description: string, usage: string, dev = false): FirstPartyModule => ({
  ...entry(name, description),
  kind: "package",
  dev,
  usage,
})

/** The first-party modules; each is written at the version `hamur.templateVersions` of this core names. */
export const FIRST_PARTY_MODULES: FirstPartyModule[] = [
  entry("alpine", "Alpine.js for html apps", ["html"]),
  entry("auth", "Sessions, providers and guards"),
  entry("blob", "File storage with drivers"),
  entry("content", "Markdown and data collections", ["html", "preact", "qwik", "react", "solid", "svelte", "vue"], {
    files: CONTENT_FILES,
  }),
  entry("css", "CSS compilers and preprocessors"),
  entry("db", "SQL database and migrations"),
  entry("devtools", "Dev panel with tabs from modules"),
  entry("fonts", "Font providers and preloading"),
  entry("i18n", "Routing and messages for every library", ALL, {
    options: '{ locales: ["en"], defaultLocale: "en" }',
  }),
  entry("icon", "Icon collections as components"),
  entry("image", "Image optimisation and responsive images"),
  entry("mail", "Mail with MIME, transports and an outbox", ALL, {
    options: '{ from: "My app <hello@example.com>" }',
  }),
  entry("notifications", "Notifications by mail and webhook"),
  entry("og-image", "Open Graph images from a page"),
  entry("pwa", "Web app manifest and service worker"),
  entry("scripts", "Third-party scripts with a loading policy"),
  entry("seo", "Meta tags, sitemap and robots"),
  entry("tailwind", "Tailwind CSS 4 through Oxide, without PostCSS", [
    "angular",
    "html",
    "preact",
    "qwik",
    "react",
    "solid",
    "svelte",
    "vue",
  ]),
  plain(
    "test-utils",
    "Helpers to test a Hamur app",
    'Use it in a test: import { mountSuspended } from "@hamur/test-utils/react" (or vue, preact, svelte, solid)',
    true,
  ),
  plain(
    "vite-compat",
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
