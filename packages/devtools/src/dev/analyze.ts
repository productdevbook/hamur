import { mkdir, readdir, readFile, writeFile } from "node:fs/promises"
import { join, resolve, sep } from "node:path"
import { renderAnalyzeTreemap, type DevAnalyzeReport } from "hamur/kit"

/** `api/analyze/<ISO time>`: a saved run with the treemap SVG made from it at answer time. */
export interface AnalyzeAnswer extends DevAnalyzeReport {
  id: string
  treemap: string
}

/** GET `api/analyze`: one saved run's totals. */
export interface AnalyzeListRow {
  id: string
  bytes: number
  gzip: number
  chunks: number
  routes: number
}

/** An error with the status a data route answers it with. */
export class AnalyzeError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message)
  }
}

/** A run's id, its file name: the ISO time with `-` for `:`, which Windows does not allow in a name, or with `:` as older runs were saved. */
export const RUN_ID = /^\d{4}-\d{2}-\d{2}T\d{2}(?:-\d{2}-\d{2}|:\d{2}:\d{2})\.\d{3}Z$/

const fileTime = (iso: string) => iso.replaceAll(":", "-")

const isReport = (value: unknown): value is DevAnalyzeReport => {
  const report = value as DevAnalyzeReport | null
  return (
    typeof report === "object" &&
    report !== null &&
    Array.isArray(report.client?.chunks) &&
    Array.isArray(report.routes)
  )
}

export interface Analyzer {
  run(): Promise<AnalyzeAnswer>
  list(): Promise<AnalyzeListRow[]>
  read(id: string): Promise<AnalyzeAnswer>
}

/** The saved runs of `dir`; a run asked for while one builds joins that build and answers its result, so one build runs at a time. */
export function createAnalyzer({
  dir,
  build,
  now = () => new Date(),
}: {
  dir: string
  build: () => Promise<DevAnalyzeReport | undefined>
  now?: () => Date
}): Analyzer {
  const root = resolve(dir)
  const answer = (id: string, report: DevAnalyzeReport): AnalyzeAnswer => ({
    id,
    client: report.client,
    routes: report.routes,
    treemap: renderAnalyzeTreemap(report.client),
  })

  async function load(id: string): Promise<DevAnalyzeReport> {
    if (!RUN_ID.test(id)) throw new AnalyzeError(`Invalid analyze run id ${JSON.stringify(id)}`, 400)
    const file = resolve(root, `${id}.json`)
    if (!file.startsWith(`${root}${sep}`)) throw new AnalyzeError(`Invalid analyze run id ${JSON.stringify(id)}`, 400)
    let text: string
    try {
      text = await readFile(file, "utf8")
    } catch {
      throw new AnalyzeError(`No analyze run ${JSON.stringify(id)}`, 404)
    }
    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      throw new AnalyzeError(`Analyze run ${JSON.stringify(id)} is not valid JSON`, 500)
    }
    if (!isReport(parsed)) throw new AnalyzeError(`Analyze run ${JSON.stringify(id)} is not an analyze report`, 500)
    return parsed
  }

  async function save(): Promise<AnalyzeAnswer> {
    const report = await build()
    if (!report) throw new AnalyzeError("The analyze build runs only under hamur dev", 503)
    const id = fileTime(now().toISOString())
    await mkdir(root, { recursive: true })
    await writeFile(join(root, `${id}.json`), `${JSON.stringify({ client: report.client, routes: report.routes })}\n`)
    return answer(id, report)
  }

  let running: Promise<AnalyzeAnswer> | undefined
  return {
    run() {
      return (running ??= save().finally(() => {
        running = undefined
      }))
    },
    async list() {
      const names = await readdir(root).catch(() => [] as string[])
      const ids = names
        .filter((name) => name.endsWith(".json") && RUN_ID.test(name.slice(0, -5)))
        .map((name) => name.slice(0, -5))
      ids.sort((a, b) => (fileTime(a) < fileTime(b) ? 1 : fileTime(a) > fileTime(b) ? -1 : 0))
      const rows = await Promise.all(
        ids.map(async (id): Promise<AnalyzeListRow | undefined> => {
          const report = await load(id).catch(() => undefined)
          return (
            report && {
              id,
              bytes: report.client.bytes,
              gzip: report.client.gzip,
              chunks: report.client.chunks.length,
              routes: report.routes.length,
            }
          )
        }),
      )
      return rows.filter((row): row is AnalyzeListRow => row !== undefined)
    },
    async read(id) {
      return answer(id, await load(id))
    },
  }
}
