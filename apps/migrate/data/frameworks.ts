/** Everything the prompts and the pages say about where an app can come from. The other sites import it too. */

export const SITE_URL = "https://migrate.hamur.dev"
export const SERVER_URL = "https://server.hamur.dev"
export const UI_URL = "https://hamur.dev"
export const REPOSITORY_URL = "https://github.com/productdevbook/hamur"
export const RAW_URL = "https://raw.githubusercontent.com/productdevbook/hamur/main/"
export const SKILL = "plugins/hamur/skills/migrate/SKILL.md"
/** The oldest Bun that Hamur builds with. */
export const BUN = "1.5.0"
/** The oldest Node that runs a built server. */
export const NODE = "26"

/** What a visitor or another service can notice after a move that went right. */
export const DIFFERS = [
  "A form posts to `<page>?_fn=<id>`. A plain POST to the page's own URL is 405.",
  "The redirect after a form is 303. A form post from another site is 403.",
  "A method that a URL does not take is 405.",
  "The old framework's internal URLs are gone.",
  "A session cookie that the old framework signed cannot be read, so visitors sign in again.",
]

interface Named {
  name: string
  /** Not a name of its own: it stays after the sorted ones. */
  last?: boolean
}

/** A to Z by name, without case. */
export const byName = <T extends Named>(list: readonly T[]): T[] =>
  list.toSorted(
    (a, b) => Number(!!a.last) - Number(!!b.last) || a.name.localeCompare(b.name, "en", { sensitivity: "base" }),
  )

export type LibraryId = "angular" | "html" | "preact" | "qwik" | "react" | "solid" | "svelte" | "vue"

export interface Library {
  id: LibraryId
  name: string
  adapter: string
}

const library = (id: LibraryId, name: string): Library => ({ id, name, adapter: `@hamur/adapter-${id}` })

export const LIBRARIES = byName([
  library("react", "React"),
  library("vue", "Vue"),
  library("svelte", "Svelte"),
  library("solid", "Solid"),
  library("preact", "Preact"),
  library("angular", "Angular"),
  library("html", "Plain HTML"),
  library("qwik", "Qwik"),
])

export const libraryOf = (id: LibraryId): Library => LIBRARIES.find((entry) => entry.id === id)!

export const HOSTS = [
  { id: "bun", name: "Bun" },
  { id: "node", name: "Node" },
  { id: "cloudflare", name: "Cloudflare Workers" },
  { id: "vercel", name: "Vercel" },
  { id: "netlify", name: "Netlify" },
  { id: "static", name: "Static files" },
] as const

export type HostId = (typeof HOSTS)[number]["id"]

export type FrameworkId =
  | "astro"
  | "express"
  | "fresh"
  | "gatsby"
  | "laravel-and-casl"
  | "next"
  | "nuxt"
  | "other"
  | "qwik-city"
  | "react-router"
  | "solidstart"
  | "sveltekit"
  | "tanstack-start"
  | "vike"
  | "vite"

export interface Framework extends Named {
  id: FrameworkId
  /** The letter that picks it. */
  key: string
  /** Its name inside a sentence of the prompt, where the short one does not read. */
  inPrompt?: string
  /** Its name after "From", where the short one does not read. */
  inTitle?: string
  /** What of it the move starts from. */
  about: string
  /** The page of the guide on server.hamur.dev. */
  guide?: string
  /** The argument of `hamur migrate`. */
  codemod?: string
  /** What the codemod leaves to the agent. */
  leaves?: string
  /** The UI library its screens stay in. */
  library?: LibraryId
  /** The libraries its screens can be in, when it is not always the same one. */
  choices?: LibraryId[]
  /** The most of a mixed app is in one library: the others become islands. */
  mixed?: boolean
  /** The first install, where hamur and its adapter cannot simply be added. */
  install?: string
  /** The UI library line, where the one for every framework is wrong. */
  ui?: string
  /** What has to happen before the old app goes into old/. */
  shelve?: string
  /** Without a guide: the pages of the docs that take its place, and what becomes what. */
  docs?: { read: string[]; becomes: string }
  /** More lines about the app in the prompt. */
  notes?: string[]
  /** Only the permission rules move, not an app. */
  rules?: boolean
}

const MANUAL_ROWS = 'the rows it marks "manual" or "none" in hamur-migration.md.'

const DOCS = ["directory-structure.md", "routing.md", "data.md", "handlers.md", "server.md"]

export const FRAMEWORKS: Framework[] = byName<Framework>([
  {
    id: "next",
    key: "N",
    name: "Next.js",
    about: "App Router and Pages Router.",
    guide: "migrating-from-next",
    codemod: "next",
    leaves:
      'layouts, route.ts, "use server", metadata, redirects() and the data of async components. A moved async page does not run until its data comes from a handler. An action that returned its errors answered 200: return them as a value, since `fail()` answers 400.',
    library: "react",
  },
  {
    id: "nuxt",
    key: "U",
    name: "Nuxt",
    about: "Nuxt 3, with its folders at the root or in app/.",
    guide: "migrating-from-nuxt",
    codemod: "nuxt",
    leaves: `${MANUAL_ROWS} First install each @hamur/* package the config now imports: until then every hamur command fails. Nuxt modules and Vite plugins do not run on Hamur.`,
    library: "vue",
  },
  {
    id: "react-router",
    key: "R",
    name: "React Router",
    inPrompt: "React Router (or Remix)",
    about: "Framework mode, and Remix.",
    guide: "migrating-from-react-router",
    library: "react",
  },
  {
    id: "tanstack-start",
    key: "T",
    name: "TanStack Start",
    about: "Keeps React.",
    guide: "migrating-from-tanstack-start",
    library: "react",
  },
  {
    id: "sveltekit",
    key: "S",
    name: "SvelteKit",
    about: "Keeps Svelte.",
    guide: "migrating-from-sveltekit",
    codemod: "sveltekit",
    leaves: MANUAL_ROWS,
    library: "svelte",
  },
  {
    id: "solidstart",
    key: "O",
    name: "SolidStart",
    about: "Keeps Solid, and moves it to version 2.",
    guide: "migrating-from-solidstart",
    library: "solid",
    install:
      "The adapter needs Solid 2 and SolidStart runs on Solid 1, so npm cannot install both. First uninstall @solidjs/start, @solidjs/router, @solidjs/meta, vite, nitro and vinxi, those the app has. Then install hamur, @hamur/adapter-solid, solid-js@^2, @solidjs/web@^2, @solidjs/babel-plugin@^2, @babel/core@^8 and @babel/preset-typescript@^8 in one command, and commit. From here the old app runs only from its own branch. Check every component against Solid 2.",
  },
  {
    id: "astro",
    key: "A",
    name: "Astro",
    about: "The codemod rewrites endpoints, never an .astro file.",
    guide: "migrating-from-astro",
    codemod: "astro",
    leaves: "every .astro file: the guide says what each part of it becomes.",
    choices: ["react", "vue", "svelte", "solid", "preact", "html"],
    mixed: true,
    notes: [
      "Markdown: Astro renders inline HTML and footnotes, Hamur shows their tags as text. Look at every entry that has them, and tell me.",
    ],
  },
  {
    id: "qwik-city",
    key: "Q",
    name: "Qwik City",
    about: "Qwik 2. A Qwik 1 app moves to Qwik 2 first.",
    guide: "migrating-from-qwik-city",
    codemod: "qwik-city",
    leaves: MANUAL_ROWS,
    library: "qwik",
    notes: [
      "On Qwik 1, stop: the codemod refuses it. Tell me that Qwik 2 is a release candidate. If I agree, move to it first with Qwik's own command, which the guide names. That command asks a question, and without a terminal it changes nothing and still exits 0: check that package.json now has @qwik.dev/core. Commit it alone, and save the URLs of step 1 after it.",
    ],
  },
  {
    id: "vike",
    key: "V",
    name: "Vike",
    about: "The adapter follows vike-react, vike-vue or vike-solid.",
    guide: "migrating-from-vike",
    choices: ["react", "vue", "solid"],
  },
  {
    id: "fresh",
    key: "F",
    name: "Fresh",
    about: "Fresh 2, with Preact. Hamur does not run on Deno.",
    guide: "migrating-from-fresh",
    library: "preact",
    install:
      "There is no package.json yet, so use bun. First move the node_modules that Deno made to a folder outside the repository: over it two copies of Preact stay installed, and every page is empty with status 200. Then run `bun add hamur @hamur/adapter-preact preact @preact/signals`, and commit. This moves Preact 10 to 11.",
    notes: [
      "Hamur does not run on Deno, so the host has to be Bun, Node, Workers or static files. A repository that names Deno Deploy does not say the new host: ask me, and assume a Bun server.",
    ],
  },
  {
    id: "vite",
    key: "I",
    name: "Vite app",
    inPrompt: "a Vite single-page app",
    inTitle: "a Vite app",
    about: "A single-page app. It can start without server rendering.",
    choices: ["react", "vue", "svelte", "solid", "preact"],
    docs: {
      read: [...DOCS, "rendering-modes.md", "environment.md", "migrating-from-react-router.md for a React Router app"],
      becomes:
        "a route becomes a page; the title, lang and icons of index.html go to `app.head`; a VITE_* variable goes to app/env.ts; a JavaScript backend behind the Vite proxy becomes handlers with a `route`. Hamur owns the name server/, so an old folder of that name goes to old/ first",
    },
    notes: [
      "A single-page app can start with `ssr: false`, a top-level key of hamur.config.ts. Its server answered 200 for every URL, unknown ones too: app/pages/[[...path]].tsx with the old not-found screen keeps that, app/pages/_not-found.tsx answers 404. Ask me which, and assume 200.",
      "The server sends the same HTML for every URL. So for step 1 also write down what the browser shows for each: the address it ends on, document.title, the active link and the text. Read it from the code or from a headless browser.",
      "A link that was active on the URLs below it needs a parent page: posts.tsx with `<Outlet />` beside posts/.",
    ],
  },
  {
    id: "express",
    key: "E",
    name: "Express",
    about: "Its endpoints become handlers.",
    ui: "when the pages come from templates (EJS, Pug, Handlebars) or strings, use @hamur/adapter-html without asking. There a page returns a string and nothing is escaped for you, as `<%= %>` did: escape every value. When the app renders with React, Vue or another library, use its adapter; if Hamur has none, stop and ask me.",
    docs: {
      read: [...DOCS, "forms-and-login.md", "sessions-and-security.md", "environment.md", "errors.md"],
      becomes: "a route that renders becomes a page, an endpoint becomes a handler with a `route`",
    },
    notes: [
      "Each endpoint that another program calls keeps its URL, its method and its body types; one that also takes form bodies needs `raw: true`. A form on a page is no endpoint: it becomes a `Form` with a handler as its action.",
    ],
  },
  {
    id: "gatsby",
    key: "G",
    name: "Gatsby",
    about: "Keeps React, and moves it to version 19.",
    library: "react",
    install:
      "Gatsby 5 needs React 18 and the adapter needs React 19, so npm cannot install both. First remove gatsby and every gatsby-* package from package.json; the old app still runs from its own branch. Then install hamur, @hamur/adapter-react, react@^19.3.1 and react-dom@^19.3.1, and commit.",
    shelve:
      "In Gatsby public/ is build output and static/ holds the sources. Move the built public/ out of the repository, take `public` out of .gitignore, then run `git mv static public` and copy back only the generated files a URL needs, such as manifest.webmanifest and icons.",
    docs: {
      read: [...DOCS, "api-reference/routing-details.md", "route-rules.md", "environment.md"],
      becomes:
        "a page and a createPages template become a page file; a page query, useStaticQuery or getServerData becomes a handler the page reads; Markdown is read with `import.meta.glob` in a handler; Head becomes `useHead`; createRedirect becomes a `redirect` route rule; a Gatsby Function becomes a `raw: true` handler with a `route`; a client-only [...] becomes [[...path]]",
    },
    notes: [
      "`gatsby serve` does not run createRedirect: those URLs are 404 there. Take the redirects from gatsby-node.js and the host's own file, and keep them.",
    ],
  },
  {
    id: "other",
    key: "X",
    name: "Another one",
    last: true,
    inPrompt: "this framework",
    about: "The agent makes the list itself, from the docs.",
    choices: ["react", "vue", "svelte", "solid", "preact", "angular", "html"],
  },
  {
    id: "laravel-and-casl",
    key: "L",
    name: "Laravel, CASL",
    inPrompt: "Laravel or CASL",
    inTitle: "Laravel or CASL",
    about: "Only the permission rules, not a whole app.",
    guide: "migrating-from-laravel-and-casl",
    rules: true,
  },
])

/** The frameworks with a page of their own: every one but "Another one". */
export const PAGES = FRAMEWORKS.filter((entry) => !entry.last)

/** The ones a whole app can come from. */
export const APPS = FRAMEWORKS.filter((entry) => !entry.rules)

export const frameworkOf = (id: FrameworkId): Framework => FRAMEWORKS.find((entry) => entry.id === id)!

export const choicesOf = (framework: Framework): Library[] =>
  LIBRARIES.filter((entry) => framework.choices?.includes(entry.id))

export const guideUrl = (framework: Framework): string | undefined =>
  framework.guide && `${SERVER_URL}/${framework.guide}`

/** Its page, or the picker with it for the one that has none. */
export const pagePath = (framework: Framework): string =>
  framework.last ? `/?from=${framework.id}` : `/${framework.id}`

export const docsOf = ({ docs }: Framework) =>
  docs ?? { read: DOCS, becomes: "a route becomes a page, an endpoint becomes a handler with a `route`" }

export const titleOf = (framework: Framework): string =>
  framework.last ? "Any framework to Hamur" : `${framework.name} to Hamur`

export const fromOf = (framework: Framework): string => `From ${framework.inTitle ?? framework.name}`

export const factsOf = (framework: Framework): string =>
  framework.rules
    ? framework.about
    : [
        framework.guide ? "Guide" : "No guide",
        framework.codemod ? `codemod: hamur migrate ${framework.codemod}` : "no codemod, by hand",
      ].join(", ")

export type UiId = "base-ui" | "shadcn"

export interface UiLibrary extends Named {
  id: UiId
  key: string
  about: string
  /** What an app imports it from. */
  from: string
}

export const UI_LIBRARIES: UiLibrary[] = byName<UiLibrary>([
  {
    id: "base-ui",
    key: "B",
    name: "Base UI",
    about: "The components Hamur UI is a port of.",
    from: "@base-ui/react",
  },
  {
    id: "shadcn",
    key: "H",
    name: "shadcn/ui",
    about: "Same names, variants and tokens, on Hamur UI.",
    from: "components/ui",
  },
])

export const uiLibraryOf = (id: UiId): UiLibrary => UI_LIBRARIES.find((entry) => entry.id === id)!

const UI_TARGETS: LibraryId[] = ["react", "vue", "svelte", "solid", "angular"]

/** The libraries Hamur UI has a package for. */
export const TARGETS = LIBRARIES.filter((entry) => UI_TARGETS.includes(entry.id))

export const PLUGINS = [
  {
    agent: "Claude Code",
    commands: [
      "claude plugin marketplace add productdevbook/hamur",
      "claude plugin install hamur@hamur",
      "/hamur:migrate",
    ],
  },
  {
    agent: "Codex",
    commands: ["codex plugin marketplace add productdevbook/hamur", "codex plugin add hamur@hamur", "$hamur:migrate"],
  },
] as const
