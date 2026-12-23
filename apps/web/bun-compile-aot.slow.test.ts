import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { copyFile, mkdtemp, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { executableName } from "../../packages/hamur/src/presets/built-paths.ts"
import { copyDocsSite } from "../../tests/utils/docs-site.ts"
import {
  answer,
  compilerWarnings,
  holdsBunCli,
  startExecutable,
  type Executable,
} from "../../tests/utils/executable.ts"
import { trackDirectory } from "../../tests/utils/processes.ts"
import { removeDirectory } from "../../tests/utils/remove.ts"

const APP = executableName({})

let work: string
let alone: string
let site: Executable
let warnings: string[]

beforeAll(async () => {
  work = await copyDocsSite("aot")
  alone = trackDirectory(await mkdtemp(join(tmpdir(), "hamur-docs-aot-")))
  const real = Bun.build.bind(Bun)
  let compileMs = 0
  const bundler = spyOn(Bun, "build").mockImplementation(async (config: Bun.BuildConfig) => {
    const began = performance.now()
    const result = await real(config)
    if (config.compile) compileMs = performance.now() - began
    return result
  })
  const warn = spyOn(console, "warn")
  try {
    await build(
      await createContext({ rootDir: work, overrides: { preset: "bun-compile", build: { bytecode: "aot" } } }),
    )
    warnings = compilerWarnings(warn.mock.calls)
  } finally {
    warn.mockRestore()
    bundler.mockRestore()
  }
  await copyFile(join(work, ".output", APP), join(alone, APP))
  site = await startExecutable(join(alone, APP))
  const { size } = await stat(join(alone, APP))
  console.log(
    `the docs site compiled ahead of time: ${(size / 1e6).toFixed(1)} MB, compiled in ${(compileMs / 1000).toFixed(1)} s, start to first response ${site.startMs.toFixed(0)} ms, RSS after it ${site.rssMb?.toFixed(1) ?? "unread"} MiB (information only)`,
  )
}, 900_000)

afterAll(async () => {
  await site?.stop()
  if (alone) await removeDirectory(alone)
  if (work) await removeDirectory(work)
})

const built = (path: string) => Bun.file(join(work, ".output/public", path))

test("the executable is compiled ahead of time", async () => {
  expect(await holdsBunCli(join(alone, APP))).toBe(false)
})

test("it answers the home page and a docs page as the build wrote them", async () => {
  for (const [path, file] of [
    ["/", "index.html"],
    ["/getting-started", "getting-started/index.html"],
  ] as const) {
    const page = await answer(site, path)
    expect({ path, status: page.status, type: page.type?.split(";")[0] }).toEqual({
      path,
      status: 200,
      type: "text/html",
    })
    expect(page.body).toBe(await built(file).text())
  }
})

test("it renders the not-found page", async () => {
  const page = await answer(site, "/no-such-page", { headers: { accept: "text/html" } })
  expect(page.status).toBe(404)
  expect(page.type).toStartWith("text/html")
  expect(page.body).toContain("<html")
})

test("it answers routes of server/ that read the content", async () => {
  const sitemap = await answer(site, "/_sitemap/docs")
  expect(sitemap.status).toBe(200)
  expect(JSON.parse(sitemap.body)).toContainEqual({ loc: "/getting-started" })
  const found = await answer(site, "/api/mcp", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      accept: "application/json, text/event-stream",
      "mcp-protocol-version": "2025-11-25",
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "tools/call",
      params: { name: "search_docs", arguments: { query: "getting started" } },
    }),
  })
  expect(found.status).toBe(200)
  expect(found.body).toContain("/getting-started")
})

test("it serves a font", async () => {
  const response = await fetch(new URL("/fonts/inter-latin-opsz-700.woff2", site.origin))
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toBe("font/woff2")
  expect(Bun.hash(await response.arrayBuffer())).toBe(
    Bun.hash(await built("fonts/inter-latin-opsz-700.woff2").arrayBuffer()),
  )
})

test("the build prints no warning about Hamur's own server code", () => {
  expect(warnings).toEqual([])
})
