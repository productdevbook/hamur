import { cp, mkdtemp } from "node:fs/promises"
import { join } from "node:path"
import { trackDirectory } from "./processes.ts"

const DOCS_SITE = join(import.meta.dir, "../../apps/web")

/** Copies the docs site to `apps/web/test/<name>-…`, below the packages it resolves, so a build leaves the site's own output alone. */
export async function copyDocsSite(name: string): Promise<string> {
  const copy = trackDirectory(await mkdtemp(join(DOCS_SITE, `test/${name}-`)))
  for (const entry of [
    "app",
    "build",
    "content",
    "data",
    "lib",
    "public",
    "samples",
    "server",
    "hamur.config.ts",
    "tsconfig.json",
    "content.config.ts",
    "package.json",
  ])
    await cp(join(DOCS_SITE, entry), join(copy, entry), { recursive: true })
  return copy
}
