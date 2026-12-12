import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, linkPackages, type Fixture } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const FLAGS = ["__VUE_OPTIONS_API__", "__VUE_PROD_DEVTOOLS__", "__VUE_PROD_HYDRATION_MISMATCH_DETAILS__"]

async function scripts(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { recursive: true })
  return Promise.all(entries.filter((file) => /\.m?js$/.test(file)).map((file) => readFile(join(dir, file), "utf8")))
}

function expectReplaced(sources: string[]) {
  const joined = sources.join("\n")
  expect(joined.length).toBeGreaterThan(0)
  for (const flag of FLAGS) expect(joined).not.toContain(flag)
}

let app: Fixture

beforeAll(async () => {
  app = await buildFixture("conformance-vue")
}, 60_000)

afterAll(() => app.close())

test("the production client bundle has the Vue feature flags replaced", async () => {
  expectReplaced(await scripts(join(app.root, ".output/public")))
})

test("the production server bundle has the Vue feature flags replaced", async () => {
  expectReplaced(await scripts(join(app.root, ".output/server")))
})

test("the dev client bundle has the Vue feature flags replaced", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-vue-flags-"))
  await cp(join(import.meta.dir, "fixtures/conformance-vue"), root, { recursive: true })
  await linkPackages(root)
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  try {
    const base = `http://localhost:${port}`
    let shell = ""
    for (let i = 0; i < 200 && !shell.includes("/_bun/client/"); i++) {
      shell = await fetch(`${base}/_hamur/shell`).then(
        (response) => response.text(),
        () => "",
      )
      await Bun.sleep(100)
    }
    const urls = [...shell.matchAll(/\/_bun\/client\/[^"']+\.js/g)].map((match) => match[0])
    expect(urls.length).toBeGreaterThan(0)
    expectReplaced(await Promise.all(urls.map((url) => fetch(`${base}${url}`).then((response) => response.text()))))
  } finally {
    await stopProcess(proc)
    await rm(root, { recursive: true, force: true })
  }
}, 60_000)
