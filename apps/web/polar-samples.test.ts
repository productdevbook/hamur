import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "../../tests/utils/app.ts"

const repo = join(import.meta.dir, "../..")
const hamur = join(repo, "packages/hamur/bin/hamur.ts")
const HAMUR_KEY = Buffer.from(new Uint8Array(32).fill(7)).toString("base64url")
let root = ""

async function run(cmd: string[]) {
  const env: Record<string, string | undefined> = { ...process.env, NO_COLOR: "1", HAMUR_KEY }
  for (const name of ["VITEST", "HAMUR_TEST_ROOT", "HAMUR_TEST_TARGET"]) delete env[name]
  const proc = Bun.spawn([process.execPath, ...cmd], { cwd: root, stdout: "pipe", stderr: "pipe", env })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { output: stdout + stderr, code }
}

const useConfig = (file: string) =>
  cp(join(import.meta.dir, "samples/polar", file), join(root, "hamur.config.ts"), { force: true })

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-docs-polar-"))
  await cp(join(import.meta.dir, "samples/polar"), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.hamur|\.data)$/.test(source),
  })
  await Bun.write(join(root, "package.json"), JSON.stringify({ name: "docs-polar", private: true, type: "module" }))
  await linkPackages(root)
  await Bun.write(
    join(root, "tsconfig.json"),
    JSON.stringify({
      extends: "./.hamur/tsconfig.json",
      compilerOptions: { typeRoots: [join(repo, "node_modules/@types")] },
      include: ["./app", "./server", "./shared", "./test", "./start", "./hamur.config.ts", "./.hamur/types"],
    }),
  )
})
afterAll(() => rm(root, { recursive: true, force: true }))

test("the app of the payments guide typechecks against its generated types", async () => {
  const typegen = await run([hamur, "typegen", root])
  expect(typegen).toEqual({ output: expect.not.stringContaining("HAMUR_E"), code: 0 })
  const tsc = join(repo, "node_modules/typescript/bin/tsc")
  expect(await run([tsc, "--noEmit", "-p", "tsconfig.json"])).toEqual({ output: "", code: 0 })
}, 120_000)

test("the tests of the payments guide pass", async () => {
  const result = await run(["test"])
  expect(result).toEqual({ output: expect.stringContaining("9 pass"), code: 0 })
}, 120_000)

test("the config the payments guide starts with needs no variable, and the one it ends with builds for production and for the sandbox", async () => {
  await useConfig("start/hamur.config.ts")
  expect(await run([hamur, "typegen", root])).toMatchObject({ code: 0 })
  await useConfig("hamur.config.ts")
  const production = await run([hamur, "build", root])
  expect(production.output).not.toMatch(/HAMUR_[EW]72/)
  expect(production.code).toBe(0)
  const sandbox = await run([hamur, "build", root, "--mode", "sandbox"])
  expect(sandbox.output).toContain('polar.server is "sandbox" in a production build')
  expect(sandbox.code).toBe(0)
}, 180_000)

test("the duplicate payment listener retries busy and reports other refusals", async () => {
  const result = await run([
    "--eval",
    `
    import {mock,expect} from "bun:test"
    import {fail} from "hamur/server"
    let reason="busy",id
    mock.module("@hamur/polar/server",()=>({
      polarRequest:async()=>({refundable_amount:100}),
      refundOrder:async(_,options)=>{id=options.id;return fail(409,{reason})}
    }))
    const {default:listener}=await import("./start/refund-duplicate.ts")
    const logged=[]
    const tell=()=>listener.run({order:"sale",duplicateOf:"earlier",reason:"purchase",amount:110,tax:10},{log:{warn:(...args)=>logged.push(args)}})
    await expect(tell()).rejects.toThrow()
    expect(id).not.toBe("sale")
    reason="disputed"
    await tell()
    expect(JSON.stringify(logged)).toContain("disputed")
  `,
  ])
  expect(result).toEqual({ output: "", code: 0 })
})
