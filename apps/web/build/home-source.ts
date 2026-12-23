import { join } from "node:path"
import type { LibraryFile } from "../lib/code.ts"
import type { RegistryEntry } from "../lib/module-list.ts"
import registry from "../data/modules.json" with { type: "json" }
import { FIRST_PARTY_MODULES, postPages } from "./page-data.ts"
import { PRESET_TIERS } from "./preset-tiers.ts"
import { repoText } from "./repo.ts"

export interface HomePreset {
  id: string
  name: string
  command: string
  output: string
}

export interface HomeModule {
  name: string
  description: string
  /** The code of the options an app starts with. */
  options?: string
  kind: "module" | "package"
  react: boolean
}

export interface HomeSource {
  init: string
  libraries: LibraryFile[]
  handler: string
  schema: string
  cacheRule: string
  storage: string
  socket: string
  schedule: { cron: string; tasks: string }[]
  presets: HomePreset[]
  /** Every preset with what its CI proves; `held` waits for its platform. */
  presetStates: { id: string; state: "deployed" | "run" | "built" | "held" }[]
  modules: HomeModule[]
  frameworks: { name: string; page: string; command?: string }[]
  plugins: { claude: string; codex: string }
  figures: { build: string; start: string; pages: string; run: string }
}

const text = async (root: string, path: string): Promise<string> => (await Bun.file(join(root, path)).text()).trimEnd()

function found(pattern: RegExp, source: string, where: string): string {
  const match = pattern.exec(source)?.[1]
  if (match === undefined) throw new Error(`The home page finds no ${pattern} in ${where}`)
  return match
}

function outdent(code: string): string {
  const lines = code.replace(/^\n+|\s+$/g, "").split("\n")
  const depth = Math.min(...lines.filter((line) => line.trim()).map((line) => /^ */.exec(line)![0].length))
  return lines.map((line) => line.slice(depth)).join("\n")
}

const PRESETS: [id: string, name: string, page: string][] = [
  ["bun", "Bun", "01-bun"],
  ["node", "Node", "03-node"],
  ["static", "Static", "04-static"],
  ["cloudflare", "Cloudflare", "05-cloudflare"],
  ["vercel", "Vercel", "25-vercel"],
  ["netlify", "Netlify", "27-netlify"],
]

const DEPLOY = "content/11-deploy/index.md"
const MIGRATION = "content/15.0-migration.md"
const BENCH = "bench/README.md"

/** The presets the Deploy page names as waiting for their platform. */
const heldPresets = (deploy: string): string[] =>
  [...found(/detected or named: ([^.]*)\./, deploy, DEPLOY).matchAll(/`([^`]+)`/g)].map((match) => match[1]!)

function frameworks(migration: string): HomeSource["frameworks"] {
  const rows = [...migration.matchAll(/^\| ([^|]+?) *\| \[[^\]]*\]\((\/migrating[^)]*)\) *\| (?:`([^`]+)`|none)/gm)]
  if (!rows.length) throw new Error(`The home page finds no guide in ${MIGRATION}`)
  return rows.map(([, name, page, command]) => ({ name: name!, page: page!, ...(command ? { command } : {}) }))
}

/** The bun preset's column of the React table, the last but one. */
function figures(bench: string): HomeSource["figures"] {
  const table = found(/^#### React: ([\s\S]*?)(?=^#{2,4} )/m, bench, BENCH)
  const cell = (row: string) => {
    const line = table.split("\n").find((line) => line.startsWith(`| ${row}`))
    const value = line?.split("|").at(-3)?.trim()
    if (!value || !table.includes("Hamur, bun preset, on Bun | Hamur, node preset"))
      throw new Error(`${BENCH} has no ${row} of the bun preset`)
    return value
  }
  const machine = found(/^- Machine: (.*)$/m, bench, BENCH)
  const day = new Date(`${found(/Run on (\d{4}-\d{2}-\d{2})/, machine, BENCH)}T00:00:00Z`)
  return {
    build: `${cell("Production build")} s`,
    start: `${cell("Cold start")} ms`,
    pages: cell("SSR `/`, req/s"),
    run: `${day.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })}: bun preset, Bun ${found(/Bun ([\d.]+\d)/, machine, BENCH)}, ${found(/(\d+ vCPU)/, machine, BENCH)} and ${found(/(\d+ GB)/, machine, BENCH)}, Linux`,
  }
}

/** What the home page shows: samples of `samples/` and `examples/`, and the facts that other pages and files hold. */
export async function homeSource(root: string): Promise<HomeSource> {
  const sample = (path: string) => text(root, `samples/${path}`)
  const [init, storage, chat, tasks, deploy, migration] = await Promise.all([
    sample("init.sh"),
    sample("storage-config.ts"),
    repoText("examples/websocket-chat/server/chat.ts"),
    sample("data/tasks-config.ts"),
    text(root, DEPLOY),
    text(root, MIGRATION),
  ])
  const held = heldPresets(deploy)
  return {
    init: init.split("\n")[0]!,
    libraries: await postPages(),
    handler: (await repoText("examples/react-basic/server/post.ts")).trimEnd(),
    schema: await sample("server/post-rename.ts"),
    cacheRule: await sample("cache-rules-config.ts"),
    storage: outdent(found(/(^  storage: \{[\s\S]*?^  \},)/m, storage, "samples/storage-config.ts")),
    socket: outdent(found(/(^    open: [\s\S]*?)^    error:/m, chat, "server/chat.ts")),
    schedule: [
      ...found(/scheduledTasks: \{([\s\S]*?)\}/, tasks, "samples/data/tasks-config.ts").matchAll(/"([^"]+)": (.+),$/gm),
    ].map(([, cron, names]) => ({ cron: cron!, tasks: names!.replace(/["[\]]/g, "") })),
    presets: await Promise.all(
      PRESETS.map(async ([id, name, page]) => ({
        id,
        name,
        command: await sample(`deploy-${id}.sh`),
        output: found(
          /### Output\n\n```text\n([\s\S]*?)\n```/,
          await text(root, `content/11-deploy/presets/${page}.md`),
          page,
        ),
      })),
    ),
    presetStates: Object.entries(PRESET_TIERS).map(([id, { tier }]) => ({
      id,
      state: held.includes(id) ? "held" : tier,
    })),
    modules: (registry as RegistryEntry[])
      .filter((entry) => entry.firstParty)
      .map(({ name, description, frameworks }) => {
        const own = FIRST_PARTY_MODULES.find((entry) => entry.name === name)
        return {
          name,
          description,
          ...(own?.options ? { options: own.options } : {}),
          kind: own?.kind ?? "module",
          react: frameworks === "all" || frameworks.includes("react"),
        }
      }),
    frameworks: frameworks(migration),
    plugins: { claude: await sample("ai/plugin-claude.sh"), codex: await sample("ai/plugin-codex.sh") },
    figures: figures(await repoText(BENCH)),
  }
}

export const hamurVersion = async (): Promise<string> =>
  (JSON.parse(await repoText("packages/hamur/package.json")) as { version: string }).version
