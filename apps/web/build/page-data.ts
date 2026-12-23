import { Glob } from "bun"
import { join } from "node:path"
import type { DocPage } from "../lib/article.ts"
import type { LibraryFile } from "../lib/code.ts"
import { CORE_AREAS, DIAGNOSTICS, blockOf, digits } from "./error-pages.ts"
import { moduleSteps } from "./module-samples.ts"
import { hamurSource, repoText } from "./repo.ts"

const { FIRST_PARTY_MODULES } = (await import(
  join(hamurSource, "cli/modules.ts")
)) as typeof import("../../../packages/hamur/src/cli/modules.ts")
export { FIRST_PARTY_MODULES }

const LIBRARIES: [id: string, library: string, extension: string][] = [
  ["react", "React", "tsx"],
  ["vue", "Vue", "vue"],
  ["preact", "Preact", "tsx"],
  ["svelte", "Svelte", "svelte"],
  ["solid", "Solid", "tsx"],
  ["angular", "Angular", "ts"],
  ["qwik", "Qwik", "tsx"],
  ["html", "HTML", "ts"],
]

/** The blog post page of the example app of each UI library. */
export const postPages = (): Promise<LibraryFile[]> =>
  Promise.all(
    LIBRARIES.map(async ([id, library, language]) => {
      const name = `app/pages/blog/[slug].${language}`
      return { id, library, name, language, code: (await repoText(`examples/${id}-basic/${name}`)).trimEnd() }
    }),
  )

const STARTER_FILE = /^(?:app\/pages|server)\/|^hamur\.config\.ts$/

/** The files of a new React app that a reader edits. */
async function starterFiles(): Promise<string[]> {
  const files = await Array.fromAsync(new Glob("**/*").scan({ cwd: join(hamurSource, "../templates/react") }))
  const rank = (file: string) => ["hamur.config.ts", "app/", "server/"].findIndex((start) => file.startsWith(start))
  return files
    .map((file) => file.replaceAll("\\", "/"))
    .filter((file) => STARTER_FILE.test(file))
    .sort(
      (a, b) =>
        rank(a) - rank(b) || Number(b.includes("/index.")) - Number(a.includes("/index.")) || a.localeCompare(b),
    )
}

const CODES = Object.keys(DIAGNOSTICS)
const PLACE = new Map(CODES.map((code, at) => [code, at]))

function errorFacts(code: string): DocPage["error"] {
  const row = DIAGNOSTICS[code]!
  const block = blockOf(code)
  const at = PLACE.get(code)!
  const beside = (code: string | undefined) => code && { code, title: DIAGNOSTICS[code]!.title }
  const [previous, next] = [beside(CODES[at - 1]), beside(CODES[at + 1])]
  return {
    area: block.package === "hamur" ? CORE_AREAS[block.from]! : `@hamur/${block.package}`,
    from: digits(block.from),
    to: digits(block.to),
    ...(row.retired ? { retired: true } : {}),
    ...(row.usage ? { usage: true } : {}),
    ...(previous ? { previous } : {}),
    ...(next ? { next } : {}),
  }
}

/** A script writes these pages, so a reader does not edit them. */
const WRITTEN_BY_SCRIPT = /^12\.8-scripts\//

/** The facts a page shows that its Markdown does not hold; `source` is its file in `content/` of `root`. */
export async function pageData(root: string, path: string, source: string | undefined): Promise<Partial<DocPage>> {
  const code = /^\/errors\/(.+)$/.exec(path)?.[1]
  const module = FIRST_PARTY_MODULES.find((entry) => entry.page === path)
  return {
    ...(source && !WRITTEN_BY_SCRIPT.test(source) ? { source } : {}),
    ...(code ? { error: errorFacts(code) } : {}),
    ...(module
      ? {
          module: {
            name: module.name,
            kind: module.kind,
            ...(module.usage ? { usage: module.usage } : {}),
            ...(await moduleSteps(module.name, root)),
          },
        }
      : {}),
    ...(path === "/routing" ? { libraries: await postPages() } : {}),
    ...(path === "/getting-started" ? { starter: await starterFiles() } : {}),
    ...(path === "/module-list"
      ? { modulePages: Object.fromEntries(FIRST_PARTY_MODULES.map((entry) => [entry.name, entry.page])) }
      : {}),
  }
}
