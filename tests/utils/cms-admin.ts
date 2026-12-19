import { mkdirSync, readdirSync, rmSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildAdmin, CMS_DIR } from "../../scripts/build-admin.ts"

const MANIFEST = join(CMS_DIR, "admin-dist/manifest.json")
const SOURCES = ["admin", "src", "../ui-web/src", "../hamur/src/markdown"].map((folder) => join(CMS_DIR, folder))
const LOCK = join(tmpdir(), `hamur-cms-admin-${Bun.hash(CMS_DIR).toString(36)}.lock`)
const STALE_LOCK_MS = 60_000

const modified = (path: string) => statSync(path, { throwIfNoEntry: false })?.mtimeMs ?? 0

function isBuilt(): boolean {
  const built = modified(MANIFEST)
  return (
    built > 0 &&
    SOURCES.every((folder) =>
      (readdirSync(folder, { recursive: true }) as string[]).every((file) => modified(join(folder, file)) <= built),
    )
  )
}

/** Builds `admin-dist/` unless it is newer than its sources: test files run side by side, and a build takes the folder away that another one's app is built from. */
export async function adminBuilt(): Promise<void> {
  for (;;) {
    try {
      mkdirSync(LOCK)
      break
    } catch {
      if (Date.now() - modified(LOCK) > STALE_LOCK_MS) rmSync(LOCK, { recursive: true, force: true })
      await Bun.sleep(100)
    }
  }
  try {
    if (!isBuilt()) await buildAdmin()
  } finally {
    rmSync(LOCK, { recursive: true, force: true })
  }
}
