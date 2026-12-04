import { cp, rm } from "node:fs/promises"
import { join } from "node:path"
import type { HamurContext } from "../build/context.ts"
import { checkPlatformServed, rateLimitInMemory } from "./access-rules.ts"
import { finalizeStatic } from "./static.ts"

const FUNCTION = "__hamur"

async function writeConfig(out: string): Promise<void> {
  await Bun.write(
    join(out, "config.json"),
    `${JSON.stringify({ containerized: false, routes: [{ src: ".*", dest: `/${FUNCTION}` }] }, null, 2)}\n`,
  )
}

/** `.zeabur/output/`: `static/` (the public files), `functions/__hamur.func/` (the server bundle, `index.mjs` and a `package.json` of `"type": "module"`) and `config.json`. */
export async function finalizeZeabur(hamur: HamurContext): Promise<void> {
  await checkPlatformServed(hamur, "zeabur")
  await rateLimitInMemory(hamur, "zeabur")
  const { rootDir, outputDir } = hamur.options
  const out = join(rootDir, ".zeabur/output")
  await rm(out, { recursive: true, force: true })
  await cp(join(outputDir, "public"), join(out, "static"), { recursive: true })
  const func = join(out, "functions", `${FUNCTION}.func`)
  await cp(join(outputDir, "server"), func, { recursive: true, filter: (source) => !source.endsWith(".map") })
  await Bun.write(join(func, "package.json"), `${JSON.stringify({ type: "module" }, null, 2)}\n`)
  await writeConfig(out)
}

/** The `static` output copied to `.zeabur/output/static/` beside `config.json`, with no function. */
export async function finalizeZeaburStatic(hamur: HamurContext): Promise<void> {
  await finalizeStatic(hamur)
  const out = join(hamur.options.rootDir, ".zeabur/output")
  await rm(out, { recursive: true, force: true })
  await cp(join(hamur.options.outputDir, "public"), join(out, "static"), { recursive: true })
  await writeConfig(out)
}
