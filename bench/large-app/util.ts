import { copyFile, mkdir, readFile, rm, writeFile } from "node:fs/promises"
import { basename, join } from "node:path"
import type { TestPage } from "../../packages/hamur/src/test/index.ts"
import { summaryOfTail } from "./measure.ts"

/** Every build of the scenario, so two outputs of one tree are equal byte for byte but for `report.json` and `trace.json`. */
export const BUILD_ENV = { SOURCE_DATE_EPOCH: "1767225600" }

export const fmt = (n: number, digits = 0) =>
  n.toLocaleString("en-US", { minimumFractionDigits: digits, maximumFractionDigits: digits })

export const row = (cells: (string | number)[]) => `| ${cells.join(" | ")} |`

export interface Edit {
  apply: (run: number) => Promise<void>
  restore: () => Promise<void>
}

export async function editor(dir: string, file: string): Promise<Edit> {
  const path = join(dir, file)
  const original = await readFile(path, "utf8")
  if (original.split("LA-EDIT:0").length !== 2) throw new Error(`${file} must hold LA-EDIT:0 once`)
  return {
    apply: (run: number) => writeFile(path, original.replace("LA-EDIT:0", `LA-EDIT:${run}`)),
    restore: () => writeFile(path, original),
  }
}

export async function removeBuilt(dir: string) {
  for (const name of [".hamur", ".output", "node_modules/.cache"])
    await rm(join(dir, name), { recursive: true, force: true })
}

/** A catch-all page answers only a request that prefers HTML. */
export const PAGE = { headers: { accept: "text/html" } }

export const slug = (label: string) =>
  label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")

/** Opens `url`, again in a new page until it loads or `ms` pass: a page's own limit is shorter than a slow load of a large app. */
export async function load<P extends Pick<TestPage, "goto" | "close">>(
  page: P,
  url: string,
  ms: number,
  fresh: () => Promise<P>,
): Promise<{ page: P; error?: unknown }> {
  const end = performance.now() + ms
  for (;;) {
    try {
      await page.goto(url)
      return { page }
    } catch (error) {
      // A navigation that timed out is still pending, and the page refuses the next one.
      await page.close()
      page = await fresh()
      if (performance.now() >= end) return { page, error }
    }
    await Bun.sleep(RETRY_MS)
  }
}

/** Copies files into `<dir>/kept/<name>/`, the folder the workflow uploads, because a row's own output is cleaned away. */
export async function keep(dir: string, name: string, files: Record<string, string>): Promise<void> {
  const out = join(dir, "kept", slug(name))
  await mkdir(out, { recursive: true })
  for (const [from, as] of Object.entries(files)) await copyFile(from, join(out, basename(as)))
}

const RETRY_MS = 250

const TAIL_BYTES = 64 * 1024

/** `phases` and `cache` of a `report.json`, read from its last bytes: with the routes of 45,000 pages it is over 500 MB, and parsed whole it stays in the heap. */
export async function readBuildSummary<T>(path: string): Promise<T> {
  const file = Bun.file(path)
  return summaryOfTail<T>(await file.slice(Math.max(0, file.size - TAIL_BYTES)).text())
}
