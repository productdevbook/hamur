import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { copyFile, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, freePort, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { compilerWarnings } from "../../../../tests/utils/executable.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { aotTargetProblem, aotWarnings, compileBuildOptions } from "./bun-compile-output.ts"
import { executableName } from "./built-paths.ts"
import { getPreset, resolveFeatures, selectPreset } from "./index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const FILES = {
  "app/big.png": "p".repeat(6000),
  "app/pages/index.ts": `import png from "../big.png";\nexport default () => "<h1>home</h1><img src=" + png + ">";`,
  "public/robots.txt": "User-agent: *\n",
  "public/img/a.txt": "a".repeat(4000),
  "/api/env": `export default () => Response.json({ probe: process.env.DOTENV_PROBE ?? null })`,
}

const APP = executableName({})
const config = (extra = "") =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun-compile"${extra} }));`
const COMPRESSED = `, build: { compressPublic: true, bytecode: false }`
const make = (files: Record<string, string>, extra = "") => createApp(files, config(extra))

interface Answer {
  status: number
  body: string
  etag: string | null
  encoding: string | null
}

async function answer(origin: string, path: string, headers: Record<string, string> = {}): Promise<Answer> {
  const response = await fetch(new URL(path, origin), { headers })
  return {
    status: response.status,
    body: Buffer.from(await response.arrayBuffer()).toString("base64"),
    etag: response.headers.get("etag"),
    encoding: response.headers.get("content-encoding"),
  }
}

describe("the bun-compile preset", () => {
  let compiled: FakeApp
  let outputEntries: string[]
  let referenceServer: ServedOutput
  let alone: string
  let origin: string
  let stop: () => Promise<void>
  let startMs: number

  beforeAll(async () => {
    compiled = await make(FILES, COMPRESSED)
    await build(await createContext({ rootDir: compiled.root }))
    outputEntries = (await readdir(join(compiled.root, ".output"))).toSorted()
    alone = await mkdtemp(join(tmpdir(), "hamur-compiled-"))
    await copyFile(join(compiled.root, ".output", APP), join(alone, APP))
    // the same root again, since chunk names and hashes depend on the app's path
    await build(await createContext({ rootDir: compiled.root, overrides: { preset: "bun" } }))
    referenceServer = await serveOutput(compiled.root, "bun")
    await writeFile(join(alone, ".env"), "DOTENV_PROBE=loaded\n")
    const port = freePort()
    const started = performance.now()
    const child = track(
      Bun.spawn([join(alone, APP)], {
        cwd: alone,
        env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
        stdout: "pipe",
        stderr: "pipe",
      }),
    )
    origin = `http://127.0.0.1:${port}`
    stop = async () => {
      child.kill()
      await child.exited
    }
    const deadline = performance.now() + 30_000
    for (;;) {
      if (child.exitCode !== null)
        throw new Error(`the executable exited with ${child.exitCode}:\n${await new Response(child.stderr).text()}`)
      if (
        await fetch(`${origin}/`).then(
          () => true,
          () => false,
        )
      )
        break
      if (performance.now() > deadline) throw new Error("the executable did not answer within 30 s")
      await Bun.sleep(10)
    }
    startMs = performance.now() - started
    console.log(`bun-compile: start to first response ${startMs.toFixed(0)} ms without bytecode (information only)`)
  }, 180_000)

  afterAll(async () => {
    await stop?.()
    await referenceServer?.stop()
    await rm(alone, { recursive: true, force: true })
    await compiled?.cleanup()
  })

  test("it is a bun-target preset that serves its files, and no environment selects it", () => {
    const preset = getPreset("bun-compile")
    expect({ target: preset.serverTarget, serveStatic: preset.serveStatic, runtime: preset.runtime }).toEqual({
      target: "bun",
      serveStatic: true,
      runtime: "bun",
    })
    expect(selectPreset({})).toBe("bun")
  })

  test("the output is one executable beside public/, and the server folder is gone", async () => {
    expect(outputEntries).toEqual(expect.arrayContaining([APP, "hamur.json", "public"]))
    expect(outputEntries).not.toContain("server")
  })

  test("copied alone, it answers /, an imported PNG and a public file as the bun preset does", async () => {
    const html = await (await fetch(`${origin}/`)).text()
    const png = html.match(/\/_hamur\/big-[a-z0-9]+\.png/)?.[0]
    expect(png).toBeDefined()
    for (const path of ["/", png!, "/robots.txt", "/img/a.txt", "/missing.txt"]) {
      const mine = await answer(origin, path)
      const theirs = await answer(referenceServer.origin, path)
      expect({ path, ...mine }).toEqual({ path, ...theirs })
    }
    const robots = await answer(origin, "/robots.txt")
    expect(robots.status).toBe(200)
    expect(robots.etag).toMatch(/^"[0-9a-f]+-[0-9a-f]{16}"$/)
  })

  test("the precompressed copies are embedded and chosen by Accept-Encoding", async () => {
    for (const coding of ["br", "zstd", "gzip"]) {
      const mine = await answer(origin, "/img/a.txt", { "accept-encoding": coding })
      const theirs = await answer(referenceServer.origin, "/img/a.txt", { "accept-encoding": coding })
      expect(mine).toEqual(theirs)
    }
    expect((await answer(origin, "/img/a.txt", { "accept-encoding": "gzip" })).encoding).toBe("gzip")
  })

  test("a matching If-None-Match answers 304 and a range answers 206", async () => {
    const { etag } = await answer(origin, "/robots.txt")
    expect((await fetch(`${origin}/robots.txt`, { headers: { "if-none-match": etag! } })).status).toBe(304)
    const ranged = await fetch(`${origin}/robots.txt`, { headers: { range: "bytes=0-3" } })
    expect({ status: ranged.status, body: await ranged.text() }).toEqual({ status: 206, body: "User" })
  })

  test("the executable serves ranges only on identity GET without If-Range and revalidates each coding", async () => {
    const path = "/img/a.txt"
    const read = async (base: string, method: string, headers: Record<string, string>) => {
      const response = await fetch(base + path, { method, headers, decompress: false })
      const names = [
        "accept-ranges",
        "cache-control",
        "content-encoding",
        "content-length",
        "content-range",
        "content-type",
        "etag",
        "vary",
      ]
      return [
        response.status,
        ...names.map((name) => response.headers.get(name)),
        Buffer.from(await response.arrayBuffer()).toString("base64"),
      ]
    }
    for (const coding of ["identity", "gzip", "br", "zstd", "gzip;q=0", "identity"]) {
      const headers = { "accept-encoding": coding }
      const { etag, encoding } = await answer(origin, path, headers)
      for (const [method, extra] of [
        ["HEAD", { range: "bytes=0-4" }],
        ["GET", { "if-none-match": etag! }],
        ["GET", { range: "bytes=4999-" }],
        ["GET", { range: "bytes=1-4" }],
        ["GET", { range: "bytes=2-", "if-range": etag! }],
        ["GET", { "if-match": '"wrong"' }],
        ["GET", {}],
      ] as const) {
        const asked = { ...headers, ...extra }
        // Bun can apply Range itself to a whole disk file after the handler has chosen a 200.
        const whole = "range" in extra && (encoding !== null || "if-range" in extra || method === "HEAD")
        const expected = await read(referenceServer.origin, method, whole ? headers : asked)
        expect(await read(origin, method, asked)).toEqual(expected)
      }
    }
  })

  test("it loads no .env from the directory it runs in", async () => {
    expect(await (await fetch(`${origin}/api/env`)).json()).toEqual({ probe: null })
  })
})

describe("build.bytecode", () => {
  const app = { "app/pages/index.ts": `export default () => "x";` }

  test("the compile build carries bytecode: true unless the key is false, with an ESM format", async () => {
    const options = async (extra = "") =>
      compileBuildOptions((await createContext({ rootDir: (await make(app, extra)).root })).options, "entry.mjs")
    for (const extra of ["", `, build: { bytecode: true }`]) {
      const withBytecode = await options(extra)
      expect(withBytecode).toMatchObject({ bytecode: true, format: "esm", target: "bun" })
      expect(withBytecode.compile).toBeTruthy()
    }
    expect(await options(`, build: { bytecode: false }`)).not.toHaveProperty("bytecode")
  })

  test("only an explicit true fails on another preset, and false is accepted", async () => {
    for (const preset of ["bun", "node"]) {
      const failing = await createApp(
        app,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", build: { bytecode: true } }));`,
      )
      await expect(build(await createContext({ rootDir: failing.root }))).rejects.toThrow(
        "build.bytecode needs the bun-compile preset: Bun writes ESM bytecode only into a compiled executable",
      )
      for (const extra of ["", ", build: { bytecode: false }"]) {
        const ok = await createApp(
          app,
          `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}"${extra} }));`,
        )
        await build(await createContext({ rootDir: ok.root }))
      }
    }
  }, 120_000)

  test("a failed compile build with bytecode on fails with Bun's message and the hint, without a retry", async () => {
    const real = Bun.build.bind(Bun)
    const compiles: Bun.BuildConfig[] = []
    const spy = spyOn(Bun, "build").mockImplementation((config: Bun.BuildConfig) => {
      if (!config.compile) return real(config)
      compiles.push(config)
      return Promise.reject(new Error("bytecode refused"))
    })
    try {
      for (const extra of ["", `, build: { bytecode: true }`]) {
        compiles.length = 0
        const created = await make(app, extra)
        await expect(build(await createContext({ rootDir: created.root }))).rejects.toThrow(
          "bytecode refused; set build.bytecode to false to build the executable without bytecode",
        )
        expect(compiles).toHaveLength(1)
      }
      const off = await make(app, `, build: { bytecode: false }`)
      const failure = await build(await createContext({ rootDir: off.root })).catch((error: Error) => error)
      expect((failure as Error).message).toBe("bytecode refused")
    } finally {
      spy.mockRestore()
    }
  }, 120_000)

  test('a value that is not true, false or "aot" fails at load', async () => {
    for (const value of [`"yes"`, "1", "null"]) {
      const bad = await make(app, `, build: { bytecode: ${value} }`)
      await expect(createContext({ rootDir: bad.root })).rejects.toThrow(
        `build.bytecode must be true, false or "aot" (got ${value})`,
      )
    }
  })

  test('"aot" compiles ahead of time, without bytecode', async () => {
    const created = await make(app, `, build: { bytecode: "aot" }`)
    const options = compileBuildOptions((await createContext({ rootDir: created.root })).options, "entry.mjs")
    expect(options).not.toHaveProperty("bytecode")
    expect(options).toMatchObject({
      target: "bun",
      compile: { aot: true, autoloadDotenv: false, autoloadBunfig: false, autoloadTsconfig: false },
    })
    for (const extra of ["", `, build: { bytecode: true }`, `, build: { bytecode: false }`]) {
      const other = await createContext({ rootDir: (await make(app, extra)).root })
      expect(compileBuildOptions(other.options, "entry.mjs").compile).not.toHaveProperty("aot")
    }
  })

  test('"aot" fails on another preset', async () => {
    for (const preset of ["bun", "node"]) {
      const other = await createApp(
        app,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", build: { bytecode: "aot" } }));`,
      )
      await expect(build(await createContext({ rootDir: other.root }))).rejects.toThrow(
        'build.bytecode "aot" needs the bun-compile preset: Bun compiles ahead of time only into an executable',
      )
    }
  })

  test('"aot" takes a target of the build\'s own system, processor and libc only', () => {
    const linux = { platform: "linux", arch: "x64", isMusl: () => false }
    const alpine = { ...linux, isMusl: () => true }
    for (const target of [undefined, "bun-linux-x64", "bun-linux-x64-baseline"] as const)
      expect(aotTargetProblem(target, linux)).toBeUndefined()
    for (const target of ["bun-linux-x64", "bun-linux-x64-musl", "bun-linux-x64-baseline-musl"] as const)
      expect(aotTargetProblem(target, alpine)).toBeUndefined()
    expect(aotTargetProblem("bun-linux-x64-musl", linux)).toContain(
      'bunCompile.target "bun-linux-x64-musl" on linux-x64-glibc: Bun compiles ahead of time only for the platform the build runs on',
    )
    expect(
      aotTargetProblem("bun-darwin-aarch64", { platform: "darwin", arch: "arm64", isMusl: () => false }),
    ).toBeUndefined()
    expect(
      aotTargetProblem("bun-linux-arm64", { platform: "linux", arch: "arm64", isMusl: () => false }),
    ).toBeUndefined()
    expect(aotTargetProblem("bun-windows-x64", { platform: "win32", arch: "x64", isMusl: () => false })).toBeUndefined()
    expect(aotTargetProblem("bun-linux-arm64", linux)).toBe(
      'build.bytecode "aot" cannot build bunCompile.target "bun-linux-arm64" on linux-x64: Bun compiles ahead of time only for the platform the build runs on; build on that platform, or set build.bytecode to true',
    )
    expect(aotTargetProblem("bun-darwin-x64", linux)).toContain('"bun-darwin-x64" on linux-x64')
    expect(aotTargetProblem("bun-linux-x64", { platform: "win32", arch: "x64", isMusl: () => false })).toContain(
      "on windows-x64",
    )
  })

  test('"aot" with a target of another system fails before anything is built', async () => {
    const target = process.platform === "darwin" ? "bun-linux-x64" : "bun-darwin-arm64"
    const created = await make(app, `, build: { bytecode: "aot" }, bunCompile: { target: "${target}" }`)
    const context = await createContext({ rootDir: created.root })
    const spy = spyOn(Bun, "build")
    try {
      await expect(build(context)).rejects.toThrow(`build.bytecode "aot" cannot build bunCompile.target "${target}"`)
      expect(spy).not.toHaveBeenCalled()
    } finally {
      spy.mockRestore()
    }
  })

  test('a failed compile with "aot" names bytecode as the way out, without a retry', async () => {
    const real = Bun.build.bind(Bun)
    let compiles = 0
    const message = "TS100057: too large"
    const refusal = { level: "error", message, position: null, toString: () => `BuildMessage: ${message}` }
    const spy = spyOn(Bun, "build").mockImplementation((config: Bun.BuildConfig) => {
      if (!config.compile) return real(config)
      compiles++
      return Promise.resolve({ success: false, outputs: [], logs: [refusal] } as unknown as Bun.BuildOutput)
    })
    try {
      const created = await make(app, `, build: { bytecode: "aot" }`)
      const failure = (await build(await createContext({ rootDir: created.root })).catch(
        (error: unknown) => error,
      )) as Error
      expect(failure).toMatchObject({ code: "HAMUR_E1178" })
      expect(failure.message).toContain("TS100057: too large")
      expect(failure.message).toContain(
        "; set build.bytecode to true to build the executable with bytecode instead; see ",
      )
      expect(compiles).toBe(1)
    } finally {
      spy.mockRestore()
    }
  }, 120_000)

  test('the warnings of a compile with "aot" are printed as one', async () => {
    const real = Bun.build.bind(Bun)
    const logs = [
      { level: "warning", message: "TS100064: this import path isn't a constant", position: null },
      { level: "warning", message: "TS100080: this hooks the module loader", position: null },
    ]
    const spy = spyOn(Bun, "build").mockImplementation((config: Bun.BuildConfig) =>
      config.compile
        ? Promise.resolve({ success: true, outputs: [], logs } as unknown as Bun.BuildOutput)
        : real(config),
    )
    const warn = spyOn(console, "warn").mockImplementation(() => {})
    try {
      const printed = async (bytecode: string) => {
        warn.mockClear()
        const created = await make(app, `, build: { bytecode: ${bytecode} }`)
        await build(await createContext({ rootDir: created.root }))
        return compilerWarnings(warn.mock.calls)
      }
      const lines = await printed(`"aot"`)
      expect(lines).toHaveLength(1)
      expect(lines[0]).toContain(
        "Bun's ahead-of-time compiler warns about code that may fail when it runs:\nTS100064: this import path isn't a constant\nTS100080: this hooks the module loader\nRequest those routes from the executable before you deploy it, or set build.bytecode to true; see ",
      )
      expect(await printed("true")).toEqual([])
    } finally {
      warn.mockRestore()
      spy.mockRestore()
    }
  }, 120_000)

  test("a warning is shown with its place and the source around the column, read from the file", async () => {
    const created = await make(app)
    const path = join(created.root, "bundle.mjs")
    const missing = "TS100064: this import path isn't a constant"
    const wide = (letter: string, text: string) => `${letter.repeat(1000)}${text}${letter.repeat(1000)}`
    const lines = [
      wide("a", "import(name)"),
      `${"b".repeat(1500)}\u{1F600}${"b".repeat(158)}\u{1F600}${"b".repeat(300)}`,
      "short(line)",
    ]
    await writeFile(path, lines.join("\n"))
    const at = (
      line: number,
      column: number,
      message: string,
      lineText = "",
      level: BuildMessage["level"] = "warning",
    ) => ({
      level,
      message,
      position: { file: path, namespace: "file", line, column, length: 1, offset: 0, lineText },
    })
    try {
      expect(
        await aotWarnings(created.root, [
          at(1, 1001, missing),
          at(2, 1582, "TS100302: between halves"),
          at(3, 1, "TS100302: short", "short(line)"),
          at(1, 1, "TS100064: a report", "", "verbose"),
          at(9, 1, "TS100302: no such line"),
          { level: "warning", message: "no place", position: null },
        ]),
      ).toEqual([
        `bundle.mjs:1:1001: ${missing}\n  ${"a".repeat(80)}import(name)${"a".repeat(68)}`,
        `bundle.mjs:2:1582: TS100302: between halves\n  ${"b".repeat(158)}`,
        "bundle.mjs:3:1: TS100302: short\n  short(line)",
        "bundle.mjs:9:1: TS100302: no such line",
        "no place",
      ])
    } finally {
      await created.cleanup()
    }
  })

  test("the warnings of Hamur's own server code are left out, and an app's beside it are not", async () => {
    const created = await make(app)
    const path = join(created.root, "bundle.mjs")
    const missing = "TS100064: this import path isn't a constant"
    const own = {
      task: 'const specifier="cloudflare:workers";try{return(await import(specifier)).env}catch{return{}}',
      redis:
        'const specifier="cloudflare:sockets";if(kind==="node")return{connect:nodeConnect,env:processEnv};try{const{connect}=await import(specifier)',
      plain:
        'const specifier = "cloudflare:sockets"\n  if (kind === "node") return { connect: nodeConnect, env: processEnv }\n  try {\n    const { connect } = await import(specifier)',
    }
    const warningsAt = async (source: string, index: number, message = missing) => {
      await writeFile(path, source)
      const line = source.slice(0, index).split("\n").length
      const column = index - source.lastIndexOf("\n", index - 1)
      return aotWarnings(created.root, [
        {
          level: "warning",
          message,
          position: { file: path, namespace: "file", line, column, length: 1, offset: 0, lineText: "" },
        },
      ])
    }
    try {
      for (const code of Object.values(own)) {
        const source = `${"x".repeat(2000)};${code};${"y".repeat(2000)}`
        expect(await warningsAt(source, source.indexOf("import("))).toEqual([])
        expect(await warningsAt(source, source.indexOf("import(") + "import(".length)).toEqual([])
      }
      const beside = `${own.task};export const load=(name)=>import(name)`
      expect(await warningsAt(beside, beside.lastIndexOf("import("))).toHaveLength(1)
      const assets = 'TS100098: This reads "public-assets.json", but the executable has no file at that path'
      expect(await warningsAt("read()", 0, assets)).toEqual([])
      expect(await warningsAt("read()", 0, assets.replace("public-assets", "prices"))).toHaveLength(1)
    } finally {
      await created.cleanup()
    }
  })

  test("the executable built with the default bytecode answers /", async () => {
    const created = await make(FILES)
    await build(await createContext({ rootDir: created.root }))
    const port = freePort()
    const started = performance.now()
    const child = track(
      Bun.spawn([join(created.root, ".output", APP)], {
        cwd: created.root,
        env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
        stdout: "pipe",
        stderr: "pipe",
      }),
    )
    try {
      const deadline = performance.now() + 30_000
      for (;;) {
        if (child.exitCode !== null)
          throw new Error(`the executable exited with ${child.exitCode}:\n${await new Response(child.stderr).text()}`)
        if (
          await fetch(`http://127.0.0.1:${port}/`).then(
            () => true,
            () => false,
          )
        )
          break
        if (performance.now() > deadline) throw new Error("the executable did not answer within 30 s")
        await Bun.sleep(10)
      }
      console.log(
        `bun-compile: start to first response ${(performance.now() - started).toFixed(0)} ms with bytecode (information only)`,
      )
      const response = await fetch(`http://127.0.0.1:${port}/`)
      expect(response.status).toBe(200)
      expect(await response.text()).toContain("<h1>home</h1>")
    } finally {
      child.kill()
      await child.exited
      await created.cleanup()
    }
  }, 180_000)
})

describe("the default bytecode build", () => {
  const home = `export default () => "<h1>home</h1>";`
  const variants: Record<string, { files: Record<string, string>; extra: string }> = {
    "a tasks entry": {
      files: {
        "app/pages/index.ts": home,
        "server/tasks/ping.ts": `import { defineTask } from "hamur/server";\nexport default defineTask({ run: () => 1 });\n`,
      },
      extra: "",
    },
    "an import() of a route module": {
      files: {
        "app/pages/index.ts": home,
        "app/pages/about.ts": `export default () => "about";`,
        "/api/lazy": `export default async () => new Response((await import("../../app/pages/about.ts")).default())`,
      },
      extra: "",
    },
  }

  for (const [name, { files, extra }] of Object.entries(variants)) {
    test(`${name}: the executable copied alone answers /`, async () => {
      const created = await make(files, extra)
      const alone = await mkdtemp(join(tmpdir(), "hamur-bytecode-"))
      await build(await createContext({ rootDir: created.root }))
      await copyFile(join(created.root, ".output", APP), join(alone, APP))
      const port = freePort()
      const child = track(
        Bun.spawn([join(alone, APP)], {
          cwd: alone,
          env: { ...process.env, PORT: String(port), HOST: "127.0.0.1" },
          stdout: "pipe",
          stderr: "pipe",
        }),
      )
      try {
        const deadline = performance.now() + 30_000
        for (;;) {
          if (child.exitCode !== null)
            throw new Error(`the executable exited with ${child.exitCode}:\n${await new Response(child.stderr).text()}`)
          if (
            await fetch(`http://127.0.0.1:${port}/`).then(
              () => true,
              () => false,
            )
          )
            break
          if (performance.now() > deadline) throw new Error("the executable did not answer within 30 s")
          await Bun.sleep(10)
        }
        const response = await fetch(`http://127.0.0.1:${port}/`)
        expect(response.status).toBe(200)
        expect(await response.text()).toContain("<h1>home</h1>")
        if (name.includes("import()"))
          expect(await (await fetch(`http://127.0.0.1:${port}/api/lazy`)).text()).toBe("about")
      } finally {
        child.kill()
        await child.exited
        await rm(alone, { recursive: true, force: true })
        await created.cleanup()
      }
    }, 180_000)
  }
})

describe("bunCompile", () => {
  test("the executable is named app, with .exe for a Windows target or on Windows", () => {
    const own = process.platform === "win32" ? "app.exe" : "app"
    expect(executableName({ name: "app" })).toBe(own)
    expect(executableName({})).toBe(own)
    expect(executableName({ name: "site", target: "bun-linux-x64" })).toBe("site")
    expect(executableName({ name: "site", target: "bun-windows-x64" })).toBe("site.exe")
    expect(executableName({ name: "site.exe", target: "bun-windows-x64-baseline" })).toBe("site.exe")
  })

  test("target and name are checked at load", async () => {
    const bad = await make(
      { "app/pages/index.ts": `export default () => "x";` },
      `, bunCompile: { target: "bun-linux", name: "a/b", extra: 1 }`,
    )
    await expect(createContext({ rootDir: bad.root })).rejects.toThrow(
      'Invalid config (hamur.config.ts):\n  bunCompile.extra is not an option\n  bunCompile.target "bun-linux" is not a Bun compile target\n  bunCompile.name must be a file name without "/" or "\\" (got "a/b")',
    )
    const notObject = await make({ "app/pages/index.ts": `export default () => "x";` }, `, bunCompile: true`)
    await expect(createContext({ rootDir: notObject.root })).rejects.toThrow("bunCompile must be an object (got true)")
  })

  test("every Bun.Build.CompileTarget form is accepted and a libc after darwin is not", async () => {
    const targets: Bun.Build.CompileTarget[] = [
      "bun-linux-x64",
      "bun-linux-arm64-musl",
      "bun-linux-x64-baseline",
      "bun-linux-x64-modern-glibc",
      "bun-darwin-aarch64",
      "bun-darwin-x64-modern",
      "bun-windows-x64",
      "bun-windows-x64-baseline",
    ]
    for (const target of targets) {
      const app = await make(
        { "app/pages/index.ts": `export default () => "x";` },
        `, bunCompile: { target: "${target}" }`,
      )
      expect((await createContext({ rootDir: app.root })).options.bunCompile.target).toBe(target)
    }
    const bad = await make(
      { "app/pages/index.ts": `export default () => "x";` },
      `, bunCompile: { target: "bun-darwin-x64-musl" }`,
    )
    await expect(createContext({ rootDir: bad.root })).rejects.toThrow(
      'bunCompile.target "bun-darwin-x64-musl" is not a Bun compile target',
    )
  })

  test("build.external fails with the package named", async () => {
    const app = await make(
      { "app/pages/index.ts": `export default () => "x";` },
      `, build: { external: ["pg-native"] }`,
    )
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      'build.external "pg-native" cannot run in a bun-compile executable: it is not embedded',
    )
  })

  test("a name that collides with a file of .output/ fails the build", async () => {
    const app = await make(
      { "app/pages/index.ts": `export default () => "x";` },
      `, bunCompile: { name: "public", target: "bun-linux-x64" }`,
    )
    await expect(build(await createContext({ rootDir: app.root }))).rejects.toThrow(
      'bunCompile.name "public" is a file Hamur writes into .output/; choose another name',
    )
  })
})

test("bun-compile runs the features bun runs", () => {
  expect(resolveFeatures(getPreset("bun-compile"))).toEqual(resolveFeatures(getPreset("bun")))
  expect(resolveFeatures(getPreset("netlify")).websockets).toBe("unsupported")
})

/** The `__hamurServeOptions` line of the server entry, which a debug build writes under `.hamur/virtual`. */
async function serveOptions(root: string): Promise<string> {
  const dir = join(root, ".hamur/virtual")
  for await (const name of new Bun.Glob("**/*").scan({ cwd: dir })) {
    const text = await Bun.file(join(dir, name)).text()
    const line = text.split("\n").find((candidate) => candidate.includes("const __hamurServeOptions"))
    if (line) return line
  }
  throw new Error("no server entry under .hamur/virtual")
}

describe("the entry options of server.http2 and server.http3", () => {
  test("the bun-compile entry carries each flag that is true", async () => {
    const app = await make(
      { "app/pages/index.ts": `export default () => "<h1>home</h1>";` },
      `, server: { http2: true, http3: true, https: { key: "k", cert: "c" } }`,
    )
    try {
      await build(await createContext({ rootDir: app.root, debug: true }))
      const line = await serveOptions(app.root)
      expect(line).toContain("http2: true")
      expect(line).toContain("http3: true")
    } finally {
      await app.cleanup()
    }
  }, 120_000)
})
