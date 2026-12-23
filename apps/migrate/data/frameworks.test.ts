import { describe, expect, test } from "bun:test"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { appTextPath, frameworkPath, pickerPath, readAppChoice, readUiChoice, uiPath, uiTextPath } from "./choices.ts"
import {
  APPS,
  BUN,
  FRAMEWORKS,
  HOSTS,
  LIBRARIES,
  NODE,
  PAGES,
  PLUGINS,
  RAW_URL,
  SERVER_URL,
  TARGETS,
  UI_LIBRARIES,
  UI_URL,
  byName,
  choicesOf,
} from "./frameworks.ts"
import { FRAMEWORK_PAGES } from "./pages.ts"
import { appPrompt, uiPrompt } from "./prompt.ts"
import { BASE_UI_NOTES, FROM_BASE_UI } from "./ui-pages.ts"

const ROOT = join(import.meta.dir, "../../..")
const CONTENT = "apps/web/content"
const inRoot = (path: string) => join(ROOT, path)
const read = (path: string) => readFileSync(inRoot(path), "utf8")

/** The guide of Nuxt UI is not about where an app comes from: the prompt of a Nuxt app names it. */
const NOT_A_MOVE = ["migration", "nuxt-ui"]
const guides = readdirSync(inRoot(CONTENT))
  .filter((name) => /^15\.[\d.]*-.*\.md$/.test(name))
  .map((name) => name.replace(/^[\d.]+-|\.md$/g, ""))
const slugOf = (file: string) =>
  file
    .replace(/(\/index)?\.md$/, "")
    .split("/")
    .at(-1)!
    .replace(/^[\d.]+-/, "")
const pageFiles = new Map([...new Bun.Glob("**/*.md").scanSync(inRoot(CONTENT))].map((file) => [slugOf(file), file]))
const pageFile = (slug: string) => pageFiles.get(slug)

const names = (list: readonly { name: string; last?: boolean }[]) =>
  list.filter(({ last }) => !last).map(({ name }) => name)
const sorted = (list: string[]) => list.toSorted((a, b) => (a.toLowerCase() < b.toLowerCase() ? -1 : 1))

const allPrompts = [
  ...FRAMEWORKS.flatMap((framework) =>
    [undefined, ...HOSTS.map(({ id }) => id)].flatMap((host) =>
      [undefined, ...choicesOf(framework).map(({ id }) => id)].flatMap((screens) =>
        [false, true].flatMap((parts) =>
          [false, true].map((nuxtUi) => appPrompt({ from: framework.id, host, screens, parts, nuxtUi })),
        ),
      ),
    ),
  ),
  ...UI_LIBRARIES.flatMap((library) => TARGETS.map((target) => uiPrompt({ library: library.id, to: target.id }))),
]

describe("the order", () => {
  test("every list is A to Z by its name, without case, and another framework stays last", () => {
    for (const list of [FRAMEWORKS, PAGES, APPS, LIBRARIES, TARGETS, UI_LIBRARIES])
      expect(names(list)).toEqual(sorted(names(list)))
    for (const framework of FRAMEWORKS) expect(names(choicesOf(framework))).toEqual(sorted(names(choicesOf(framework))))
    expect(FRAMEWORKS.at(-1)!.id).toBe("other")
    expect(APPS.at(-1)!.id).toBe("other")
  })

  test("the sort does not follow the order of the source", () => {
    const list = [{ name: "beta" }, { name: "Another", last: true }, { name: "Gamma" }, { name: "Alpha" }]
    expect(byName(list).map(({ name }) => name)).toEqual(["Alpha", "beta", "Gamma", "Another"])
  })

  test("the first of the alphabet is chosen at the start", () => {
    expect(readAppChoice({}).from).toBe(FRAMEWORKS[0]!.id)
    expect(readUiChoice({})).toEqual({ library: UI_LIBRARIES[0]!.id, to: TARGETS[0]!.id })
  })

  test("a letter picks one thing", () => {
    for (const list of [FRAMEWORKS, UI_LIBRARIES]) {
      const keys = [...list.map(({ key }) => key), "C"]
      expect(new Set(keys).size).toBe(keys.length)
    }
  })
})

describe("the repository", () => {
  test("every guide is in the table, and every guide of the table exists", () => {
    const listed = FRAMEWORKS.flatMap(({ guide }) => guide ?? [])
    expect(guides.filter((slug) => !NOT_A_MOVE.includes(slug)).sort()).toEqual(listed.sort())
  })

  test("a page says that Hamur has no equivalent exactly where the guide says none", () => {
    const nameOf = (code: string) =>
      /^(?:export (?:const|function) )?(.+?)(?:[(=].*|(?<=\w)<.*)?$/s.exec(code)![1]!.trim()
    for (const { id, guide } of FRAMEWORKS) {
      if (!guide) continue
      const none = new Map<string, boolean[]>()
      for (const line of read(`${CONTENT}/${pageFile(guide)}`).split("\n")) {
        if (!line.startsWith("|")) continue
        const [, old = "", now = "", status = ""] = line.split(/(?<!\\)\|/).map((cell) => cell.trim())
        for (const [, code] of old.matchAll(/`([^`]+)`/g))
          none.set(nameOf(code!), [...(none.get(nameOf(code!)) ?? []), now.startsWith("none") || status === "none"])
      }
      for (const { from, to } of FRAMEWORK_PAGES[id as keyof typeof FRAMEWORK_PAGES].becomes)
        for (const name of from.split(", ").map(nameOf)) {
          const rows = none.get(name)
          if (to === undefined) expect(rows, `${id}: ${name}`).toContain(true)
          else if (rows) expect(rows, `${id}: ${name}`).toContain(false)
        }
    }
  })

  test("a version in the table is one its guide names", () => {
    for (const { name, about, guide } of FRAMEWORKS)
      for (const [, product, version] of about.matchAll(/\b(Nuxt|Fresh|Qwik) (\d+)/g))
        expect(read(`${CONTENT}/${pageFile(guide!)}`), name).toMatch(new RegExp(`${product}\\W{1,3}${version}\\b`))
  })

  test("the codemods of the table are the ones of hamur migrate", () => {
    const source = read("packages/hamur/src/cli/commands/migrate.ts")
    const sources = /const SOURCES: Record<string, MigrationSource> = \{([^}]*)\}/.exec(source)![1]!
    const codemods = sources.split(",").map((entry) => entry.split(":")[0]!.trim().replaceAll('"', ""))
    expect(FRAMEWORKS.flatMap(({ codemod }) => codemod ?? []).sort()).toEqual(codemods.filter(Boolean).sort())
  })

  test("the adapters of the table are the ones of the repository", () => {
    const adapters = readdirSync(inRoot("packages"))
      .filter((name) => name.startsWith("adapter-"))
      .map((name) => (JSON.parse(read(`packages/${name}/package.json`)) as { name: string }).name)
    expect(LIBRARIES.map(({ adapter }) => adapter).sort()).toEqual(adapters.sort())
  })

  test("Hamur UI has a package for each target", () => {
    for (const { id } of TARGETS) {
      expect(existsSync(inRoot(`packages/ui-${id}/package.json`)), id).toBe(true)
      expect(FROM_BASE_UI[id], id).toBeDefined()
    }
  })

  test("every address in a prompt has its file", () => {
    const addresses = new Set(allPrompts.flatMap((text) => text.match(/https:\/\/[^\s,`]+/g) ?? []))
    expect(addresses.size).toBeGreaterThan(20)
    for (const address of addresses) {
      const slash = address.indexOf("<component>")
      const path = slash < 0 ? address : address.slice(0, slash)
      if (path.startsWith(RAW_URL)) expect(existsSync(inRoot(path.slice(RAW_URL.length))), address).toBe(true)
      else if (path.startsWith(`${SERVER_URL}/`))
        expect(pageFile(path.slice(SERVER_URL.length + 1).replace(/\.md$/, "")), address).toBeDefined()
      else
        expect(
          [`${UI_URL}/ui/installation`, `${UI_URL}/r/`].some((known) => path.startsWith(known)),
          address,
        ).toBe(true)
    }
    expect(existsSync(inRoot("packages/ui/docs/dialog.md"))).toBe(true)
    expect(existsSync(inRoot("apps/ui-showcase/src/content/dialog.md"))).toBe(true)
  })

  test("the docs a prompt names in node_modules/hamur/docs are pages", () => {
    const files = new Set(
      allPrompts
        .flatMap((text) => text.match(/(?<![\w/.-])(?:api-reference\/)?[a-z]+(?:-[a-z]+)*\.md/g) ?? [])
        .filter((file) => file !== "hamur-migration.md"),
    )
    expect(files.size).toBeGreaterThan(4)
    for (const file of files) expect(pageFile(slugOf(file)), file).toBeDefined()
  })

  test("the least Bun is the one of the package", () => {
    const { engines } = JSON.parse(read("packages/hamur/package.json")) as { engines: { bun: string } }
    expect(engines.bun).toContain(BUN)
  })

  test("the least Node is the one of its preset", () => {
    expect(read(`${CONTENT}/${pageFile("node")}`)).toContain(`Node ${NODE} (LTS) or newer`)
  })

  test("the commands of the plugin are the ones of the docs", () => {
    const sample = { "Claude Code": "plugin-claude.sh", Codex: "plugin-codex.sh" }
    for (const { agent, commands } of PLUGINS)
      expect(commands.slice(0, -1).join("\n")).toBe(read(`apps/web/samples/ai/${sample[agent]}`).trim())
  })

  test("the pages of the components that name a difference are counted", () => {
    const content = "apps/ui-showcase/src/content"
    const pages = readdirSync(inRoot(content)).filter(
      (name) => name.endsWith(".md") && read(`${content}/${name}`).includes("Coming from @base-ui/react"),
    )
    expect(pages.length).toBe(BASE_UI_NOTES)
  })
})

describe("the pages", () => {
  test("a page has the codemod's part exactly when there is a codemod, and an order otherwise", () => {
    for (const framework of PAGES) {
      const page = FRAMEWORK_PAGES[framework.id as keyof typeof FRAMEWORK_PAGES]
      expect(!!page.codemod, framework.id).toBe(!!framework.codemod)
      expect(!!page.order, framework.id).toBe(!framework.codemod)
      expect(page.becomes.length, framework.id).toBeGreaterThan(2)
      expect(new Set(page.becomes.map(({ from }) => from)).size).toBe(page.becomes.length)
    }
  })
})

describe("the choices in an address", () => {
  const query = (path: string) => Object.fromEntries(new URL(path, "https://migrate.hamur.dev").searchParams)

  test("come back from the picker, the page and the text", () => {
    const choice = { from: "nuxt", host: "cloudflare", parts: true, nuxtUi: true } as const
    expect(readAppChoice(query(pickerPath(choice)))).toEqual(choice)
    expect(readAppChoice(query(frameworkPath(choice)), "nuxt")).toEqual(choice)
    expect(readAppChoice(query(appTextPath(choice)), "nuxt")).toEqual(choice)
    const screens = { from: "astro", screens: "vue" } as const
    expect(readAppChoice(query(pickerPath(screens)))).toEqual(screens)
    const ui = { library: "shadcn", to: "svelte" } as const
    expect(readUiChoice(query(uiPath(ui)))).toEqual(ui)
    expect(readUiChoice(query(uiTextPath(ui)), "shadcn")).toEqual(ui)
  })

  test("a value nobody offers is left out", () => {
    expect(readAppChoice({ from: "rails", host: "mars", screens: "elm", parts: "yes" })).toEqual({
      from: FRAMEWORKS[0]!.id,
    })
    expect(readAppChoice({ from: "next", screens: "vue", "nuxt-ui": "1" })).toEqual({ from: "next" })
    expect(readAppChoice({ from: "laravel-and-casl", host: "bun", parts: "1" })).toEqual({ from: "laravel-and-casl" })
  })
})
