import { expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, relative } from "node:path"
import { posix, real } from "../../../../tests/utils/paths.ts"
import { envReadMessage, envReadsStep, findEnvReads, scanEnvReads, sourceFile } from "./env-reads.ts"
import { runChain, type ChainStep, type StepContext } from "./transform-chain.ts"

test("finds a dotted and a bracketed read with its line and column, and skips NODE_ENV", () => {
  const source = `const a = process.env.NODE_ENV;\nconst b = process.env.API_KEY;\n  const c = process.env["TOKEN"] + process.env['OTHER'];\n`
  expect(scanEnvReads(source)).toEqual([
    { name: "API_KEY", line: 2, column: 11 },
    { name: "TOKEN", line: 3, column: 13 },
    { name: "OTHER", line: 3, column: 36 },
  ])
})

test("a read behind a typeof process test is guarded, in a conditional or in a block", () => {
  expect(scanEnvReads(`const a = typeof process !== "undefined" ? process.env.A : "";`)).toEqual([])
  expect(scanEnvReads(`if (typeof process !== "undefined") {\n  const o = { k: process.env.B };\n}`)).toEqual([])
  expect(scanEnvReads(`const a = typeof process !== "undefined" && process.env.C;`)).toEqual([])
  expect(scanEnvReads(`if (typeof process !== "undefined") { x(); }\nconst d = process.env.D;`)).toEqual([
    { name: "D", line: 2, column: 11 },
  ])
})

test("an import.meta.server branch is guarded only when asked, and a negated one never", () => {
  expect(scanEnvReads(`if (import.meta.server) { use(process.env.A); }`)).toHaveLength(1)
  expect(scanEnvReads(`if (import.meta.server) { use(process.env.A); }`, { server: true })).toEqual([])
  expect(scanEnvReads(`if (!import.meta.server) { use(process.env.A); }`, { server: true })).toHaveLength(1)
})

test("a read inside a comment is not a read", () => {
  expect(scanEnvReads(`// process.env.A\n/* process.env.B */\nconst c = 1;`)).toEqual([])
})

test("text in a string or a template is not a read, and a read in a template expression is", () => {
  expect(scanEnvReads(`const a = "const url = process.env.API_URL"`)).toEqual([])
  expect(scanEnvReads(`const a = 'process.env["TOKEN"]' + "a \\" process.env.B"`)).toEqual([])
  expect(scanEnvReads("const a = `const url = process.env.API_URL\nprocess.env.OTHER`")).toEqual([])
  expect(scanEnvReads('const a = "// not a comment"; const b = process.env.AFTER')).toEqual([
    { name: "AFTER", line: 1, column: 41 },
  ])
  expect(scanEnvReads("const a = `url ${process.env.API_URL} and ${`inner ${process.env.DEEP}`}`")).toEqual([
    { name: "API_URL", line: 1, column: 18 },
    { name: "DEEP", line: 1, column: 54 },
  ])
  expect(scanEnvReads("const a = `${{ k: 1 }.k} process.env.TEXT ${process.env.REAL}`")).toEqual([
    { name: "REAL", line: 1, column: 45 },
  ])
})

test("a bracketed read keeps its name after strings are blanked", () => {
  expect(scanEnvReads(`const a = "process.env.X"; const b = process.env["TOKEN"] + process.env[ 'OTHER' ]`)).toEqual([
    { name: "TOKEN", line: 1, column: 38 },
    { name: "OTHER", line: 1, column: 61 },
  ])
})

test("process as a property of another object is no read; globalThis.process and a spread are", () => {
  expect(scanEnvReads(`use(job.process.env.A, job?.process.env.B, job .\n process.env.C)`)).toEqual([])
  expect(scanEnvReads(`use(globalThis.process.env.A, globalThis?.process.env.B)`)).toHaveLength(2)
  expect(scanEnvReads(`const all = { ...process.env.C }`)).toHaveLength(1)
})

test("findEnvReads takes no property of another object in the output for the read of its input", async () => {
  const dir = real(await mkdtemp(join(tmpdir(), "hamur-env-reads-")))
  try {
    const file = join(dir, "job.ts")
    await writeFile(file, `export const region = typeof window ? 1 : process.env.REGION;\n`)
    await writeFile(join(dir, "a.js"), `const region=job.process.env.REGION;\n`)
    const metafile = {
      inputs: {},
      outputs: { "a.js": { bytes: 0, inputs: { [file]: { bytesInOutput: 0 } }, imports: [], exports: [] } },
    } as unknown as Bun.BuildMetafile
    expect(await findEnvReads(metafile, { rootDir: dir, outdir: dir })).toEqual([])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("findEnvReads reports a read the chunk of its input still holds, and none from a chunk without process.env", async () => {
  const dir = real(await mkdtemp(join(tmpdir(), "hamur-env-reads-")))
  try {
    const kept = join(dir, "kept.ts")
    const defined = join(dir, "defined.ts")
    await writeFile(kept, `export const key = process.env.API_KEY;\n`)
    await writeFile(defined, `export const url = process.env.PUBLIC_URL;\n`)
    await writeFile(join(dir, "a.js"), `const key = process.env.API_KEY;\n`)
    await writeFile(join(dir, "b.js"), `const url = "https://example.test";\n`)
    // Bun names an input from the working directory, and one on another Windows drive `../../C:/…`
    const named = (file: string) => {
      const path = relative(process.cwd(), file)
      return /^[A-Za-z]:/.test(path) ? `../../${posix(path)}` : path
    }
    const output = (input: string) => ({
      bytes: 0,
      inputs: { [named(input)]: { bytesInOutput: 0 } },
      imports: [],
      exports: [],
    })
    const metafile = {
      inputs: {},
      outputs: { "a.js": output(kept), "b.js": output(defined) },
    } as unknown as Bun.BuildMetafile
    expect(await findEnvReads(metafile, { rootDir: dir, outdir: dir })).toEqual([
      { file: kept, name: "API_KEY", line: 1, column: 20 },
    ])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("hamur:env-reads warns once per location, at the line and column of the file as written", async () => {
  const dir = real(await mkdtemp(join(tmpdir(), "hamur-env-reads-")))
  try {
    const file = join(dir, "app/pages/index.ts")
    const source = `const a = process.env.API_KEY;\nconst b = process.env["TOKEN"];\n`
    const warnings: string[] = []
    const step = envReadsStep(dir, (message) => warnings.push(message))
    const ctx: StepContext = {
      id: file,
      path: file,
      namespace: "file",
      loader: "ts",
      target: "client",
      dev: true,
      rootDir: dir,
      source,
    }
    const moved: ChainStep[] = [
      { name: "moved", files: /\.ts$/, sees: () => true, transform: (code: string) => `// moved\n// down\n${code}` },
      step,
    ]
    await runChain(moved, source, ctx)
    await runChain(moved, source, ctx)
    await runChain([step], source, ctx)
    expect(warnings).toEqual([
      envReadMessage(dir, { file, name: "API_KEY", line: 1, column: 11 }),
      envReadMessage(dir, { file, name: "TOKEN", line: 2, column: 11 }),
    ])
    expect(warnings[0]).toStartWith("app/pages/index.ts:1:11: process.env.API_KEY reaches the client bundle")
    await runChain([step], `${source}const c = process.env.OTHER;\n`, {
      ...ctx,
      source: `${source}const c = process.env.OTHER;\n`,
    })
    expect(warnings).toHaveLength(3)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("sourceFile reads a Windows path on its drive as a file, a namespace module as none", () => {
  expect(sourceFile("C:\\app\\app\\pages\\index.ts")).toBe("C:\\app\\app\\pages\\index.ts")
  expect(sourceFile("C:/app/app/pages/index.ts")).toBe("C:\\app\\app\\pages\\index.ts")
  expect(sourceFile("C:\\app\\node_modules\\lib\\index.js")).toBeUndefined()
  expect(sourceFile("hamur:routes")).toBeUndefined()
  expect(sourceFile("hamur-virtual:C:/app/x.ts")).toBeUndefined()
})
