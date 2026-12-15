import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../utils/app.ts"
import { cliEnv } from "../../utils/cli-env.ts"
import { stopProcess } from "../../utils/processes.ts"

const REPO = join(import.meta.dir, "../../..")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")
let dir: string
let root: string

async function run(cmd: string[]) {
  const proc = Bun.spawn(cmd, { cwd: root, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout: stdout + stderr, code }
}

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-typegen-graphql-"))
  root = join(dir, "app")
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|generated)$|\.test\.ts$/.test(source),
  })
  // node_modules sits outside the app, so the dev watcher does not walk the linked packages.
  await linkPackages(dir)
  await Bun.write(
    join(root, "tsconfig.json"),
    JSON.stringify({
      extends: "./generated/tsconfig.json",
      compilerOptions: { typeRoots: [join(REPO, "node_modules/@types")] },
    }),
  )
})

afterAll(() => rm(dir, { recursive: true, force: true }))

test("hamur typegen writes graphql.d.ts as committed", async () => {
  const result = await run([process.execPath, CLI, "typegen", root])
  expect(result.code).toBe(0)
  const files = (await readdir(join(root, "generated/types"))).sort()
  expect(files).toContain("graphql.d.ts")
  expect(await Bun.file(join(root, "generated/types/hamur.d.ts")).text()).toContain(
    `/// <reference path="./graphql.d.ts" />`,
  )
  for (const file of [...files.filter((name) => name !== "pages").map((name) => `types/${name}`), "tsconfig.json"]) {
    expect(await Bun.file(join(root, "generated", file)).text()).toBe(
      await Bun.file(join(import.meta.dir, "generated", file)).text(),
    )
  }
}, 120_000)

test("the resolvers typecheck and every @ts-expect-error line fails", async () => {
  const result = await run([process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.json"])
  expect(result.stdout).toBe("")
  expect(result.code).toBe(0)
}, 120_000)

test("hamur dev writes graphql.d.ts again when a .graphql file changes, and builds a changed operation file", async () => {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const port = probe.port!
  probe.stop(true)
  let output = ""
  const waiters = new Set<() => void>()
  const proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr]) {
    void (async () => {
      for await (const chunk of stream) {
        output += decoder.decode(chunk)
        for (const check of waiters) check()
      }
    })()
  }
  const logged = (pattern: RegExp, what: string, from = output.length) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        waiters.delete(check)
        reject(new Error(`${what}\n${output}`))
      }, 30_000)
      const check = () => {
        if (!pattern.test(output.slice(from))) return
        clearTimeout(timer)
        waiters.delete(check)
        resolve()
      }
      waiters.add(check)
      check()
    })
  try {
    await logged(/Local:/, "the dev server did not start", 0)

    const schema = join(root, "server/graphql/posts.graphql")
    let rebuilt = logged(/server\/graphql\/posts\.graphql[^\n]*: server rebuilt/, "graphql.d.ts was not written again")
    await writeFile(schema, (await Bun.file(schema).text()).replace("name: String!", "name: String! bio: String"))
    await rebuilt
    expect(await Bun.file(join(root, "generated/types/graphql.d.ts")).text()).toContain("bio: { parent:")

    const operations = join(root, "app/graphql/posts.graphql")
    rebuilt = logged(
      /app\/graphql\/posts\.graphql[^\n]*: server rebuilt[^]*Reloading the browser/,
      "the operations were not built again",
    )
    await writeFile(operations, `${await Bun.file(operations).text()}\nquery Titles { posts { title } }\n`)
    await rebuilt
    const id = /export const Titles = \{ documentId: "([^"]+)"/.exec(
      await Bun.file(join(root, "generated/dev/virtual/graphql-operations.ts")).text(),
    )?.[1]
    expect(id).toBeString()
    expect(await Bun.file(join(root, "generated/types/graphql-operations.d.ts")).text()).toContain(
      "export const Titles: TypedDocument<{ posts: Array<{ title: string }> }, {}>;",
    )
    const response = await fetch(`http://localhost:${port}/api/graphql`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ documentId: id }),
    })
    expect(await response.json()).toEqual({ data: { posts: [{ title: "Hello" }] } })
  } finally {
    await stopProcess(proc)
  }
}, 90_000)
