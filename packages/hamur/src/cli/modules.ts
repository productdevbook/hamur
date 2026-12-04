import pkg from "../../package.json" with { type: "json" }

export interface FirstPartyModule {
  name: string
  package: string
  description: string
  libraries: string[]
}

const ALL = ["html", "preact", "react", "solid", "svelte", "vue"]

const entry = (name: string, description: string, libraries: string[] = ALL): FirstPartyModule => ({
  name,
  package: "@hamur/" + name,
  description,
  libraries,
})

/** The first-party modules; first-party modules release in lock step with the core, so the version of each is the core's. */
export const FIRST_PARTY_MODULES: FirstPartyModule[] = [
  entry("alpine", "Alpine.js for html apps", ["html"]),
  entry("auth", "Sessions, providers and guards"),
  entry("blob", "File storage with drivers"),
  entry("content", "Markdown and data collections"),
  entry("css", "CSS compilers and preprocessors"),
  entry("db", "SQL database and migrations"),
  entry("devtools", "Dev panel with tabs from modules"),
  entry("fonts", "Font providers and preloading"),
  entry("i18n", "Routing and messages for every library"),
  entry("icon", "Icon collections as components"),
  entry("image", "Image optimisation and responsive images"),
  entry("mail", "Mail with MIME, transports and an outbox"),
  entry("notifications", "Notifications by mail and webhook"),
  entry("og-image", "Open Graph images from a page"),
  entry("pwa", "Web app manifest and service worker"),
  entry("scripts", "Third-party scripts with a loading policy"),
  entry("seo", "Meta tags, sitemap and robots"),
  entry("tailwind", "Tailwind CSS 4 through Oxide, without PostCSS"),
  entry("test-utils", "Helpers to test a Hamur app"),
  entry("vite-compat", "Run Vite plugins in a Hamur build"),
]

export const CORE_VERSION: string = pkg.version

export function findFirstPartyModule(name: string): FirstPartyModule | undefined {
  return FIRST_PARTY_MODULES.find((item) => item.name === name)
}
