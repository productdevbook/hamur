import { join } from "node:path"
import type { CodeFile, LibraryFile } from "../lib/code.ts"
import { postPages } from "./page-data.ts"
import { PRESET_TIERS } from "./preset-tiers.ts"
import { repoText } from "./repo.ts"

export interface HomePreset {
  id: string
  name: string
  /** The commands, one a line: the build, then the start or the deploy. */
  command: string
}

/** The figures of one framework in a run of `bench/`. */
export interface BenchResult {
  framework: string
  runtime: "bun" | "node"
  installMb: number
  /** What Hamur's own source adds to its installed size. */
  sourceMb?: number
  buildS: number
  coldStartMs: number
  homeRps: number
  postsRps: number
  navSecondMs?: number
  clientJsKb: number
}

export interface BenchRun {
  /** `2026-12-23`. */
  date: string
  machine: string
  bun: string
  node: string
  react: BenchResult[]
  vue: BenchResult[]
}

export interface HomeSource {
  version: string
  init: string
  dev: string
  /** The first handler and the page that shows its answer. */
  firstHandler: CodeFile
  firstPage: CodeFile
  /** The reads of the page with the cables. */
  reads: Record<"book" | "reviews", string>
  libraries: LibraryFile[]
  handler: string
  schema: string
  cacheRule: string
  storage: string
  database: string
  schedule: string
  socket: string
  presets: HomePreset[]
  presetCount: number
  bench: BenchRun
  /** The tabs of the devtools, by group. */
  devtools: { group: string; tabs: string[] }[]
  agent: string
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

/** Puts the option of each call on a line of its own: the code stands in a narrow column. */
const openCalls = (code: string): string => code.replace(/^( +)(.*)\(\{ (.+?) \}\)/gm, "$1$2({\n$1  $3,\n$1})")

const PRESETS: [id: string, name: string][] = [
  ["bun", "Bun"],
  ["cloudflare", "Cloudflare"],
  ["netlify", "Netlify"],
  ["node", "Node"],
  ["static", "Static files"],
  ["vercel", "Vercel"],
]

const DEVTOOLS = "content/12.75-devtools.md"

function devtoolsTabs(page: string): HomeSource["devtools"] {
  const rows = [...page.matchAll(/^\| (App|Server|Performance|Debug) +\| ([^|]+?) +\|/gm)]
  if (!rows.length) throw new Error(`The home page finds no table of tabs in ${DEVTOOLS}`)
  return [...Map.groupBy(rows, ([, group]) => group!)].map(([group, list]) => ({
    group,
    tabs: list.map(([, , tab]) => tab!),
  }))
}

/** The newest run is the first. */
const newestRun = async (): Promise<BenchRun> =>
  (JSON.parse(await repoText("scripts/ui/reports/benchmarks.json")) as { runs: [BenchRun] }).runs[0]

export const hamurVersion = async (): Promise<string> =>
  (JSON.parse(await repoText("packages/hamur/package.json")) as { version: string }).version

/** What the first pages of the site show: files of `samples/` and `examples/`, and the figures of the last benchmark run. */
export async function homeSource(root: string): Promise<HomeSource> {
  const sample = (path: string) => text(root, `samples/${path}`)
  const [storage, database, chat, tasks, book, devtools] = await Promise.all([
    sample("storage-config.ts"),
    sample("data/database-first.ts"),
    repoText("examples/websocket-chat/server/chat.ts"),
    sample("data/tasks-config.ts"),
    sample("forms/app/pages/books/[id].tsx"),
    text(root, DEVTOOLS),
  ])
  const read = (key: string) =>
    found(new RegExp(`^  (${key}: .*)$`, "m"), book, "samples/forms/app/pages/books/[id].tsx")
  return {
    version: await hamurVersion(),
    init: await sample("init.sh"),
    dev: await sample("dev.sh"),
    firstHandler: {
      name: "server/time.ts",
      language: "ts",
      code: await sample("my-app/server/time.ts"),
    },
    firstPage: {
      name: "app/pages/index.tsx",
      language: "tsx",
      code: await sample("my-app/app/pages/index.tsx"),
    },
    reads: { book: read("book"), reviews: read("reviews") },
    libraries: (await postPages()).toSorted((a, b) => a.library.localeCompare(b.library, "en")),
    handler: (await repoText("examples/react-basic/server/post.ts")).trimEnd(),
    schema: await sample("server/post-rename.ts"),
    cacheRule: await sample("cache-rules-config.ts"),
    storage: openCalls(outdent(found(/(^  storage: \{[\s\S]*?^  \},)/m, storage, "samples/storage-config.ts"))),
    database: found(/(^export [\s\S]*)/m, database, "samples/data/database-first.ts"),
    schedule: outdent(found(/(^  scheduledTasks: \{[\s\S]*?^  \},)/m, tasks, "samples/data/tasks-config.ts")),
    socket: `${found(/(^export const chat [\s\S]*?)^    error:/m, chat, "server/chat.ts")}  },\n})`,
    presets: await Promise.all(
      PRESETS.map(async ([id, name]) => ({ id, name, command: await sample(`deploy-${id}.sh`) })),
    ),
    presetCount: Object.keys(PRESET_TIERS).length,
    bench: await newestRun(),
    devtools: devtoolsTabs(devtools),
    agent: await sample("ai/dev-mcp-claude.sh"),
  }
}
