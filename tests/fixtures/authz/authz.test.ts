import { afterAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, freePort, linkPackages } from "../../utils/app.ts"
import { cliEnv } from "../../utils/cli-env.ts"
import { stopProcess } from "../../utils/processes.ts"

const REPO = join(import.meta.dir, "../../..")
const CLI = join(REPO, "packages/hamur/bin/hamur.ts")
const roots: string[] = []
let proc: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
let output = ""

afterAll(async () => {
  if (proc) await stopProcess(proc)
  await Promise.all(roots.map((root) => rm(root, { recursive: true, force: true })))
})

async function copy(name: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `hamur-authz-${name}-`))
  roots.push(root)
  await cp(import.meta.dir, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.hamur|\.output)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

async function texts(dir: string, pattern: string): Promise<string> {
  const parts: string[] = []
  for await (const file of new Bun.Glob(pattern).scan({ cwd: dir })) parts.push(await Bun.file(join(dir, file)).text())
  return parts.join("\n")
}

async function run(cmd: string[], cwd: string) {
  const child = Bun.spawn(cmd, { cwd, stdout: "pipe", stderr: "pipe", env: { ...process.env, NO_COLOR: "1" } })
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { text: stdout + stderr, code }
}

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms: number): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(50)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output}`)
}

const SET = {
  ids: ["audit.cedar:1", "pallet-owner", "pallet-heavy", "app-stock"],
  index: {
    "stack|Clerk|Pallet": [1, 3],
    "move|Clerk|Pallet": [1, 2, 3],
    "audit|Clerk|Warehouse": [0],
  },
  groups: [{ type: "Action", id: "handle" }],
}

test("the server gets the compiled set of the app and its layer; no client output holds a policy, an id or a schema name", async () => {
  const fixture = await buildFixture("authz")
  try {
    expect(await fixture.json("/api/authz")).toEqual(SET)
    expect(await fixture.json("/api/who")).toEqual({ principal: null })
    expect(await fixture.json("/api/who?clerk=7")).toEqual({ principal: { type: "Clerk", id: "7" } })
    const server = await texts(join(fixture.root, ".output/server"), "**/*.{js,mjs}")
    expect(server).toContain("pallet-owner")
    expect(server).not.toContain("layer-stock")
    const client = await texts(join(fixture.root, ".output/public"), "**/*.{js,mjs,css,html,json,txt}")
    expect(client.length).toBeGreaterThan(0)
    for (const text of [
      "pallet-owner",
      "pallet-heavy",
      "app-stock",
      "layer-stock",
      "audit.cedar",
      "Pallet",
      "Warehouse",
      "Clerk",
      "forklift",
      "resource.owner",
    ])
      expect(client, text).not.toContain(text)
  } finally {
    await fixture.close()
  }
}, 120_000)

test("typegen writes HamurAuthz, and tsc fails on an unknown action, a resource type outside appliesTo, and a tableEntities column or attribute that does not exist", async () => {
  const root = await copy("types")
  await writeFile(
    join(root, "tsconfig.json"),
    JSON.stringify({
      extends: "./.hamur/tsconfig.json",
      compilerOptions: { typeRoots: [join(REPO, "node_modules/@types")] },
      include: ["./authz-types.ts", "./table-types.ts", "./.hamur/types/authz.d.ts"],
    }),
  )
  const typegen = await run([process.execPath, CLI, "typegen", root], root)
  expect(typegen.code).toBe(0)
  const checked = await run(
    [process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "-p", "tsconfig.json"],
    root,
  )
  expect(checked.text).toBe("")
  expect(checked.code).toBe(0)
}, 120_000)

test("hamur dev reloads the policy set on an edit, and keeps the last good set while a file has an error", async () => {
  const root = await copy("dev")
  const port = freePort()
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const decoder = new TextDecoder()
  for (const stream of [proc.stdout, proc.stderr])
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
    40_000,
  )
  const ids = async () => ((await (await fetch(`http://localhost:${port}/api/authz`)).json()) as { ids: string[] }).ids
  expect(await until(ids, (list) => list.includes("app-stock"), "the first set", 20_000)).toEqual(SET.ids)

  const stock = join(root, "server/policies/stock.cedar")
  await writeFile(
    stock,
    `@id("app-stock-2")\npermit (principal, action in Action::"handle", resource in Warehouse::"main");\n`,
  )
  await until(ids, (list) => list.includes("app-stock-2"), "the edited set", 10_000)

  await writeFile(stock, `permit (principal action, resource);\n`)
  await until(
    async () => output,
    (text) => text.includes("HAMUR_E1255"),
    "the parse error",
    10_000,
  )
  expect(output).toContain(
    `server/policies/stock.cedar:1:19: HAMUR_E1255 expected "," after the principal scope, found "action"`,
  )
  expect(await ids()).toContain("app-stock-2")

  await writeFile(
    stock,
    `@id("app-stock-3")\npermit (principal, action in Action::"handle", resource in Warehouse::"main");\n`,
  )
  await until(ids, (list) => list.includes("app-stock-3"), "the fixed set", 10_000)

  const folder = join(root, "server/policies/extra")
  await mkdir(folder)
  await writeFile(join(folder, "one.cedar"), `@id("extra-one")\nforbid (principal, action, resource);\n`)
  await until(ids, (list) => list.includes("extra-one"), "a policy in a new folder", 10_000)
  await rename(folder, join(root, "server/policies/_extra"))
  await until(ids, (list) => !list.includes("extra-one"), "the folder moved under _", 10_000)
  await rename(join(root, "server/policies/_extra"), folder)
  await until(ids, (list) => list.includes("extra-one"), "the folder moved back", 10_000)
  await rm(folder, { recursive: true })
  await until(ids, (list) => !list.includes("extra-one"), "the folder deleted", 10_000)
  expect(output).not.toContain("restarting")
}, 120_000)
