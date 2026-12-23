import type { CodeFile } from "../code.ts"
import type { RegistryEntry } from "../module-list.ts"

export interface ModuleStep {
  title: string
  /** HTML. */
  text: string
  file: Omit<CodeFile, "code">
  /** The file of `samples/` it shows, or the code itself. */
  show: string | { code: string }
  /** What the step answers. */
  answer?: CodeFile
}

const LISTED: RegistryEntry = {
  name: "sitemap",
  npm: "hamur-sitemap",
  description: "A sitemap for your pages",
  category: "SEO",
  frameworks: "all",
  repo: "https://github.com/you/hamur-sitemap",
  firstParty: false,
}

export const STEPS: ModuleStep[] = [
  {
    title: "Write one file",
    text: "No command makes it: a module is one file. The name is how messages call it, and <code>setup</code> says what the app gets.",
    file: { name: "modules/sitemap.ts", language: "ts" },
    show: "modules/sitemap.ts",
  },
  {
    title: "Give it a route",
    text: 'What runs in the app is in <code>runtime/</code>. The file you gave to <code>addServer</code> exports it: <code>export { sitemap } from "./sitemap.ts"</code>',
    file: { name: "modules/runtime/sitemap.ts", language: "ts" },
    show: "modules/runtime/sitemap.ts",
  },
  {
    title: "Use it in an app",
    text: "Import it and call it. A wrong option is an error in your editor.",
    file: { name: "hamur.config.ts", language: "ts" },
    show: "modules-config.ts",
  },
  {
    title: "Run it",
    text: "The terminal says: <code>[sitemap] serving /sitemap.xml for https://example.com</code>",
    file: { language: "sh" },
    show: { code: "hamur dev" },
    answer: {
      name: "localhost:3000/sitemap.xml",
      language: "html",
      code: '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n<url><loc>http://localhost:3000/</loc></url>\n</urlset>',
    },
  },
  {
    title: "Test it",
    text: "The first test builds a small app with your module and asks it, as a browser would. The second renders a page in every UI library.",
    file: { name: "module.test.ts", language: "ts" },
    show: "modules/test.ts",
  },
  {
    title: "Publish it",
    text: "<code>hamur build-module</code> turns <code>src/module.ts</code> into <code>dist/module.mjs</code> and copies <code>src/runtime/</code> beside it. Then publish the package to npm.",
    file: { name: "package.json", language: "json" },
    show: "modules/package.json",
  },
  {
    title: "Get it found",
    text: 'Put <code>"keywords": ["hamur-module"]</code> in your <code>package.json</code> and <code>hamur module search</code> finds it. For the module list of this site, add this entry in a pull request.',
    file: { name: "apps/web/data/modules.json", language: "json" },
    show: { code: JSON.stringify(LISTED, null, 2) },
  },
]

export interface Addition {
  name: string
  /** Where the app has it. */
  place: string
  text: string
  /** The file of `samples/` with the calls, and how each of them starts. */
  from?: string
  calls: string[]
}

export const ADDITIONS: Record<string, Addition[]> = {
  "Routes and pages": [
    {
      name: "A server route",
      place: "GET /sitemap.xml",
      text: "Every handler the file exports is in the app.",
      from: "modules/sitemap.ts",
      calls: ["addServer("],
    },
    {
      name: "A page",
      place: "/docs",
      text: "A page from your package, at an address of the app.",
      from: "api/kit-pages.ts",
      calls: ["addPage("],
    },
    {
      name: "A layout",
      place: "the layout docs",
      text: "A page takes it by name. A layout of the app with the same name wins.",
      from: "api/kit-pages.ts",
      calls: ["addLayout("],
    },
    {
      name: "A route middleware",
      place: "before every page",
      text: "Runs before each navigation of the app.",
      from: "api/kit-runtime.ts",
      calls: ["addRouteMiddleware("],
    },
    {
      name: "A tag in the head",
      place: "<head>",
      text: "On every page. What the app sets itself wins.",
      from: "api/kit-global-head.ts",
      calls: ["setGlobalHead("],
    },
  ],
  "Components and imports": [
    {
      name: "A component",
      place: 'from "ui-lib"',
      text: "Nothing to call: the app imports it from your package.",
      calls: ['import { Badge } from "ui-lib"'],
    },
    {
      name: "A plugin",
      place: "in the browser",
      text: "Runs when the app starts: in the browser, on the server or in both.",
      from: "api/kit-runtime.ts",
      calls: ["addAppPlugin("],
    },
    {
      name: "An import",
      place: "#hamur/theme.js",
      text: "A file made in the build. The app imports it by this name.",
      from: "api/kit-templates.ts",
      calls: ["const template: TemplateInput = {", "addTemplate("],
    },
    {
      name: "Types",
      place: ".hamur/types/theme.d.ts",
      text: "Written by hamur typegen, so the editor knows what you made.",
      from: "api/kit-templates.ts",
      calls: ["addTypeTemplate("],
    },
  ],
  Build: [
    {
      name: "A setting",
      place: "useRuntimeConfig()",
      text: "An option your code needs while the app runs.",
      from: "modules/sitemap.ts",
      calls: ["updateRuntimeConfig("],
    },
    {
      name: "A hook",
      place: "the build",
      text: "Your function, at a moment of the build. This one waits for every other module.",
      from: "modules/definition.ts",
      calls: ["hooks: {"],
    },
  ],
}

/** The files of `samples/` that the page shows. */
export const MODULE_GUIDE_SAMPLES: string[] = [
  ...new Set([
    ...STEPS.flatMap(({ show }) => (typeof show === "string" ? [show] : [])),
    ...Object.values(ADDITIONS).flatMap((list) => list.flatMap(({ from }) => from ?? [])),
  ]),
]

const PAIRS: Record<string, string> = { "(": ")", "{": "}" }

/** The part of `source` from `start`, which ends in a bracket, to the bracket that closes it. */
function call(source: string, start: string): string {
  const at = source.indexOf(start)
  if (at < 0) throw new Error(`The page about writing a module finds no ${start} in its sample`)
  const open = start.at(-1)!
  let depth = 0
  let end = at + start.length - 1
  for (; end < source.length; end++) {
    if (source[end] === open) depth++
    if (source[end] === PAIRS[open] && --depth === 0) break
  }
  const indent = /[^\n]*$/.exec(source.slice(0, at))![0]
  return source.slice(at, end + 1).replaceAll(`\n${indent}`, "\n")
}

/** The code of an addition, cut from its sample. */
export const codeOf = ({ from, calls }: Addition, samples: Record<string, string>): string =>
  calls.map((start) => (from ? call(samples[from]!, start) : start)).join("\n")
