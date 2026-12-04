import { mkdir, rename, rm } from "node:fs/promises"
import { join, resolve } from "node:path"
import { parseArgs } from "node:util"

const docsSite = join(import.meta.dir, "..")

const { values } = parseArgs({
  options: {
    major: { type: "string" },
    latest: { type: "string" },
    "latest-root": { type: "string" },
    root: { type: "string", default: docsSite },
  },
})

if (!values.major)
  throw new Error(
    "Usage: bun scripts/build.ts --major <n> [--latest <n> --latest-root <docs folder of the latest major>] [--root <docs folder>]",
  )
const major = values.major
const latest = values.latest ?? major
const root = resolve(values.root!)

const env: Record<string, string | undefined> = { ...process.env, HAMUR_DOCS_MAJOR: major, HAMUR_DOCS_LATEST: latest }
if (values["latest-root"]) env.HAMUR_DOCS_LATEST_ROOT = resolve(values["latest-root"])

const generate = Bun.spawn([process.execPath, join(docsSite, "../../packages/hamur/bin/hamur.ts"), "generate", root], {
  env,
  stdout: "inherit",
  stderr: "inherit",
})
const code = await generate.exited
if (code !== 0) process.exit(code)

if (major !== latest) {
  const pub = join(root, ".output/public")
  const moved = join(root, ".output/public-v")
  await rm(moved, { recursive: true, force: true })
  await rename(pub, moved)
  await mkdir(pub)
  await rename(moved, join(pub, `v${major}`))
}
