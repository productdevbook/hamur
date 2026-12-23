import { join } from "node:path"
import { parseMarkdown } from "hamur/markdown"
import type { MdElement } from "hamur/markdown"
import { namesIn } from "../lib/api-names.ts"
import type { ApiName } from "../lib/api-names.ts"
import type { DocPage, ModulePage } from "../lib/article.ts"
import { childrenOf } from "../lib/ast.ts"
import type { LibraryFile } from "../lib/code.ts"
import { MODULE_FACTS } from "../lib/module-facts.ts"
import { MODULE_GUIDE_SAMPLES } from "../lib/pages/make-a-module.ts"
import { CORE_AREAS, DIAGNOSTICS, blockOf, digits } from "./error-pages.ts"
import { moduleSteps } from "./module-samples.ts"
import { presetOfPath } from "./preset-tiers.ts"
import { hamurSource, repoText } from "./repo.ts"

const { FIRST_PARTY_MODULES } = (await import(
  join(hamurSource, "cli/modules.ts")
)) as typeof import("../../../packages/hamur/src/cli/modules.ts")
export { FIRST_PARTY_MODULES }

const UI_LIBRARIES = ["angular", "html", "preact", "qwik", "react", "solid", "svelte", "vue"]

interface PackageJson {
  version: string
  exports: Record<string, unknown>
  peerDependencies?: Record<string, string>
  peerDependenciesMeta?: Record<string, { optional?: boolean }>
}

const packageOf = async (name: string) => JSON.parse(await repoText(`packages/${name}/package.json`)) as PackageJson

/** The libraries a module runs with: those of the command's list, and those it has an entry for. */
export async function librariesOf(name: string): Promise<string[]> {
  const listed = FIRST_PARTY_MODULES.find((entry) => entry.name === name)!.libraries
  const { exports } = await packageOf(name)
  // A package whose every entry is for one library works with those alone.
  const own = !("." in exports)
  return UI_LIBRARIES.filter((id) => `./${id}` in exports || (!own && listed.includes(id)))
}

const NOT_ADDED = /^(?:hamur$|@hamur\/|@types\/)/

/** The public names of a page of the API reference; `body` is its Markdown. */
async function apiNames(body: string, file: string): Promise<ApiName[]> {
  const { ast } = await parseMarkdown(body, { file })
  return namesIn(childrenOf(ast as unknown as MdElement))
}

async function modulePage(name: string, root: string, api: string | undefined): Promise<ModulePage> {
  const { kind, usage, options, files } = FIRST_PARTY_MODULES.find((entry) => entry.name === name)!
  const { version, peerDependencies = {}, peerDependenciesMeta = {} } = await packageOf(name)
  return {
    name,
    kind,
    version,
    ...(usage ? { usage } : {}),
    ...(options ? { options } : {}),
    ...(files ? { files } : {}),
    peers: Object.keys(peerDependencies).filter(
      (peer) => !NOT_ADDED.test(peer) && !peerDependenciesMeta[peer]?.optional,
    ),
    libraries: await librariesOf(name),
    names: api === undefined ? [] : await apiNames(api, `/api-reference/${name}`),
    ...(await moduleSteps(name, root)),
  }
}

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

const CODES = Object.keys(DIAGNOSTICS)
const PLACE = new Map(CODES.map((code, at) => [code, at]))

/** How many codes on each side of its own the page of a code lists. */
const BESIDE = 2

function errorFacts(code: string): DocPage["error"] {
  const row = DIAGNOSTICS[code]!
  const block = blockOf(code)
  const at = PLACE.get(code)!
  const named = (codes: string[]) => codes.map((code) => ({ code, title: DIAGNOSTICS[code]!.title }))
  return {
    area: block.package === "hamur" ? CORE_AREAS[block.from]! : `@hamur/${block.package}`,
    from: digits(block.from),
    to: digits(block.to),
    ...(row.retired ? { retired: true } : {}),
    ...(row.usage ? { usage: true } : {}),
    before: named(CODES.slice(Math.max(0, at - BESIDE), at).reverse()),
    after: named(CODES.slice(at + 1, at + 1 + BESIDE)),
  }
}

/** A script writes these pages, so a reader does not edit them. */
const WRITTEN_BY_SCRIPT = /^12\.8-scripts\//

const API = "/api-reference/"

async function apiCounts(bodies: Map<string, string>): Promise<Record<string, number>> {
  const pages = [...bodies].filter(([path]) => path.startsWith(API))
  const counts = await Promise.all(
    pages.map(async ([path, body]) => [path.slice(API.length), (await apiNames(body, path)).length] as const),
  )
  return Object.fromEntries(counts.filter(([, count]) => count))
}

/** The commands that build with a preset and send the output off, or only the first where no sample has both. */
async function deployCommand(root: string, preset: string): Promise<string> {
  const sample = Bun.file(join(root, "samples", `deploy-${preset}.sh`))
  return (await sample.exists()) ? (await sample.text()).trimEnd() : `bunx hamur build --preset ${preset}`
}

const guideSamples = async (root: string): Promise<Record<string, string>> =>
  Object.fromEntries(
    await Promise.all(
      MODULE_GUIDE_SAMPLES.map(async (path) => [path, await Bun.file(join(root, "samples", path)).text()] as const),
    ),
  )

const modulePicks = (): Promise<NonNullable<DocPage["modules"]>> =>
  Promise.all(
    FIRST_PARTY_MODULES.map(async ({ name, kind, options }) => ({
      name,
      kind,
      ...(options ? { options } : {}),
      libraries: await librariesOf(name),
    })),
  )

/** The facts a page shows that its Markdown does not hold; `source` is its file in `content/` of `root`, and `bodies` the Markdown of every page. */
export async function pageData(
  root: string,
  path: string,
  source: string | undefined,
  bodies: Map<string, string>,
): Promise<Partial<DocPage>> {
  const code = /^\/errors\/(.+)$/.exec(path)?.[1]
  const module = Object.entries(MODULE_FACTS).find(([, facts]) => facts.page === path)?.[0]
  const preset = presetOfPath(path)
  return {
    ...(source && !WRITTEN_BY_SCRIPT.test(source) ? { source } : {}),
    ...(code ? { error: errorFacts(code) } : {}),
    ...(module ? { module: await modulePage(module, root, bodies.get(`/api-reference/${module}`)) } : {}),
    ...(preset ? { deploy: await deployCommand(root, preset) } : {}),
    ...(path === "/api-reference" ? { apiCounts: await apiCounts(bodies) } : {}),
    ...(path === "/routing" ? { libraries: await postPages() } : {}),
    ...(path === "/modules" ? { samples: await guideSamples(root) } : {}),
    ...(path === "/module-list" ? { modules: await modulePicks() } : {}),
  }
}
