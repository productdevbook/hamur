import { afterAll, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { copyFile, mkdtemp, readdir, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, freePort, serveOutput, type ServedOutput, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { compileBuildOptions, executableName } from "./bun-compile-output.ts"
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

  test("a value that is not a boolean fails at load", async () => {
    const bad = await make(app, `, build: { bytecode: "yes" }`)
    await expect(createContext({ rootDir: bad.root })).rejects.toThrow('build.bytecode must be a boolean (got "yes")')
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
