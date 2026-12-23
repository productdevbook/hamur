import { siteEntries } from "./docs-loader.ts"
import type { OlderMajor } from "../lib/majors.ts"

const PAGES_OUTSIDE_COLLECTION = ["/", "/docs", "/docs/all", "/changelog"]

function whole(name: string, value: string | undefined): number | undefined {
  if (value === undefined || value === "") return undefined
  if (!/^[1-9]\d*$/.test(value))
    throw new Error(`${name} must be a whole number of 1 or more, got ${JSON.stringify(value)}`)
  return Number(value)
}

/** `HAMUR_DOCS_MAJOR` below `HAMUR_DOCS_LATEST` (both set by `scripts/build.ts`) makes an older major; anything else is the latest tree, which `undefined` stands for. */
export async function readOlderMajor(
  env: Record<string, string | undefined> = process.env,
): Promise<OlderMajor | undefined> {
  const major = whole("HAMUR_DOCS_MAJOR", env.HAMUR_DOCS_MAJOR)
  const latest = whole("HAMUR_DOCS_LATEST", env.HAMUR_DOCS_LATEST) ?? major
  if (major === undefined || latest === undefined || major === latest) return undefined
  if (major > latest) throw new Error(`HAMUR_DOCS_MAJOR ${major} is above HAMUR_DOCS_LATEST ${latest}`)
  const root = env.HAMUR_DOCS_LATEST_ROOT
  if (!root)
    throw new Error(
      `HAMUR_DOCS_LATEST_ROOT is required to build major ${major} below the latest ${latest}: it is the docs folder of the latest major`,
    )
  const entries = await siteEntries(root)
  return { major, latest, latestPages: [...PAGES_OUTSIDE_COLLECTION, ...entries.map((entry) => entry.path)] }
}
