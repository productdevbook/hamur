import { describe, expect, spyOn, test } from "bun:test"
import { mkdir, mkdtemp, rename } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { executableName } from "../packages/hamur/src/presets/bun-compile-output.ts"
import { copyFixture } from "./utils/app.ts"
import {
  answer,
  compilerWarnings,
  holdsBunCli,
  startExecutable,
  type Answer,
  type Executable,
} from "./utils/executable.ts"
import { keepPages } from "./utils/pages.ts"
import { trackDirectory } from "./utils/processes.ts"
import { removeDirectory } from "./utils/remove.ts"

const APP = executableName({})
const LIBRARIES = ["angular", "html", "preact", "qwik", "react", "solid", "svelte", "vue"]

/** The answer, its body cut at each tag, without what differs between two renders of one server: Qwik's instance id in its attribute and scripts, times, and the spaces of a function's source in a script. */
const stable = ({ body, ...rest }: Answer) => {
  let text = body
  for (const [, id] of body.matchAll(/ q:instance="([^"]+)"/g)) text = text.replaceAll(id!, "<instance>")
  return {
    ...rest,
    body: text
      .replace(/\b1\d{12}\b/g, "<time>")
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, (script) => script.replace(/\s+/g, ""))
      .split(/(?=<)/),
  }
}

/** Builds the app in `root` once and compiles its server twice: `compiled` ahead of time, `reference` with bytecode. */
async function compileBoth(
  root: string,
  out: string,
): Promise<{ compiled: string; reference: string; warnings: string[] }> {
  const compiled = join(out, "aot", APP)
  const reference = join(out, "bytecode", APP)
  await Promise.all([mkdir(join(out, "aot")), mkdir(join(out, "bytecode"))])
  const real = Bun.build.bind(Bun)
  const bundler = spyOn(Bun, "build").mockImplementation(async (config: Bun.BuildConfig) => {
    if (typeof config.compile !== "object") return real(config)
    const { aot: _, ...compile } = config.compile
    const result = await real({ ...config, bytecode: true, compile: { ...compile, outfile: reference } })
    return result.success ? real(config) : result
  })
  const warn = spyOn(console, "warn")
  try {
    await build(
      await createContext({ rootDir: root, overrides: { preset: "bun-compile", build: { bytecode: "aot" } } }),
    )
    await rename(join(root, ".output", APP), compiled)
    const warnings = compilerWarnings(warn.mock.calls)
    return { compiled, reference, warnings }
  } finally {
    warn.mockRestore()
    bundler.mockRestore()
  }
}

describe('build.bytecode "aot" with each UI library', () => {
  for (const library of LIBRARIES)
    test(`${library}: a page rendered per request and API routes answer as with bytecode`, async () => {
      const root = await copyFixture(`conformance-${library}`)
      const out = trackDirectory(await mkdtemp(join(tmpdir(), "hamur-aot-")))
      const started: Executable[] = []
      try {
        await keepPages(root, ["whoami"])
        const { compiled, reference, warnings } = await compileBoth(root, out)
        expect(await holdsBunCli(compiled)).toBe(false)
        const mine = await startExecutable(compiled)
        started.push(mine)
        const theirs = await startExecutable(reference)
        started.push(theirs)
        for (const path of ["/", "/whoami", "/api/whoami", "/api/echo/a-b", "/api/n"]) {
          const init = { headers: { cookie: `who=${library}` } }
          const [got, wanted] = await Promise.all([answer(mine, path, init), answer(theirs, path, init)])
          expect({ path, ...stable(got) }).toEqual({ path, ...stable(wanted) })
          expect({ path, status: got.status }).toEqual({ path, status: 200 })
          if (path.endsWith("/whoami")) expect(got.body).toContain(`who=${library}`)
        }
        expect(warnings).toEqual([])
      } finally {
        for (const server of started) await server.stop()
        await removeDirectory(out)
        await removeDirectory(root)
      }
    }, 300_000)
})
