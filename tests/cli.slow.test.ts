import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { chmod, cp, mkdir, mkdtemp, readdir, realpath, rm, stat, symlink, writeFile } from "node:fs/promises"
import { networkInterfaces, tmpdir } from "node:os"
import { join, relative, resolve } from "node:path"
import { pathToFileURL } from "node:url"
import { archiveOutput, tarFiles } from "../packages/hamur/src/cli/archive.ts"
import { failureText } from "../packages/hamur/src/cli/output.ts"
import { createDevCertificate } from "../packages/hamur/src/dev/cert.ts"
import pkg from "../packages/hamur/package.json" with { type: "json" }
import {
  buildFixture,
  copyFixture,
  createApp,
  linkPackages,
  serveOutput,
  type Fixture,
  type FakeApp,
} from "./utils/app.ts"
import { linkTooling } from "./utils/starter.ts"
import { link } from "./utils/links.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"
import { fakeBin, withPath } from "./utils/fake-bin.ts"
import { posix } from "./utils/paths.ts"
import { withUse } from "./utils/config.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const bin = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("basic-react")
})

afterAll(() => fixture.close())

test("hamur build prints a table of file, size and gzip size", async () => {
  const proc = Bun.spawn([process.execPath, bin, "build", fixture.root], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited])
  expect(code).toBe(0)
  const lines = stdout.split("\n")
  expect(lines[0]).toMatch(/^File\s+Size\s+Gzip$/)
  expect(stdout).toMatch(/^server\/index\.mjs\s+[\d.]+ (B|kB|MB)\s+-$/m)
  expect(stdout).toMatch(/^public\/_hamur\/\S+\.js\s+[\d.]+ (B|kB|MB)\s+[\d.]+ (B|kB|MB)$/m)
  const manifest = JSON.parse(await Bun.file(join(fixture.root, ".output/server/manifest.json")).text()) as {
    entry: string
  }
  expect(stdout).toMatch(new RegExp(`^public${manifest.entry}\\s`, "m"))
})

test("hamur build of basic-react writes a .output whose server answers / with 200", async () => {
  const result = await hamur(["build", fixture.root])
  expect(result.code, result.stderr).toBe(0)
  const served = await serveOutput(fixture.root, "bun")
  try {
    const response = await fetch(`${served.origin}/`, { headers: { accept: "text/html" } })
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("<h1>Home</h1>")
  } finally {
    await served.stop()
  }
})

test("hamur build --cpu-prof leaves a .cpuprofile in .hamur/profiles/ and prints its path; --cpu-prof-md adds a .md", async () => {
  const profiles = join(fixture.root, ".hamur/profiles")
  await rm(profiles, { recursive: true, force: true })
  const proc = Bun.spawn([process.execPath, bin, "build", fixture.root, "--cpu-prof"], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  expect(code, stderr).toBe(0)
  const written = (await readdir(profiles)).filter((name) => name.endsWith(".cpuprofile"))
  expect(written.length).toBeGreaterThanOrEqual(1)
  for (const name of written) expect(stdout + stderr).toContain("[hamur] Profile written: .hamur/profiles/" + name)
  expect(JSON.parse(await Bun.file(join(profiles, written[0]!)).text())).toHaveProperty("nodes")

  const md = Bun.spawn([process.execPath, bin, "build", fixture.root, "--cpu-prof-md"], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [mdOut, mdErr, mdCode] = await Promise.all([
    new Response(md.stdout).text(),
    new Response(md.stderr).text(),
    md.exited,
  ])
  expect(mdCode, mdErr).toBe(0)
  const added = (await readdir(profiles)).filter((name) => !written.includes(name))
  expect(added.some((name) => name.endsWith(".cpuprofile"))).toBe(true)
  expect(added.some((name) => name.endsWith(".md"))).toBe(true)
  for (const name of added) expect(mdOut + mdErr).toContain("[hamur] Profile written: .hamur/profiles/" + name)
}, 120_000)

test.skipIf(process.platform === "win32")(
  "hamur dev --cpu-prof also profiles the runner, which runs the server build (skipped on Windows: a SIGTERM ends the process at once)",
  async () => {
    const profiles = join(fixture.root, ".hamur/profiles")
    await rm(profiles, { recursive: true, force: true })
    const proc = Bun.spawn(
      [process.execPath, bin, "dev", fixture.root, "--port", "0", "--host", "127.0.0.1", "--cpu-prof"],
      { cwd: fixture.root, env: cliEnv({ NO_COLOR: "1" }), stdin: "ignore", stdout: "pipe", stderr: "pipe" },
    )
    let output = ""
    const decoder = new TextDecoder()
    const drained = [proc.stdout, proc.stderr].map(async (stream) => {
      for await (const chunk of stream) output += decoder.decode(chunk, { stream: true })
    })
    const end = Date.now() + 60_000
    while (!output.includes("Local:")) {
      if (Date.now() > end || proc.exitCode !== null) {
        proc.kill("SIGKILL")
        throw new Error(`the dev server did not start\n${output}`)
      }
      await Bun.sleep(100)
    }
    proc.kill("SIGTERM")
    expect(await proc.exited, output).toBe(0)
    await Promise.all(drained)
    const written = (await readdir(profiles)).filter((name) => name.endsWith(".cpuprofile"))
    for (const name of written) expect(output).toContain("[hamur] Profile written: .hamur/profiles/" + name)
    const urls = await Promise.all(
      written.map(async (name) => {
        const profile = JSON.parse(await Bun.file(join(profiles, name)).text()) as {
          nodes: { callFrame: { url: string } }[]
        }
        return profile.nodes.map((node) => node.callFrame.url)
      }),
    )
    expect(urls.some((list) => list.some((url) => url.endsWith("/src/dev/runner.ts")))).toBe(true)
  },
  120_000,
)

test("hamur preview serves the built output and /_hamur assets", async () => {
  const proc = Bun.spawn([process.execPath, bin, "preview", fixture.root, "--port", "0", "--host", "127.0.0.1"], {
    env: cliEnv(),
    stdout: "pipe",
    stderr: "pipe",
  })
  try {
    const reader = proc.stdout.getReader()
    let output = ""
    while (!/http:\/\/\S+\/\n/.test(output)) {
      const chunk = await reader.read()
      if (chunk.done) throw new Error(`preview exited: ${output}${await new Response(proc.stderr).text()}`)
      output += new TextDecoder().decode(chunk.value)
    }
    const url = output.match(/http:\/\/\S+\//)![0]
    const home = await fetch(url)
    expect(home.status).toBe(200)
    const html = await home.text()
    expect(html).toContain("<h1>Home</h1>")
    const entry = html.match(/src="(\/_hamur\/[0-9a-f]{16}\.js)"/)![1]!
    expect((await fetch(new URL(entry, url))).status).toBe(200)
  } finally {
    await stopProcess(proc)
  }
})

test("hamur preview without a build fails with a hint", async () => {
  const empty = await mkdtemp(join(tmpdir(), "hamur-preview-empty-"))
  try {
    await Bun.write(
      join(empty, "hamur.config.ts"),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react" }));`,
    )
    const proc = Bun.spawn([process.execPath, bin, "preview", empty], { env: cliEnv(), stdout: "pipe", stderr: "pipe" })
    const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited])
    expect(code).toBe(1)
    expect(stderr).toContain("Run `hamur build` first")
  } finally {
    await rm(empty, { recursive: true })
  }
})

/** An app whose `.output` looks built for `preset`: a static `index.html`, or a server entry that serves on `PORT`/`HOST`. */
async function previewApp(preset: "static" | "bun"): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `hamur-preview-${preset}-`))
  await writeFile(
    join(root, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: ${JSON.stringify(preset)} }));\n`,
  )
  await mkdir(join(root, ".output/public"), { recursive: true })
  await mkdir(join(root, ".output/server"), { recursive: true })
  await writeFile(join(root, ".output/public/index.html"), "<h1>static</h1>")
  await writeFile(
    join(root, ".output/server/index.mjs"),
    `Bun.serve({ port: Number(process.env.PORT), hostname: process.env.HOST, fetch: () => new Response("bun") });\n`,
  )
  await linkPackages(root)
  return root
}

for (const preset of ["static", "bun"] as const) {
  test(`hamur preview --port <busy> is a one-line error for the ${preset} preset`, async () => {
    const root = await previewApp(preset)
    const held = Bun.serve({ port: 0, fetch: () => new Response() })
    try {
      const proc = Bun.spawn([process.execPath, bin, "preview", root, "--port", String(held.port)], {
        env: process.env,
        stdout: "pipe",
        stderr: "pipe",
      })
      const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited])
      expect(code).toBe(1)
      expect(stderr).toBe(`error: Port ${held.port} is in use; pick another with --port\n`)
    } finally {
      await held.stop(true)
      await rm(root, { recursive: true, force: true })
    }
  })

  test(`hamur preview --host (bare) listens on every interface for the ${preset} preset`, async () => {
    const root = await previewApp(preset)
    const proc = Bun.spawn([process.execPath, bin, "preview", root, "--port", "0", "--host"], {
      env: cliEnv(),
      stdout: "pipe",
      stderr: "pipe",
    })
    try {
      let output = ""
      void (async () => {
        for await (const chunk of proc.stdout) output += new TextDecoder().decode(chunk)
      })()
      const addresses = Object.values(networkInterfaces())
        .flat()
        .filter((address) => address?.family === "IPv4" && !address.internal)
      const end = Date.now() + 20_000
      while (
        Date.now() < end &&
        output.split("Network:").length - 1 < addresses.length + (output.includes("Local:") ? 0 : 1)
      )
        await Bun.sleep(50)
      const port = output.match(/➜ Local: http:\/\/localhost:(\d+)\//)?.[1]
      expect(port).toBeString()
      expect((await fetch(`http://127.0.0.1:${port}/`)).status).toBe(200)
      for (const address of addresses) expect(output).toContain(`➜ Network: http://${address!.address}:${port}/`)
    } finally {
      await stopProcess(proc)
      await rm(root, { recursive: true, force: true })
    }
  })
}

/** Spawns `hamur preview` and resolves with its output once `ready` matches it; `stop` kills it. */
async function previewOutput(args: string[], env: Record<string, string>, ready: RegExp) {
  const proc = Bun.spawn([process.execPath, bin, "preview", ...args], {
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1", ...env },
  })
  let output = ""
  void (async () => {
    for await (const chunk of proc.stdout) output += new TextDecoder().decode(chunk)
  })()
  const end = Date.now() + 20_000
  while (Date.now() < end && !ready.test(output) && proc.exitCode === null) await Bun.sleep(25)
  if (!ready.test(output))
    throw new Error("preview did not print " + ready + ": " + output + (await new Response(proc.stderr).text()))
  return { output: () => output, stop: async () => (proc.kill(), await proc.exited) }
}

describe("hamur preview --open and HTTPS", () => {
  test("--open opens the Local: URL once, and --open=/docs adds the path", async () => {
    const root = await previewApp("bun")
    const bins = await mkdtemp(join(tmpdir(), "hamur-preview-browser-"))
    try {
      const record = join(bins, "record.txt")
      const script = await fakeBin(
        bins,
        "browser",
        `import { appendFileSync } from "node:fs";\nappendFileSync(${JSON.stringify(record)}, process.argv[2] + "\\n");\n`,
      )
      for (const [flag, path] of [
        ["--open", "/"],
        ["--open=/docs", "/docs"],
      ] as const) {
        await rm(record, { force: true })
        const run = await previewOutput(
          [root, "--port", "0", "--host", "127.0.0.1", flag],
          { BROWSER: script },
          /Local: \S+\n/,
        )
        try {
          for (let i = 0; i < 100 && !(await Bun.file(record).exists()); i++) await Bun.sleep(50)
          await Bun.sleep(200)
          const local = run.output().match(/Local: (\S+)\n/)![1]!
          expect(await Bun.file(record).text()).toBe(local.replace(/\/$/, "") + path + "\n")
        } finally {
          await run.stop()
        }
      }
    } finally {
      await rm(bins, { recursive: true, force: true })
      await rm(root, { recursive: true, force: true })
    }
  })

  test("--open rejects a path without a leading slash", async () => {
    const proc = Bun.spawn([process.execPath, bin, "preview", fixture.root, "--open=docs"], {
      env: cliEnv(),
      stdout: "pipe",
      stderr: "pipe",
    })
    const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited])
    expect(code).toBe(2)
    expect(stderr).toContain('--open must be a path starting with "/" (got "docs")')
  })

  async function httpsApp(preset: "static" | "bun" | "node", https: string): Promise<string> {
    const root = await mkdtemp(join(tmpdir(), "hamur-preview-https-" + preset + "-"))
    await writeFile(
      join(root, "hamur.config.ts"),
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "html", preset: ' +
        JSON.stringify(preset) +
        ", devServer: { https: " +
        https +
        " } }));\n",
    )
    await mkdir(join(root, ".output/public"), { recursive: true })
    await mkdir(join(root, ".output/server"), { recursive: true })
    await writeFile(join(root, ".output/public/index.html"), "<h1>static</h1>")
    const tls =
      "process.env.HAMUR_SSL_CERT ? { tls: { key: Bun.file(process.env.HAMUR_SSL_KEY), cert: Bun.file(process.env.HAMUR_SSL_CERT) } } : {}"
    const entry =
      preset === "node"
        ? 'import { createServer } from "node:http";\ncreateServer((request, response) => response.end("node")).listen(Number(process.env.PORT), process.env.HOST);\n'
        : 'Bun.serve({ port: Number(process.env.PORT), hostname: process.env.HOST, fetch: () => new Response("bun"), ...' +
          tls +
          " });\n"
    await writeFile(join(root, ".output/server/index.mjs"), entry)
    await linkPackages(root)
    return root
  }

  for (const preset of ["static", "bun"] as const) {
    test("the " + preset + " preset preview answers over TLS with { key, cert } PEM text", async () => {
      const { key, cert } = await createDevCertificate(["localhost", "127.0.0.1"], new Date())
      const root = await httpsApp(preset, "{ key: " + JSON.stringify(key) + ", cert: " + JSON.stringify(cert) + " }")
      let run: Awaited<ReturnType<typeof previewOutput>> | undefined
      try {
        run = await previewOutput([root, "--port", "0", "--host", "127.0.0.1"], {}, /Local: https:\/\/\S+\n/)
        const url = run.output().match(/Local: (https:\/\/\S+)\n/)![1]!
        const response = await fetch(url, { tls: { ca: cert } })
        expect(response.status).toBe(200)
        expect(await response.text()).toContain(preset === "static" ? "static" : "bun")
      } finally {
        await run?.stop()
        await rm(root, { recursive: true, force: true })
      }
    })
  }

  test("devServer.https: true serves the dev certificate and prints how to trust it", async () => {
    const root = await httpsApp("bun", "true")
    let run: Awaited<ReturnType<typeof previewOutput>> | undefined
    try {
      run = await previewOutput([root, "--port", "0", "--host", "127.0.0.1"], {}, /Local: https:\/\/\S+\n/)
      expect(run.output()).toContain("HTTPS with a self-signed certificate; the browser warns until you trust ")
      const url = run.output().match(/Local: (https:\/\/\S+)\n/)![1]!
      const ca = await Bun.file(join(root, ".hamur/dev/cert/cert.pem")).text()
      expect((await fetch(url, { tls: { ca } })).status).toBe(200)
    } finally {
      await run?.stop()
      await rm(root, { recursive: true, force: true })
    }
  })

  test("the node preset prints that it serves HTTP and serves HTTP", async () => {
    const root = await httpsApp("node", "true")
    let run: Awaited<ReturnType<typeof previewOutput>> | undefined
    try {
      run = await previewOutput([root, "--port", "0", "--host", "127.0.0.1"], {}, /Local: http:\/\/\S+\n/)
      expect(run.output()).toContain("The node preset serves HTTP; TLS belongs to the proxy in front of it")
      expect(await (await fetch(run.output().match(/Local: (http:\/\/\S+)\n/)![1]!)).text()).toBe("node")
    } finally {
      await run?.stop()
      await rm(root, { recursive: true, force: true })
    }
  })
})

test("hamur build --archive writes <outputDir>.tar.gz with the files under .output/", async () => {
  const run = await buildFixture("basic-react")
  try {
    const out = join(run.root, ".output")
    const proc = Bun.spawn([process.execPath, bin, "build", run.root, "--archive"], {
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1" },
    })
    const [stdout, code] = await Promise.all([new Response(proc.stdout).text(), proc.exited])
    expect(code).toBe(0)
    expect(stdout).toMatch(/^Archived \.output → \.output\.tar\.gz \([\d.]+ (B|kB|MB)\)$/m)
    const archive = await Bun.file(join(run.root, ".output.tar.gz")).bytes()
    expect(archive[0]).toBe(0x1f)
    const listed = [...(await new Bun.Archive(archive).files()).keys()].sort()
    const onDisk = (await readdir(out, { recursive: true, withFileTypes: true }))
      .filter((entry) => entry.isFile())
      .map((entry) => posix(relative(out, join(entry.parentPath, entry.name))))
      .sort()
    expect(listed).toEqual(onDisk)
  } finally {
    await run.close()
  }
})

test.skipIf(process.platform === "win32")(
  "the archive keeps file modes and long paths (skipped on Windows: POSIX file modes)",
  async () => {
    const dir = await mkdtemp(join(tmpdir(), "hamur-archive-mode-"))
    const extracted = join(dir, "extracted")
    try {
      const out = join(dir, "out")
      await mkdir(join(out, "server"), { recursive: true })
      await writeFile(join(out, "server/run.sh"), "#!/bin/sh\n")
      await chmod(join(out, "server/run.sh"), 0o755)
      await writeFile(join(out, "hamur.json"), "{}")
      await writeFile(join(out, "a".repeat(120) + ".txt"), "long")
      const { file } = await archiveOutput(out)
      expect(file).toBe(out + ".tar.gz")
      const archive = await Bun.file(file).bytes()
      expect([...(await new Bun.Archive(archive).files()).keys()].sort()).toEqual([
        "a".repeat(120) + ".txt",
        "hamur.json",
        "server/run.sh",
      ])
      await new Bun.Archive(archive).extract(extracted)
      expect((await stat(join(extracted, "server/run.sh"))).mode & 0o777).toBe(0o755)
    } finally {
      await rm(dir, { recursive: true, force: true })
    }
  },
)

test("hamur build --archive with --watch is an error", async () => {
  const result = await hamur(["build", fixture.root, "--archive", "--watch"])
  expect(result.code).toBe(2)
  expect(result.stderr).toBe(`${failureText("HAMUR_E0075", "--archive cannot be combined with --watch")}\n`)
})

describe("hamur preview --from", () => {
  let scratch: string
  let root: string
  beforeAll(async () => {
    scratch = await mkdtemp(join(tmpdir(), "hamur-from-"))
    root = await previewApp("static")
  })
  afterAll(async () => {
    await rm(scratch, { recursive: true, force: true })
    await rm(root, { recursive: true, force: true })
  })

  const env = (tmp: string) =>
    ({ ...process.env, TMPDIR: tmp, TEMP: tmp, TMP: tmp, NO_COLOR: "1" }) as Record<string, string>

  async function archiveOf(name: string, files: { path: string; mode: number; bytes: Uint8Array }[]): Promise<string> {
    const file = join(scratch, name)
    await Bun.write(file, Bun.gzipSync(tarFiles(files)))
    return file
  }

  async function fromArchive(stopped: (tmp: string) => Promise<void>): Promise<void> {
    const tmp = await mkdtemp(join(scratch, "tmp-"))
    const text = (value: string) => new TextEncoder().encode(value)
    const file = await archiveOf("good.tar.gz", [
      { path: "hamur.json", mode: 0o644, bytes: text(JSON.stringify({ preset: "static" })) },
      { path: "public/index.html", mode: 0o644, bytes: text("<h1>from archive</h1>") },
    ])
    const proc = Bun.spawn(
      [process.execPath, bin, "preview", root, "--from", file, "--port", "0", "--host", "127.0.0.1"],
      { stdout: "pipe", stderr: "pipe", env: env(tmp) },
    )
    try {
      const reader = proc.stdout.getReader()
      let output = ""
      while (!/http:\/\/\S+\/\n/.test(output)) {
        const chunk = await reader.read()
        if (chunk.done) throw new Error(`preview exited: ${output}${await new Response(proc.stderr).text()}`)
        output += new TextDecoder().decode(chunk.value)
      }
      const response = await fetch(output.match(/http:\/\/\S+\//)![0])
      expect(response.status).toBe(200)
      expect(await response.text()).toContain("from archive")
      expect((await readdir(tmp)).filter((name) => name.startsWith("hamur-preview-"))).toHaveLength(1)
      await stopProcess(proc)
      await stopped(tmp)
    } finally {
      await stopProcess(proc)
    }
  }

  test("answers 200 on / from one temporary folder", () => fromArchive(async () => {}))

  test.skipIf(process.platform === "win32")(
    "removes its temporary folder after SIGTERM (skipped on Windows: a SIGTERM ends the process at once)",
    () => fromArchive(async (tmp) => expect(await readdir(tmp)).toEqual([])),
  )

  test("an unsafe path fails with the archive's name and writes nothing", async () => {
    const tmp = await mkdtemp(join(scratch, "tmp-"))
    const file = await archiveOf("unsafe.tar.gz", [
      { path: "hamur.json", mode: 0o644, bytes: new TextEncoder().encode("{}") },
      { path: "../x", mode: 0o644, bytes: new TextEncoder().encode("x") },
    ])
    const proc = Bun.spawn([process.execPath, bin, "preview", root, "--from", file], {
      stdout: "pipe",
      stderr: "pipe",
      env: env(tmp),
    })
    const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited])
    expect(code).toBe(1)
    expect(stderr).toBe(`${failureText("HAMUR_E0094", `Archive "${file}" has an unsafe path "../x"`)}\n`)
    expect(await readdir(tmp)).toEqual([])
  })

  test("a missing archive and an archive without hamur.json fail", async () => {
    const tmp = await mkdtemp(join(scratch, "tmp-"))
    const missing = join(scratch, "missing.tar.gz")
    const absent = await hamur(["preview", root, "--from", missing])
    expect(absent.code).toBe(1)
    expect(absent.stderr).toBe(`${failureText("HAMUR_E0099", `Archive not found: ${missing}`)}\n`)
    const file = await archiveOf("bare.tar.gz", [
      { path: "public/index.html", mode: 0o644, bytes: new TextEncoder().encode("x") },
    ])
    const proc = Bun.spawn([process.execPath, bin, "preview", root, "--from", file], {
      stdout: "pipe",
      stderr: "pipe",
      env: env(tmp),
    })
    const [stderr, code] = await Promise.all([new Response(proc.stderr).text(), proc.exited])
    expect(code).toBe(1)
    expect(stderr).toBe(`${failureText("HAMUR_E0100", `Archive "${file}" has no hamur.json at its root`)}\n`)
    expect(await readdir(tmp)).toEqual([])
  })
})

const apps: FakeApp[] = []
afterAll(() => Promise.all(apps.map((app) => app.cleanup())))

/** A package manager that records its working directory and arguments in `FAKE_LOG`. */
const FAKE_INSTALL = `import { appendFileSync, mkdirSync, realpathSync, writeFileSync } from "node:fs";
appendFileSync(process.env.FAKE_LOG, realpathSync(process.cwd()) + " " + process.argv.slice(2).join(" ") + "\\n");
if (process.env.FAKE_TYPES) {
  mkdirSync(".hamur", { recursive: true });
  writeFileSync(".hamur/tsconfig.json", "{}");
}
process.exitCode = Number(process.env.FAKE_EXIT ?? 0);
`

function cleanEnv(): Record<string, string> {
  const { NODE_ENV: _node, SITE: _site, ...env } = process.env
  return { ...env, NO_COLOR: "1" } as Record<string, string>
}

async function hamur(
  args: string[],
  options: { cwd?: string; env?: Record<string, string | undefined>; timeout?: number } = {},
) {
  const proc = Bun.spawn([process.execPath, bin, ...args], {
    cwd: options.cwd,
    env: options.env ?? cleanEnv(),
    stdout: "pipe",
    stderr: "pipe",
  })
  const timer = setTimeout(() => proc.kill("SIGKILL"), options.timeout ?? 60_000)
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  clearTimeout(timer)
  return { stdout, stderr, code }
}

async function fakeApp(files: Record<string, string>, config?: string): Promise<FakeApp> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "<h1>home</h1>";`, ...files }, config)
  apps.push(app)
  return app
}

test("hamur generate exits when a server plugin keeps a timer open, and its piped output ends with Built", async () => {
  const app = await fakeApp(
    { "plugin tick": `export default () => { setInterval(() => {}, 1000); };` },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", prerender: { routes: ["/"] } }));`,
  )
  const result = await hamur(["generate", app.root], { cwd: app.root, timeout: 30_000 })
  expect(result.code, result.stdout + result.stderr).toBe(0)
  expect(result.stdout.trimEnd().split("\n").at(-1)).toBe(`Built ${join(realpathSync(app.root), ".output")}`)
}, 40_000)

test("build --docker writes Dockerfile and .dockerignore once", async () => {
  const app = await fakeApp({})
  const first = await hamur(["build", app.root, "--preset", "node", "--docker"], { cwd: app.root, timeout: 30_000 })
  expect(first.code, first.stdout + first.stderr).toBe(0)
  expect(first.stdout).toContain("Wrote Dockerfile")
  expect(await Bun.file(join(app.root, "Dockerfile")).text()).toContain("FROM node:26-slim")
  expect(await Bun.file(join(app.root, ".dockerignore")).text()).toContain(".env*")
  await Bun.write(join(app.root, "Dockerfile"), "FROM scratch\n")
  const second = await hamur(["build", app.root, "--preset", "node", "--docker"], { cwd: app.root, timeout: 30_000 })
  expect(second.code, second.stdout + second.stderr).toBe(0)
  expect(second.stdout).toContain("Dockerfile exists; left as is")
  expect(second.stdout).toContain(".dockerignore exists; left as is")
  expect(await Bun.file(join(app.root, "Dockerfile")).text()).toBe("FROM scratch\n")
}, 70_000)

test("a host that runs only an older Node is refused, and --docker still builds for it, since the image brings its own", async () => {
  const app = await fakeApp({})
  const refused = await hamur(["build", app.root, "--preset", "koyeb"], { cwd: app.root, timeout: 30_000 })
  expect(refused.code).toBe(1)
  expect(refused.stderr).toContain('HAMUR_E2489 The "koyeb" preset is refused: Koyeb offers no stable Node 26')
  expect(await Bun.file(join(app.root, ".output/hamur.json")).exists()).toBe(false)
  const image = await hamur(["build", app.root, "--preset", "koyeb", "--docker"], { cwd: app.root, timeout: 30_000 })
  expect(image.code, image.stdout + image.stderr).toBe(0)
  expect(await Bun.file(join(app.root, "Dockerfile")).text()).toContain("FROM node:26-slim")
}, 70_000)

test("build --docker exposes the UDP port when HAMUR_HTTP3 is set at build time and not when it is 0", async () => {
  const env = (http3: string) =>
    cliEnv({ NODE_ENV: undefined, NO_COLOR: "1", HAMUR_HTTP3: http3, HAMUR_SSL_KEY: "key", HAMUR_SSL_CERT: "cert" })
  const on = await fakeApp({})
  const built = await hamur(["build", on.root, "--preset", "bun", "--docker"], {
    cwd: on.root,
    env: env("1"),
    timeout: 30_000,
  })
  expect(built.code, built.stdout + built.stderr).toBe(0)
  expect(await Bun.file(join(on.root, "Dockerfile")).text()).toContain("EXPOSE 3000\nEXPOSE 3000/udp\n")
  const off = await fakeApp({})
  const plain = await hamur(["build", off.root, "--preset", "bun", "--docker"], {
    cwd: off.root,
    env: env("0"),
    timeout: 30_000,
  })
  expect(plain.code, plain.stdout + plain.stderr).toBe(0)
  expect(await Bun.file(join(off.root, "Dockerfile")).text()).not.toContain("/udp")
}, 70_000)

test("build --docker probes over https when the config sets server.https, and by the container's environment when not", async () => {
  const secure = await fakeApp(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", server: { https: { key: "key.pem", cert: "cert.pem" } } }));`,
  )
  const built = await hamur(["build", secure.root, "--preset", "node", "--docker"], {
    cwd: secure.root,
    timeout: 30_000,
  })
  expect(built.code, built.stdout + built.stderr).toBe(0)
  const text = await Bun.file(join(secure.root, "Dockerfile")).text()
  expect(text).toContain("const t=true;")
  expect(text).not.toContain("HAMUR_SSL")
  const plain = await fakeApp({})
  const other = await hamur(["build", plain.root, "--preset", "node", "--docker"], { cwd: plain.root, timeout: 30_000 })
  expect(other.code, other.stdout + other.stderr).toBe(0)
  expect(await Bun.file(join(plain.root, "Dockerfile")).text()).toContain("const t=process.env.HAMUR_SSL_KEY&&")
}, 70_000)

test("build --docker fails before the build on another preset", async () => {
  const app = await fakeApp({})
  const result = await hamur(["build", app.root, "--preset", "static", "--docker"], { cwd: app.root })
  expect(result.code).toBe(1)
  expect(result.stderr).toContain("--docker needs the bun or node preset")
  expect(await Bun.file(join(app.root, ".output/hamur.json")).exists()).toBe(false)
  expect(await Bun.file(join(app.root, "Dockerfile")).exists()).toBe(false)
})

test("a failing build still exits 1 with the location", async () => {
  const app = await fakeApp({ "app/pages/bad.ts": `import x from "./nothere";\nexport default () => x;\n` })
  const result = await hamur(["build", app.root], { cwd: app.root })
  expect(result.code).toBe(1)
  expect(result.stderr).toContain(`app/pages/bad.ts:1:15: Could not resolve: "./nothere"`)
})

test("a command reads the .env of its root, not of the directory it is run from", async () => {
  const site = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", prerender: { routes: ["/"] }, buildDir: process.env.BUILD_DIR ?? ".hamur", preset: process.env.PRESET ?? "static", app: { head: { meta: [{ name: "site", content: process.env.SITE ?? "NOENV" }] } } }));`
  const app = await fakeApp({ ".env": "SITE=FromDotenv\nBUILD_DIR=.fromdotenv\nPRESET=static\n" }, site)
  const elsewhere = await mkdtemp(join(tmpdir(), "hamur-elsewhere-"))
  try {
    await writeFile(join(elsewhere, ".env"), "SITE=Wrong\nBUILD_DIR=.wrong\nPRESET=bun\n")

    const built = await hamur(["generate", app.root], { cwd: elsewhere })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    const html = await Bun.file(join(app.root, ".output/public/index.html")).text()
    expect(html).toContain('content="FromDotenv"')
    expect(html).not.toContain("Wrong")

    const typegen = await hamur(["typegen", app.root], { cwd: elsewhere })
    expect(typegen.code, typegen.stderr).toBe(0)
    expect(typegen.stdout).toContain(join(app.root, ".fromdotenv", "tsconfig.json"))

    const info = await hamur(["info", app.root], { cwd: elsewhere })
    expect(info.code, info.stderr).toBe(0)
    expect(info.stdout).toMatch(/^buildDir\s+\S*\.fromdotenv$/m)

    const relative = await hamur(["info", relativeTo(elsewhere, app.root)], { cwd: elsewhere })
    expect(relative.stdout).toMatch(/^buildDir\s+\S*\.fromdotenv$/m)
  } finally {
    await rm(elsewhere, { recursive: true, force: true })
  }
}, 60_000)

function relativeTo(from: string, to: string): string {
  return join(relative(from, to))
}

test("--dotenv is read from the root when the command runs from another directory", async () => {
  const app = await fakeApp(
    { ".env.ci": "BUILD_DIR=.fromci\n" },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", buildDir: process.env.BUILD_DIR ?? ".hamur" }));`,
  )
  const elsewhere = await mkdtemp(join(tmpdir(), "hamur-elsewhere-"))
  try {
    const spaced = await hamur(["build", app.root, "--dotenv", ".env.ci"], { cwd: elsewhere })
    expect(spaced.code, spaced.stdout + spaced.stderr).toBe(0)
    expect(await Bun.file(join(app.root, ".fromci/tsconfig.json")).exists()).toBe(true)
    await rm(join(app.root, ".fromci"), { recursive: true })
    const inline = await hamur(["build", "--dotenv=.env.ci", app.root], { cwd: elsewhere })
    expect(inline.code, inline.stdout + inline.stderr).toBe(0)
    expect(await Bun.file(join(app.root, ".fromci/tsconfig.json")).exists()).toBe(true)
  } finally {
    await rm(elsewhere, { recursive: true, force: true })
  }
}, 60_000)

test("a syntax error in hamur.config.ts prints the file, line and column", async () => {
  const app = await fakeApp({}, "export default {{{\n")
  const result = await hamur(["build", app.root], { cwd: app.root })
  expect(result.code).toBe(1)
  expect(result.stderr).toContain("Cannot load hamur.config.ts:")
  expect(result.stderr).toContain("hamur.config.ts:1:")
  expect(result.stderr).not.toContain("errors building")
})

test("an invalid config prints one line per problem and no stack", async () => {
  const app = await fakeApp(
    {},
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", devServer: { port: "3000" }, build: { sourcemap: "inline" } }));`,
  )
  const result = await hamur(["build", app.root], { cwd: app.root })
  expect(result.code).toBe(1)
  expect(result.stderr).toBe(
    `${failureText("HAMUR_E0018", `Invalid config (hamur.config.ts):\n  build.sourcemap must be "none", "linked", "external" or an object { client?, server?, serverSources? } (got "inline")\n  devServer.port must be an integer from 0 to 65535 (got "3000")`)}\n`,
  )
})

for (const command of ["build", "dev", "preview", "typegen", "info"]) {
  test(`hamur ${command} <missing root> says the root is missing`, async () => {
    const result = await hamur([command, "/nonexistent"])
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      `${failureText("HAMUR_E0016", `Root directory not found: ${resolve("/nonexistent")}`)}\n`,
    )
  })
}

test("hamur info prints the Hamur version and the package manager", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-info-"))
  try {
    await cp(join(import.meta.dir, "fixtures/basic-react"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    await writeFile(join(root, "bun.lock"), "")
    const result = await hamur(["info", root])
    expect(result.code, result.stderr).toBe(0)
    const lines = result.stdout.split("\n")
    expect(lines[0]).toMatch(new RegExp(`^Hamur\\s+${pkg.version.replaceAll(".", "\\.")}$`))
    expect(lines[1]).toMatch(/^Bun\s+/)
    expect(lines[2]).toMatch(/^Node\s+/)
    expect(lines[3]).toMatch(/^Package manager\s+bun \(bun\.lock\)$/)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

test("a build with thousands of public files prints a grouped table; --debug prints every file, in full through a pipe", async () => {
  const app = await fakeApp({})
  await Promise.all(
    Array.from({ length: 2500 }, (_, i) =>
      app.write(`public/downloads/archive-of-the-year/report-number-${i}.txt`, `file ${i}`),
    ),
  )
  await app.write("public/robots.txt", "User-agent: *\n")

  const grouped = await hamur(["build", app.root], { cwd: app.root })
  expect(grouped.code, grouped.stderr).toBe(0)
  expect(grouped.stdout.split("\n").filter((line) => line.startsWith("public/downloads/"))).toHaveLength(1)
  expect(grouped.stdout).not.toContain("report-number-")
  expect(grouped.stdout).toMatch(/^public\/downloads\/ \(2500 files\)\s/m)
  expect(grouped.stdout).toMatch(/^public\/robots\.txt\s/m)

  const all = await hamur(["build", app.root, "--debug"], { cwd: app.root })
  expect(all.code, all.stderr).toBe(0)
  const lines = all.stdout.trimEnd().split("\n")
  expect(lines.length).toBeGreaterThan(2500)
  expect(lines.at(-1)).toBe(`Built ${join(realpathSync(app.root), ".output")}`)
  expect(all.stdout).toContain("report-number-2499.txt")
}, 60_000)

describe("--mode and the mode files", () => {
  const letters = ["a", "b", "c", "d", "e"]
  const config = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", prerender: { routes: ["/"] }, preset: "static", app: { head: { meta: [${letters.map((l) => `{ name: "${l}", content: process.env.${l.toUpperCase()} ?? "UNSET" }`).join(", ")}] } } }));`
  const page = `export default () => "<h1>" + import.meta.env.MODE + ":" + import.meta.env.X + "</h1>";`
  const files = {
    "app/pages/index.ts": page,
    "app/env.ts": `import { defineEnv } from "hamur";\nexport default defineEnv({ X: { public: true, static: true } });\n`,
    ".env": "A=base\nB=base\nC=base\nD=base\nE=base\nX=base\n",
    ".env.local": "E=local\n",
    ".env.production": "B=production\nE=production\n",
    ".env.staging": "C=staging\nD=staging\nE=staging\nX=s\n",
    ".env.staging.local": "D=staging-local\n",
    ".env.production.local": "C=production-local\nE=production-local\n",
  }
  const metas = async (root: string) => {
    const html = await Bun.file(join(root, ".output/public/index.html")).text()
    return {
      html,
      values: Object.fromEntries(letters.map((l) => [l, html.match(new RegExp(`name="${l}" content="([^"]*)"`))?.[1]])),
    }
  }

  test("generate --mode staging: staging.local over staging over .env.local over .env, the shell over all, MODE is the mode", async () => {
    const app = await fakeApp(files, config)
    const result = await hamur(["generate", app.root, "--mode", "staging"], {
      cwd: app.root,
      env: { ...cleanEnv(), D: "shell" },
    })
    expect(result.code, result.stdout + result.stderr).toBe(0)
    const { html, values } = await metas(app.root)
    expect(values).toEqual({ a: "base", b: "production", c: "staging", d: "shell", e: "staging" })
    expect(html).not.toContain("production-local")
    expect(html).toContain("<h1>staging:s</h1>")
  }, 60_000)

  test(".env.staging.local wins over .env.staging, and --mode=staging is the same as --mode staging", async () => {
    const app = await fakeApp(files, config)
    const result = await hamur(["generate", "--mode=staging", app.root], { cwd: app.root })
    expect(result.code, result.stdout + result.stderr).toBe(0)
    expect((await metas(app.root)).values).toMatchObject({ c: "staging", d: "staging-local", e: "staging" })
  }, 60_000)

  test("without --mode, .env.production.local is over .env.local over .env.production, and no mode file is read", async () => {
    const app = await fakeApp(files, config)
    const result = await hamur(["generate", app.root], { cwd: app.root })
    expect(result.code, result.stdout + result.stderr).toBe(0)
    const { html, values } = await metas(app.root)
    expect(values).toEqual({ a: "base", b: "production", c: "production-local", d: "base", e: "production-local" })
    expect(html).toContain("<h1>production:base</h1>")
  }, 60_000)

  test("build and typegen take --mode", async () => {
    const app = await fakeApp(files, config)
    for (const command of ["build", "typegen"]) {
      const result = await hamur([command, app.root, "--mode", "staging"], { cwd: app.root })
      expect(result.code, result.stdout + result.stderr).toBe(0)
    }
  }, 60_000)

  test("hamur.json records the mode and preview refuses a different one", async () => {
    const app = await fakeApp(files, config)
    const built = await hamur(["generate", app.root, "--mode", "staging"], { cwd: app.root })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    expect((await Bun.file(join(app.root, ".output/hamur.json")).json()).mode).toBe("staging")
    const other = await hamur(["preview", app.root, "--mode", "qa"], { cwd: app.root })
    expect(other.code).toBe(1)
    expect(other.stderr).toContain(
      "was built with --mode staging; run `hamur preview --mode staging` or rebuild with --mode qa",
    )
  }, 60_000)

  test("--mode without a value and an invalid mode fail with their messages", async () => {
    const app = await fakeApp(files, config)
    for (const command of ["dev", "build", "generate", "preview", "typegen", "typecheck"]) {
      for (const args of [["--mode"], ["--mode", "--debug"], ["--mode="], ["--mode", "-x"]]) {
        const result = await hamur([command, app.root, ...args], { cwd: app.root })
        expect(result.code, `${command} ${args}`).toBe(2)
        expect(result.stderr).toContain("error: HAMUR_E0067 --mode needs a value")
      }
      const invalid = await hamur([command, app.root, "--mode", "../x"], { cwd: app.root })
      expect(invalid.code, command).toBe(2)
      expect(invalid.stderr).toContain(
        `error: HAMUR_E0034 Invalid mode "../x"; use letters, digits, "-" and "_", not starting with "-"`,
      )
    }
  }, 120_000)
})

describe("hamur typecheck and build.typecheck", () => {
  const dirs: string[] = []
  afterAll(() => Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true }))))

  async function starter(library: string, tooling = true): Promise<string> {
    const parent = await mkdtemp(join(tmpdir(), "hamur-typecheck-"))
    dirs.push(parent)
    const dir = join(parent, "app")
    const init = await hamur(["init", dir, "--framework", library], { cwd: parent })
    expect(init.code, init.stdout + init.stderr).toBe(0)
    await linkPackages(dir)
    if (tooling) await linkTooling(dir, library)
    return dir
  }

  const exists = (path: string) =>
    stat(path).then(
      () => true,
      () => false,
    )
  const wrong = `const x: number = "a";\n\nexport default function A() {\n  return <p>{x}</p>;\n}\n`
  const fixed = `const x: number = 1;\n\nexport default function A() {\n  return <p>{x}</p>;\n}\n`

  test("an app hosting other libraries' islands is checked by each library's checker, an island's own JSX by its library's types", async () => {
    const dir = await copyFixture("islands-react-hosts")
    dirs.push(dir)
    await mkdir(join(dir, "node_modules/@acme"), { recursive: true })
    await symlink(join(dir, "packages/solid-kit"), join(dir, "node_modules/@acme/solid-kit"))
    await symlink(join(dir, "packages/multi-kit"), join(dir, "node_modules/@acme/multi-kit"))
    await linkTooling(dir, "angular")
    for (const [example, checker] of [
      ["vue-basic", "vue-tsc"],
      ["svelte-basic", "svelte-check"],
    ] as const)
      await link(
        await realpath(join(import.meta.dir, "../examples", example, "node_modules", checker)),
        join(dir, "node_modules", checker),
      )
    await Bun.write(
      join(dir, "tsconfig.json"),
      `{ "extends": "./.hamur/tsconfig.json", "include": ["app", "shared", ".hamur/types", "hamur.config.ts"] }\n`,
    )
    await Bun.write(
      join(dir, "app/islands/solid/Styled.tsx"),
      `export default function Styled() {\n  return <p class="note">Styled</p>\n}\n`,
    )
    await Bun.write(
      join(dir, "app/pages/typed.tsx"),
      [
        `import type { IslandComponent } from "hamur/adapter"`,
        `import Counter from "#app/islands/solid/Counter"`,
        `type Same<A, B> = (<T>() => T extends A ? 1 : 2) extends (<T>() => T extends B ? 1 : 2) ? true : false`,
        `export const exact: Same<typeof Counter, IslandComponent<"solid">> = true`,
        `export default function Typed() {`,
        `  return <p>typed</p>`,
        `}`,
        "",
      ].join("\n"),
    )
    const check = () => hamur(["typecheck", dir, "--format", "json"], { cwd: dir, timeout: 240_000 })
    const result = (stdout: string) =>
      JSON.parse(stdout) as {
        diagnostics: Array<{ code: string; file: string; line: number; column: number }>
        result: { checkers: string[]; errors: number }
      }
    const clean = await check()
    expect(clean.code, clean.stdout + clean.stderr).toBe(0)
    expect(result(clean.stdout).result.checkers).toEqual(["tsc", "vue-tsc", "svelte-check", "ngc"])

    const counter = join(dir, "app/islands/solid/Counter.tsx")
    await Bun.write(counter, `const x: number = "a"\n${await Bun.file(counter).text()}`)
    const failed = await check()
    expect(failed.code).toBe(1)
    expect(
      result(failed.stdout).diagnostics.map(({ code, file, line, column }) => ({ code, file, line, column })),
    ).toEqual([{ code: "TS2322", file: "app/islands/solid/Counter.tsx", line: 1, column: 7 }])
  }, 600_000)

  test("a type error fails with its file, line and TS code and a last line Type errors: 1; fixed it exits 0", async () => {
    const dir = await starter("react")
    const clean = await hamur(["typecheck", dir], { cwd: dir })
    expect(clean.code, clean.stdout + clean.stderr).toBe(0)
    await Bun.write(join(dir, "app/pages/a.tsx"), wrong)
    const failed = await hamur(["typecheck", dir], { cwd: dir })
    expect(failed.code).toBe(1)
    expect(failed.stdout).toContain("app/pages/a.tsx(1,7): error TS2322")
    expect(failed.stdout.trimEnd().split("\n").pop()).toBe("Type errors: 1")
    await Bun.write(join(dir, "app/pages/a.tsx"), fixed)
    expect((await hamur(["typecheck", dir], { cwd: dir })).code).toBe(0)
  }, 120_000)

  test("two type errors are two diagnostics in json, two ::error lines in github and two findings in agent", async () => {
    const dir = await starter("react")
    await Bun.write(
      join(dir, "app/pages/a.tsx"),
      `const x: number = "a";\nconst y: string = 1;\n\nexport default function A() {\n  return <p>{x}{y}</p>;\n}\n`,
    )
    const json = await hamur(["typecheck", dir, "--format", "json"], { cwd: dir })
    expect(json.code).toBe(1)
    const document = JSON.parse(json.stdout) as {
      counts: unknown
      diagnostics: Array<{ code: string; file: string; line: number; column: number; source: string }>
      result: unknown
    }
    expect(document.counts).toEqual({ errors: 2, warnings: 0 })
    expect(
      document.diagnostics.map(({ code, file, line, column, source }) => ({ code, file, line, column, source })),
    ).toEqual([
      { code: "TS2322", file: "app/pages/a.tsx", line: 1, column: 7, source: "tsc" },
      { code: "TS2322", file: "app/pages/a.tsx", line: 2, column: 7, source: "tsc" },
    ])
    expect(document.result).toEqual({ checkers: ["tsc"], errors: 2, checkerExitCode: expect.any(Number) })

    const github = await hamur(["typecheck", dir, "--format", "github"], { cwd: dir })
    expect(github.code).toBe(1)
    expect(github.stderr.split("\n").filter((line) => line.startsWith("::error "))).toHaveLength(2)

    const agent = await hamur(["typecheck", dir, "--format", "agent"], { cwd: dir })
    expect(agent.code).toBe(1)
    const lines = agent.stdout.trimEnd().split("\n")
    expect(lines[0]).toBe("hamur typecheck: failed. 2 errors. Checked with tsc.")
    expect(lines.filter((line) => line.startsWith("error TS2322 "))).toHaveLength(2)
  }, 120_000)

  test("a counted checker error without a position is still a diagnostic, and counts, result.errors and the verdict agree", async () => {
    const dir = await starter("react")
    const tsconfig = (await Bun.file(join(dir, "tsconfig.json")).json()) as { references: Array<{ path: string }> }
    tsconfig.references.push({ path: "./missing" })
    await Bun.write(join(dir, "tsconfig.json"), JSON.stringify(tsconfig))
    const json = await hamur(["typecheck", dir, "--format", "json"], { cwd: dir })
    expect(json.code).toBe(1)
    const document = JSON.parse(json.stdout) as {
      counts: { errors: number }
      diagnostics: Array<{ code?: string; message: string; file?: string }>
      result: { errors: number }
    }
    expect(document.result.errors).toBeGreaterThan(0)
    expect(document.counts.errors).toBe(document.result.errors)
    expect(document.diagnostics.some((d) => d.file === undefined && d.message.includes("missing"))).toBe(true)
    const agent = await hamur(["typecheck", dir, "--format", "agent"], { cwd: dir })
    expect(agent.stdout.split("\n")[0]).toStartWith(`hamur typecheck: failed. ${document.result.errors} error`)
  }, 120_000)

  test("build --typecheck and build.typecheck stop a build on a type error; a build without them goes on", async () => {
    const dir = await starter("react")
    await Bun.write(join(dir, "app/pages/a.tsx"), wrong)
    const flagged = await hamur(["build", dir, "--typecheck"], { cwd: dir })
    expect(flagged.code).toBe(1)
    expect(flagged.stdout).toContain("TS2322")
    expect(flagged.stdout.trimEnd().split("\n").pop()).toBe("Type errors: 1")
    expect(await exists(join(dir, ".output"))).toBe(false)

    const traced = await hamur(["build", dir, "--typecheck", "--trace"], { cwd: dir })
    expect(traced.code).toBe(1)
    expect(traced.stderr).toContain("Wrote .output/trace.json")
    const { traceEvents } = (await Bun.file(join(dir, ".output/trace.json")).json()) as {
      traceEvents: Array<{ name: string }>
    }
    expect(traceEvents.map((event) => event.name)).toContain("scan")
    await rm(join(dir, ".output"), { recursive: true, force: true })

    const config = await Bun.file(join(dir, "hamur.config.ts")).text()
    await Bun.write(
      join(dir, "hamur.config.ts"),
      config.replace("defineConfig(() => ({", "defineConfig(() => ({ build: { typecheck: true },"),
    )
    const configured = await hamur(["build", dir], { cwd: dir })
    expect(configured.code, configured.stdout + configured.stderr).toBe(1)
    expect(configured.stdout).toContain("Type errors: 1")
    expect(await exists(join(dir, ".output"))).toBe(false)

    await Bun.write(join(dir, "hamur.config.ts"), config)
    const plain = await hamur(["build", dir], { cwd: dir })
    expect(plain.code, plain.stdout + plain.stderr).toBe(0)
    await Bun.write(join(dir, "app/pages/a.tsx"), fixed)
    const clean = await hamur(["build", dir, "--typecheck"], { cwd: dir })
    expect(clean.code, clean.stdout + clean.stderr).toBe(0)
  }, 180_000)

  test("a missing checker is one line naming the package and the command that installs it", async () => {
    for (const [library, line] of [
      ["vue", "Install vue-tsc to type-check .vue files (bun add -d vue-tsc)"],
      ["svelte", "Install svelte-check to type-check .svelte files (bun add -d svelte-check)"],
      ["react", "Install typescript to type-check this app (bun add -d typescript)"],
    ] as const) {
      const dir = await starter(library, false)
      const result = await hamur(["typecheck", dir], { cwd: dir })
      expect(result.code, library).toBe(1)
      expect(result.stderr, library).toContain(`error: HAMUR_E0085 ${line}`)
    }
  }, 120_000)

  test("a missing tsconfig.json is a setup error, not a type error", async () => {
    const dir = await starter("react")
    await rm(join(dir, "tsconfig.json"))
    const result = await hamur(["typecheck", dir], { cwd: dir })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain("tsconfig.json does not exist")
    expect(result.stdout).not.toContain("Type errors")
  }, 60_000)

  test("an error in an in-tree layer no app file imports fails, once", async () => {
    const dir = await starter("react")
    const config = await Bun.file(join(dir, "hamur.config.ts")).text()
    await Bun.write(
      join(dir, "hamur.config.ts"),
      withUse(config, "base()").replace(/^/, `import base from "./layers/base/hamur.config.ts"\n`),
    )
    await Bun.write(
      join(dir, "layers/base/hamur.config.ts"),
      `import { defineConfig } from "hamur"\nexport default defineConfig(() => ({}))\n`,
    )
    await Bun.write(join(dir, "layers/base/server/index.ts"), `export {};\n`)
    await Bun.write(join(dir, "layers/base/app/pages/lay.tsx"), wrong)
    const failed = await hamur(["typecheck", dir], { cwd: dir })
    expect(failed.code, failed.stdout + failed.stderr).toBe(1)
    expect(failed.stdout).toContain("layers/base/app/pages/lay.tsx(1,7): error TS2322")
    expect(failed.stdout.trimEnd().split("\n").pop()).toBe("Type errors: 1")
  }, 120_000)

  test("a node that is Bun's shim is not Node: vue-tsc fails with a message instead of passing", async () => {
    const dir = await starter("vue")
    await Bun.write(
      join(dir, "app/pages/index.vue"),
      `<script setup lang="ts">\nconst bad: number = "x";\n</script>\n\n<template><p>{{ bad }}</p></template>\n`,
    )
    const shim = join(dir, "shim")
    await mkdir(shim)
    await symlink(process.execPath, join(shim, "node"))
    const result = await hamur(["typecheck", dir], { cwd: dir, env: { ...cleanEnv(), PATH: shim } })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain("vue-tsc needs Node ≥ 26 on PATH")
    expect(result.stdout).not.toContain("Type check passed")
  }, 120_000)

  test("vue-tsc and svelte-check with typescript 7 stop with the cause and spawn nothing", async () => {
    for (const [library, checker] of [
      ["vue", "vue-tsc"],
      ["svelte", "svelte-check"],
    ] as const) {
      const dir = await starter(library, false)
      await rm(join(dir, "node_modules/typescript"), { recursive: true, force: true })
      await Bun.write(
        join(dir, "node_modules/typescript/package.json"),
        `{ "name": "typescript", "version": "7.0.2" }\n`,
      )
      const result = await hamur(["typecheck", dir], { cwd: dir })
      expect(result.code, library).toBe(1)
      expect(result.stderr, library).toContain(
        `hamur typecheck: ${checker} cannot run with typescript 7.0.2 (it loads typescript/lib/tsc.js, which TypeScript 7 does not ship); set "typescript": "~6.0.3" in devDependencies and run bun install`,
      )
      expect(result.stdout, library).not.toContain("Type check passed")
    }
  }, 120_000)

  test("ngc with typescript 7 stops with the cause and spawns nothing", async () => {
    const dir = await starter("angular", false)
    await rm(join(dir, "node_modules/typescript"), { recursive: true, force: true })
    await Bun.write(join(dir, "node_modules/typescript/package.json"), `{ "name": "typescript", "version": "7.0.2" }\n`)
    const result = await hamur(["typecheck", dir], { cwd: dir })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain(
      `hamur typecheck: ngc cannot run with typescript 7.0.2 (the Angular compiler needs typescript 6.0); set "typescript": "~6.0.3" in devDependencies and run bun install`,
    )
    expect(result.stdout).not.toContain("Type check passed")
  }, 120_000)

  test("an angular app without @angular/compiler-cli is one line naming the package and the command that installs it", async () => {
    const dir = await starter("angular", false)
    await rm(join(dir, "node_modules/@angular/compiler-cli"), { recursive: true, force: true })
    const result = await hamur(["typecheck", dir], { cwd: dir })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain(
      "error: HAMUR_E0085 Install @angular/compiler-cli to type-check Angular templates (bun add -d @angular/compiler-cli)",
    )
  }, 120_000)

  test("build.typecheck must be a boolean", async () => {
    const app = await fakeApp(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { typecheck: "yes" } }));`,
    )
    const result = await hamur(["build", app.root], { cwd: app.root })
    expect(result.code).toBe(1)
    expect(result.stderr).toContain(`build.typecheck must be a boolean (got "yes")`)
  }, 60_000)
})

describe("hamur task", () => {
  const task = (body: string, description?: string) =>
    `import { defineTask } from "hamur/server";\nexport default defineTask({ ${description === undefined ? "" : `description: ${JSON.stringify(description)}, `}${body} });\n`
  const TASKS = {
    "server/tasks/echo.ts": task("run: (payload: unknown) => payload", "Echo the payload"),
    "server/tasks/db/seed.ts": task(
      `run: async () => { await Bun.sleep(1500); await (await import("node:fs/promises")).appendFile("seeded.txt", "seed\\n"); return { inserted: 3 }; }`,
      "Insert demo rows",
    ),
    "server/tasks/count.ts": task(
      "run: () => ((globalThis as { runs?: number }).runs = ((globalThis as { runs?: number }).runs ?? 0) + 1)",
    ),
    "server/tasks/fail.ts": task(`run: () => { throw new Error("boom"); }`),
    "server/tasks/map.ts": task("run: () => new Map([[1, 2n]])"),
    "server/tasks/kv.ts": `import { defineTask, useStorage } from "hamur/server";\nexport default defineTask({ run: () => useStorage("cache").getItem("x") });\n`,
  }
  const CONFIG = `import { defineConfig } from "hamur";\nimport { cloudflareKV } from "hamur/storage";\nexport default defineConfig(({ mode }) => ({ framework: "fake", scheduledTasks: { "@daily": "echo" }, tasks: { runOnStart: ["db:seed"] }, ...(mode === "production" ? { storage: { cache: cloudflareKV({ binding: "CACHE" }) } } : {}) }));`

  function freePort(): number {
    const probe = Bun.serve({ port: 0, fetch: () => new Response() })
    const { port } = probe
    probe.stop(true)
    return port!
  }

  async function startDev(root: string, port: number) {
    const proc = Bun.spawn([process.execPath, bin, "dev", root, "--port", String(port)], {
      cwd: root,
      env: cleanEnv(),
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    let output = ""
    const decoder = new TextDecoder()
    for (const stream of [proc.stdout, proc.stderr]) {
      void (async () => {
        for await (const chunk of stream) output += decoder.decode(chunk)
      })()
    }
    const end = Date.now() + 30_000
    while (!output.includes("Local:")) {
      if (Date.now() > end) throw new Error(`the dev server did not start\n${output}`)
      await Bun.sleep(100)
    }
    return {
      output: () => output,
      stop: async () => {
        await stopProcess(proc)
      },
    }
  }

  test("hamur task list prints each task's name, description and schedules", async () => {
    const app = await fakeApp(TASKS, CONFIG)
    const result = await hamur(["task", "list", app.root])
    expect(result.code).toBe(0)
    expect(result.stdout.trim().split("\n")).toEqual([
      "count",
      "db:seed  Insert demo rows",
      "echo     Echo the payload  (@daily)",
      "fail",
      "kv",
      "map",
    ])
  }, 60_000)

  test("without a dev server hamur task run runs in process: echo prints its payload, a Map prints in the serializer's text; errors exit 1", async () => {
    const app = await fakeApp(TASKS, CONFIG)
    const port = String(freePort())
    const run = (...args: string[]) => hamur(["task", "run", ...args, "--port", port, app.root])
    expect(await run("echo", "--payload", '{"a":1}')).toMatchObject({ code: 0, stdout: '{"a":1}\n' })
    const json = await run("echo", "--payload", '{"a":1}', "--format", "json")
    expect(JSON.parse(json.stdout)).toMatchObject({
      schema: "hamur.task-run/1",
      status: "ok",
      result: { result: { a: 1 } },
    })
    expect(await run("map")).toMatchObject({ code: 0, stdout: '["$M",1,["$B","2"]]\n' })
    expect(await run("echo")).toMatchObject({ code: 0, stdout: "" })
    const failed = await run("fail")
    expect([failed.code, failed.stdout]).toEqual([1, ""])
    expect(failed.stderr).toContain('error: HAMUR_E0140 Task "fail" failed: boom')
    expect((await run("nope")).stderr).toContain(
      'error: HAMUR_E0139 Task "nope" not found (tasks: count, db:seed, echo, fail, kv, map)',
    )
    const bad = await run("echo", "--payload", "{a")
    expect(bad.code).toBe(2)
    expect(bad.stderr).toContain("error: HAMUR_E0143 --payload is not JSON: ")
    expect((await hamur(["task", "go", app.root])).stderr).toContain(
      'error: HAMUR_E0073 Unknown command "hamur task go"; use list, run, failed or retry',
    )
    expect(await Bun.file(join(app.root, "seeded.txt")).exists()).toBe(false)
  }, 120_000)

  test("--prod runs on Bun with the production config, where a Cloudflare binding fails the run and points at tasks.http", async () => {
    const app = await fakeApp(TASKS, CONFIG)
    const result = await hamur(["task", "run", "kv", "--prod", app.root])
    expect(result.code).toBe(1)
    expect(result.stderr).toContain(
      'error: HAMUR_E0140 Task "kv" failed: storage "cache" uses the cloudflare-kv binding "CACHE", which exists only in the deployed worker; run the task there through tasks.http (POST /_hamur/tasks/kv)',
    )
    expect(await hamur(["task", "run", "echo", "--prod", "--payload", "[1]", app.root])).toMatchObject({
      code: 0,
      stdout: "[1]\n",
    })
  }, 120_000)

  test("hamur dev runs tasks.runOnStart once, to the end across a hot rebuild; hamur task run goes through it only when its x-hamur-root is this root's", async () => {
    const app = await fakeApp(TASKS, CONFIG)
    const other = await fakeApp(
      TASKS,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
    )
    const port = String(freePort())
    const dev = await startDev(app.root, Number(port))
    try {
      await app.write("server/tasks/echo.ts", `${TASKS["server/tasks/echo.ts"]}// edited\n`)
      const end = Date.now() + 20_000
      while (!(await Bun.file(join(app.root, "seeded.txt")).exists())) {
        if (Date.now() > end) throw new Error(`runOnStart did not run\n${dev.output()}`)
        await Bun.sleep(100)
      }
      await Bun.sleep(500)
      expect(await Bun.file(join(app.root, "seeded.txt")).text()).toBe("seed\n")
      const run = (root: string, ...args: string[]) => hamur(["task", "run", ...args, "--port", port, root])
      expect(await run(app.root, "echo", "--payload", '{"a":1}')).toMatchObject({ code: 0, stdout: '{"a":1}\n' })
      expect((await run(app.root, "count")).stdout).toBe("1\n")
      expect((await run(app.root, "count")).stdout).toBe("2\n")
      expect((await run(other.root, "count")).stdout).toBe("1\n")
      expect((await run(app.root, "fail")).stderr).toContain('error: HAMUR_E0140 Task "fail" failed: boom')
      expect((await run(app.root, "nope")).stderr).toContain(
        'error: HAMUR_E0139 Task "nope" not found (tasks: count, db:seed, echo, fail, kv, map)',
      )
      expect(
        (
          await fetch(`http://localhost:${port}/_hamur/tasks/echo`, {
            method: "POST",
            headers: { origin: "https://evil.example" },
          })
        ).status,
      ).toBe(403)
    } finally {
      await dev.stop()
    }
  }, 120_000)

  test("a run enqueued under hamur dev still runs when a hot rebuild retires its generation before the delay ends", async () => {
    const app = await fakeApp(
      {
        ...TASKS,
        "server/tasks/late.ts": task(
          `run: async () => { await (await import("node:fs/promises")).appendFile("late.txt", "late\\n"); }`,
        ),
        "/api/kick": `import { enqueue } from "hamur/server";\nexport default async () => (await enqueue("late", undefined, { delay: 2 }), "queued");`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake" }));`,
    )
    const port = freePort()
    const dev = await startDev(app.root, port)
    try {
      expect(await (await fetch(`http://localhost:${port}/api/kick`)).text()).toBe("queued")
      await app.write("server/tasks/echo.ts", `${TASKS["server/tasks/echo.ts"]}// edited\n`)
      const end = Date.now() + 20_000
      while (
        !(await Bun.file(join(app.root, "late.txt"))
          .text()
          .catch(() => ""))
      ) {
        if (Date.now() > end) throw new Error(`the enqueued run did not run\n${dev.output()}`)
        await Bun.sleep(100)
      }
      expect(await Bun.file(join(app.root, "late.txt")).text()).toBe("late\n")
    } finally {
      await dev.stop()
    }
  }, 120_000)
})

describe("hamur deploy", () => {
  const DEPLOY: Array<[string, string, string]> = [
    [
      "cloudflare",
      "wrangler deploy --config .output/wrangler.json",
      "wrangler versions upload --config .output/wrangler.json",
    ],
    [
      "cloudflare-static",
      "wrangler deploy --config .output/wrangler.json",
      "wrangler versions upload --config .output/wrangler.json",
    ],
    [
      "cloudflare-pages",
      "wrangler pages deploy .output/public",
      "wrangler pages deploy .output/public --branch preview",
    ],
    [
      "cloudflare-pages-static",
      "wrangler pages deploy .output/public",
      "wrangler pages deploy .output/public --branch preview",
    ],
    ["vercel", "vercel deploy --prebuilt --prod", "vercel deploy --prebuilt"],
    ["vercel-static", "vercel deploy --prebuilt --prod", "vercel deploy --prebuilt"],
    ["netlify", "netlify deploy --no-build --dir dist --prod", "netlify deploy --no-build --dir dist"],
    ["netlify-edge", "netlify deploy --no-build --dir dist --prod", "netlify deploy --no-build --dir dist"],
    ["netlify-static", "netlify deploy --no-build --dir dist --prod", "netlify deploy --no-build --dir dist"],
    [
      "azure-swa",
      "swa deploy .output/public --api-location .output/server --env production",
      "swa deploy .output/public --api-location .output/server --env preview",
    ],
  ]
  let app: string
  let fakes: string
  let empty: string

  beforeAll(async () => {
    app = await mkdtemp(join(tmpdir(), "hamur-deploy-"))
    await writeFile(
      join(app, "hamur.config.ts"),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", preset: "bun" }));\n`,
    )
    await linkPackages(app)
    fakes = await mkdtemp(join(tmpdir(), "hamur-fake-cli-"))
    empty = await mkdtemp(join(tmpdir(), "hamur-no-cli-"))
    for (const name of ["wrangler", "vercel", "netlify", "swa"]) {
      await fakeBin(
        fakes,
        name,
        `import { realpathSync } from "node:fs";
console.log("fake-${name} " + process.argv.slice(2).join(" "));
console.log("cwd " + realpathSync(process.cwd()));
process.exitCode = Number(process.env.FAKE_EXIT ?? 0);
`,
      )
    }
  })

  afterAll(async () => {
    await Promise.all([app, fakes, empty].map((dir) => rm(dir, { recursive: true, force: true })))
  })

  async function deploy(args: string[], path: string, env: Record<string, string> = {}) {
    const proc = Bun.spawn([process.execPath, bin, "deploy", app, ...args], {
      stdout: "pipe",
      stderr: "pipe",
      env: withPath({ ...process.env, ...env, NO_COLOR: "1" }, path),
    })
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    return { stdout, stderr, code }
  }

  async function built(preset: string) {
    await mkdir(join(app, ".output"), { recursive: true })
    await writeFile(
      join(app, ".output/hamur.json"),
      `${JSON.stringify({ preset, mode: "production", routes: [], prerendered: [] })}\n`,
    )
  }

  for (const [preset, production, preview] of DEPLOY) {
    test(`--dry-run prints the ${preset} commands and runs nothing`, async () => {
      const prod = await deploy(["--dry-run", "--preset", preset], empty)
      expect(prod).toEqual({ stdout: `${production}\n`, stderr: "", code: 0 })
      const draft = await deploy(["--dry-run", "--preview", "--preset", preset], empty)
      expect(draft).toEqual({ stdout: `${preview}\n`, stderr: "", code: 0 })
    })
  }

  test("a run passes the arguments to the CLI on PATH, from the app root, and exits with its code", async () => {
    await built("vercel")
    const ok = await deploy(["--prebuilt"], fakes)
    expect(ok.code).toBe(0)
    expect(ok.stdout).toContain("fake-vercel deploy --prebuilt --prod\n")
    expect(ok.stdout).toContain(`cwd ${realpathSync(app)}\n`)
    const draft = await deploy(["--prebuilt", "--preview"], fakes)
    expect(draft.stdout).toContain("fake-vercel deploy --prebuilt\n")
    expect(draft.stdout).not.toContain("--prod")
    expect((await deploy(["--prebuilt"], fakes, { FAKE_EXIT: "3" })).code).toBe(3)
  })

  test("--prebuilt takes the preset from .output/hamur.json, not the config", async () => {
    await built("netlify")
    const result = await deploy(["--prebuilt"], fakes)
    expect(result.code).toBe(0)
    expect(result.stdout).toContain("fake-netlify deploy --no-build --dir dist --prod\n")
  })

  test("--prebuilt without a build fails", async () => {
    await rm(join(app, ".output"), { recursive: true, force: true })
    const result = await deploy(["--prebuilt"], fakes)
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      `${failureText("HAMUR_E0118", `Nothing to deploy: ${join(realpathSync(app), ".output/hamur.json")} does not exist. Run \`hamur build\` first`)}\n`,
    )
  })

  test("a missing CLI exits 1 with the line that runs it, and runs nothing", async () => {
    await built("cloudflare")
    const result = await deploy(["--prebuilt"], empty)
    expect(result.code).toBe(1)
    expect(result.stdout).toBe("")
    expect(result.stderr).toBe(
      `${failureText("HAMUR_E0121", "wrangler not found on PATH; install it or run: bunx wrangler deploy --config .output/wrangler.json")}\n`,
    )
    await built("azure-swa")
    expect((await deploy(["--prebuilt", "--preview"], empty)).stderr).toBe(
      `${failureText("HAMUR_E0121", "swa not found on PATH; install it or run: bunx --package @azure/static-web-apps-cli swa deploy .output/public --api-location .output/server --env preview")}\n`,
    )
  })

  test("a preset without a deploy command exits 1 and names it", async () => {
    for (const args of [
      ["--dry-run", "--preset", "node"],
      ["--dry-run", "--preset", "render"],
    ]) {
      const result = await deploy(args, fakes)
      const name = args[2]
      expect(result.code).toBe(1)
      expect(result.stderr).toBe(
        `${failureText("HAMUR_E0120", `The "${name}" preset has no deploy command; see the deploy page for ${name}`)}\n`,
      )
    }
  })

  test("without --prebuilt it builds first", async () => {
    const result = await Bun.spawn([process.execPath, bin, "deploy", fixture.root, "--preset", "bun"], {
      stdout: "pipe",
      stderr: "pipe",
      env: withPath({ ...process.env, NO_COLOR: "1" }, fakes),
    })
    const [stdout, stderr, code] = await Promise.all([
      new Response(result.stdout).text(),
      new Response(result.stderr).text(),
      result.exited,
    ])
    expect(stdout).toContain("Built ")
    expect(code).toBe(1)
    expect(stderr).toBe(
      `${failureText("HAMUR_E0120", `The "bun" preset has no deploy command; see the deploy page for bun`)}\n`,
    )
  })
})

describe("hamur preview --check", () => {
  const ABOUT = { "app/pages/about.ts": `export default () => "<h1>about</h1>";` }
  const CONFIG = (preset: string, extra = "") =>
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: ${JSON.stringify(preset)}, routeRules: { "/about": { prerender: true } }${extra} }));`

  test("a healthy build prints one line per path and exits 0", async () => {
    const app = await fakeApp(ABOUT, CONFIG("node"))
    const built = await hamur(["build", app.root], { cwd: app.root, timeout: 30_000 })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    const result = await hamur(["preview", app.root, "--check"], { cwd: app.root, timeout: 60_000 })
    expect(result.code, result.stdout + result.stderr).toBe(0)
    expect(result.stdout).toBe("200 /\n200 /about\n")
  }, 90_000)

  test("a static build is checked in process", async () => {
    const app = await fakeApp(ABOUT, CONFIG("static"))
    const built = await hamur(["build", app.root], { cwd: app.root, timeout: 30_000 })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    const result = await hamur(["preview", app.root, "--check"], { cwd: app.root, timeout: 60_000 })
    expect(result.code, result.stdout + result.stderr).toBe(0)
    expect(result.stdout).toContain("200 /about\n")
  }, 90_000)

  test("a page that throws exits 1 with the status and the reason", async () => {
    const app = await fakeApp(
      { ...ABOUT, "app/pages/index.ts": `export default () => { throw new Error("boom"); };` },
      CONFIG("node"),
    )
    const built = await hamur(["build", app.root], { cwd: app.root, timeout: 30_000 })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    const result = await hamur(["preview", app.root, "--check"], { cwd: app.root, timeout: 60_000 })
    expect(result.code, result.stdout + result.stderr).toBe(1)
    expect(result.stdout).toContain("500 /\n")
    expect(result.stdout).toContain("Check failed: / answered 500\n")
  }, 90_000)

  test("a build with app.cdnURL prints where its files must be uploaded first", async () => {
    const app = await fakeApp(
      ABOUT,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "node", app: { cdnURL: "https://cdn.test/" } }));`,
    )
    const built = await hamur(["build", app.root], { cwd: app.root, timeout: 30_000 })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    const result = await hamur(["preview", app.root, "--check"], { cwd: app.root, timeout: 60_000 })
    expect(result.code, result.stdout + result.stderr).toBe(0)
    expect(result.stdout).toStartWith(
      "[hamur] app.cdnURL is set: pages load their files from https://cdn.test/; upload .output/public/_hamur/ there first\n",
    )
  }, 90_000)

  test("a preset without a local runner exits 1 and prints its preview command", async () => {
    const app = await fakeApp(ABOUT, CONFIG("cloudflare"))
    const built = await hamur(["build", app.root], { cwd: app.root, timeout: 30_000 })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    const result = await hamur(["preview", app.root, "--check"], { cwd: app.root, timeout: 60_000 })
    expect(result.code, result.stdout + result.stderr).toBe(1)
    expect(result.stderr).toBe(
      `${failureText("HAMUR_E0090", `hamur preview --check has no local runner for the "cloudflare" preset; its preview command is: bunx wrangler dev --config .output/wrangler.json`)}\n`,
    )
  }, 90_000)
})

test("hamur routes prints server routes then pages in match order, and --format json has the DevRouteTable as its result", async () => {
  const app = await fakeApp({
    "app/pages/about.ts": `export default () => "about";`,
    "app/pages/blog/[...slug].ts": `export default () => "rest";`,
    "app/pages/blog/[id].ts": `export default () => "post";`,
    "server/api/hello.get.ts": `import { defineHandler } from "hamur/server";\nexport const getHello = defineHandler({ route: "/api/hello", method: "GET", raw: true, handler: () => ({}) });\n`,
    "server/index.ts": `export { getHello } from "./api/hello.get.ts";\n`,
  })
  const text = await hamur(["routes", app.root])
  expect(text.code, text.stderr).toBe(0)
  const lines = text.stdout.trimEnd().split("\n")
  expect(lines[0]).toBe("Server routes:")
  expect(lines[1]).toMatch(/^ {2}GET {2}\/api\/hello {2}\S+ {2}server\/api\/hello\.get\.ts$/)
  expect(lines.indexOf("Pages:")).toBe(2)
  const pages = lines.slice(3).map((line) => line.trim().split(/\s+/))
  expect(pages.map(([kind, path, , file]) => [kind, path, file])).toEqual([
    ["PAGE", "/", "app/pages/index.ts"],
    ["PAGE", "/about", "app/pages/about.ts"],
    ["PAGE", "/blog/:id", "app/pages/blog/[id].ts"],
    ["PAGE", "/blog/**:slug", "app/pages/blog/[...slug].ts"],
  ])

  const json = await hamur(["routes", app.root, "--format", "json"])
  expect(json.code, json.stderr).toBe(0)
  expect(JSON.parse(json.stdout).schema).toBe("hamur.routes/1")
  const agent = await hamur(["routes", app.root, "--format", "agent"])
  expect(agent.stdout.split("\n")[0]).toBe("hamur routes: ok. no problems. 4 pages, 1 server route.")
  const table = JSON.parse(json.stdout).result as {
    pages: Array<{ name: string; path: string; file: string }>
    serverRoutes: Array<{ method: string; path: string }>
    routeRules: Record<string, unknown>
  }
  expect(Object.keys(table).sort()).toEqual(["pages", "routeRules", "serverRoutes"])
  expect(table.pages.map((page) => page.path)).toEqual(pages.map(([, path]) => path))
  expect(table.serverRoutes).toMatchObject([{ method: "GET", path: "/api/hello" }])
  expect(table.routeRules).toEqual({ "/_version.json": { headers: { "cache-control": "no-cache" } } })
})

test("hamur inspect prints a page's text after the transform chain of a build: the compiled output with the page's own imports, per target", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-inspect-"))
  try {
    await cp(join(import.meta.dir, "fixtures/keys-vue"), root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    const client = await hamur(["inspect", "app/pages/index.vue", root], { cwd: root, timeout: 120_000 })
    expect(client.code, client.stderr).toBe(0)
    expect(client.stdout).toContain("_sfc_main")
    expect(client.stdout).toContain("components/First.vue")
    expect(client.stdout).not.toContain("_hamur_component_")
    const server = await hamur(["inspect", "app/pages/index.vue", root, "--target", "server"], {
      cwd: root,
      timeout: 120_000,
    })
    expect(server.code, server.stderr).toBe(0)
    expect(server.stdout).toContain("components/First.vue")
    const missing = await hamur(["inspect", "app/pages/missing.vue", root], { cwd: root, timeout: 120_000 })
    expect(missing.code).toBe(1)
    expect(missing.stderr).toContain(
      "error: HAMUR_E0105 hamur inspect: app/pages/missing.vue is not a module of this app",
    )
    await expect(stat(join(root, ".output"))).rejects.toThrow()
    const target = await hamur(["inspect", "app/pages/index.vue", root, "--target", "worker"], { cwd: root })
    expect(target.code).toBe(2)
    expect(target.stderr).toContain('error: HAMUR_E0104 --target must be "client" or "server" (got "worker")')
    const none = await hamur(["inspect"], { cwd: root })
    expect(none.code).toBe(2)
    expect(none.stderr).toContain("error: HAMUR_E0103 hamur inspect needs a file such as app/pages/index.vue")
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}, 420_000)

describe("hamur upgrade", () => {
  const PACKAGE =
    '{\n  "name": "app",\n  "type": "module",\n  "dependencies": {\n    "@hamur/adapter-react": "^1.1.0",\n    "hamur": "^1.1.0",\n    "react": "^18.3.1",\n    "react-dom": "^18.3.1"\n  },\n  "devDependencies": {\n    "typescript": "^5.0.0"\n  }\n}\n'
  const upgraded = (version: string) =>
    PACKAGE.replace('"@hamur/adapter-react": "^1.1.0"', '"@hamur/adapter-react": "' + version + '"')
      .replace('"hamur": "^1.1.0"', '"hamur": "' + version + '"')
      .replace('"react": "^18.3.1"', '"react": "^19.3.0"')
      .replace('"react-dom": "^18.3.1"', '"react-dom": "^19.3.0"')
  const changelog = pkg.hamur.docsURL + "/changelog"
  const NOT_UPDATED = "AGENTS.md not updated; run hamur agents after the install"
  const FIX_HINT = "Then run hamur upgrade --fix to rewrite uses of deprecated APIs"
  const changes = [
    "@hamur/adapter-react 1.1.0 → 1.2.0",
    "hamur 1.1.0 → 1.2.0",
    "react ^18.3.1 → ^19.3.0",
    "react-dom ^18.3.1 → ^19.3.0",
  ]
  const requests: string[] = []
  let accept: string | null = null
  let server: ReturnType<typeof Bun.serve>
  let registry: string
  let fakes: string
  const dirs: string[] = []
  let logs = 0

  beforeAll(async () => {
    server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch(request) {
        const { pathname } = new URL(request.url)
        requests.push(pathname)
        if (pathname === "/hamur") {
          accept = request.headers.get("accept")
          return Response.json({
            name: "hamur",
            "dist-tags": { latest: "1.2.0", next: "2.0.0" },
            versions: { "1.1.0": {}, "1.2.0": {}, "2.0.0": {} },
          })
        }
        if (pathname === "/@hamur%2Fadapter-react") {
          const versions = Object.fromEntries(
            ["1.1.0", "1.2.0", "2.0.0"].map((version) => {
              const library = version === "1.1.0" ? "^18.3.0" : "^19.3.0"
              return [version, { peerDependencies: { hamur: "^" + version, react: library, "react-dom": library } }]
            }),
          )
          return Response.json({ name: "@hamur/adapter-react", "dist-tags": { latest: "1.2.0" }, versions })
        }
        if (pathname === "/bad/hamur") return Response.json({ hello: "world" })
        return new Response("missing", { status: 404 })
      },
    })
    registry = "http://127.0.0.1:" + server.port
    fakes = await mkdtemp(join(tmpdir(), "hamur-fake-pm-"))
    await fakeBin(fakes, "bun", FAKE_INSTALL)
  })

  afterAll(async () => {
    await server.stop(true)
    await Promise.all([fakes, ...dirs].map((dir) => rm(dir, { recursive: true, force: true })))
  })

  const exists = (path: string) =>
    stat(path).then(
      () => true,
      () => false,
    )

  async function app(): Promise<{
    root: string
    log: string
    env: (extra?: Record<string, string>) => Record<string, string>
  }> {
    const root = await mkdtemp(join(tmpdir(), "hamur-upgrade-"))
    dirs.push(root)
    await writeFile(join(root, "package.json"), PACKAGE)
    await mkdir(join(root, ".hamur/types"), { recursive: true })
    await writeFile(join(root, ".hamur/types/app.d.ts"), "export {};\n")
    const log = join(fakes, "install-" + ++logs + ".log")
    return {
      root,
      log,
      env: (extra = {}) => ({
        ...withPath(cleanEnv(), fakes, process.env.PATH ?? ""),
        npm_config_registry: registry,
        FAKE_LOG: log,
        ...extra,
      }),
    }
  }

  test("--dry-run makes the two requests, prints the package.json diff and the changes, and changes nothing", async () => {
    const { root, log, env } = await app()
    requests.length = 0
    const result = await hamur(["upgrade", root, "--dry-run"], { env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe(
      [
        "--- package.json",
        "+++ package.json",
        "@@ -2,10 +2,10 @@",
        '   "name": "app",',
        '   "type": "module",',
        '   "dependencies": {',
        '-    "@hamur/adapter-react": "^1.1.0",',
        '-    "hamur": "^1.1.0",',
        '-    "react": "^18.3.1",',
        '-    "react-dom": "^18.3.1"',
        '+    "@hamur/adapter-react": "1.2.0",',
        '+    "hamur": "1.2.0",',
        '+    "react": "^19.3.0",',
        '+    "react-dom": "^19.3.0"',
        "   },",
        '   "devDependencies": {',
        '     "typescript": "^5.0.0"',
        ...changes.map((line) => "would change " + line),
        "Changelog " + changelog,
        "",
      ].join("\n"),
    )
    expect(requests).toEqual(["/hamur", "/@hamur%2Fadapter-react"])
    expect(accept).toBe("application/vnd.npm.install-v1+json")
    expect(await Bun.file(join(root, "package.json")).text()).toBe(PACKAGE)
    expect(await exists(join(root, ".hamur"))).toBe(true)
    expect(await Bun.file(log).exists()).toBe(false)
  })

  test("without --dry-run it rewrites package.json, runs the package manager's install, removes .hamur and prints the changes", async () => {
    const { root, log, env } = await app()
    const result = await hamur(["upgrade", root], { env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe(
      [
        ...changes,
        "AGENTS.md left as it is: " + join(root, "node_modules/.bin/hamur") + " not found",
        "Changelog " + changelog,
        FIX_HINT,
        "",
      ].join("\n"),
    )
    expect(await Bun.file(join(root, "package.json")).text()).toBe(upgraded("1.2.0"))
    expect(await Bun.file(log).text()).toBe(realpathSync(root) + " install\n")
    expect(await exists(join(root, ".hamur"))).toBe(false)
    const again = await hamur(["upgrade", root, "--no-install"], { env: env() })
    expect(again).toEqual({ stdout: "Already on hamur 1.2.0\n", stderr: "", code: 0 })
    expect(await Bun.file(log).text()).toBe(realpathSync(root) + " install\n")
  })

  test("what the install writes into .hamur stays, and what was there before it goes", async () => {
    const { root, env } = await app()
    const result = await hamur(["upgrade", root], { env: env({ FAKE_TYPES: "1" }) })
    expect(result.code, result.stderr).toBe(0)
    expect(await readdir(join(root, ".hamur"))).toEqual(["tsconfig.json"])
  })

  test("it keeps .hamur while a live dev lock names it", async () => {
    const { root, env } = await app()
    await writeFile(
      join(root, ".hamur/dev.lock"),
      JSON.stringify({ version: 1, pid: process.pid, startedAt: new Date().toISOString() }),
    )
    const result = await hamur(["upgrade", root, "--no-install"], { env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe(
      [
        `Kept .hamur/: hamur dev runs there (pid ${process.pid}); run hamur dev stop and hamur cleanup`,
        ...changes,
        NOT_UPDATED,
        "Changelog " + changelog,
        FIX_HINT,
        "",
      ].join("\n"),
    )
    expect(await exists(join(root, ".hamur/types/app.d.ts"))).toBe(true)
  })

  test("the installed binary rewrites the agent rules block, and the step reports its line", async () => {
    const { root, env } = await app()
    await writeFile(
      join(root, "hamur.config.ts"),
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "react" }));\n',
    )
    await writeFile(
      join(root, "AGENTS.md"),
      "# app\n\nmine\n\n<!-- hamur:begin -->\nold rules\n<!-- hamur:end -->\n\nmore of mine\n",
    )
    await fakeBin(
      join(root, "node_modules/.bin"),
      "hamur",
      `await import(${JSON.stringify(pathToFileURL(bin).href)});\n`,
    )
    const dry = await hamur(["upgrade", root, "--dry-run"], { env: env() })
    expect(dry.code, dry.stderr).toBe(0)
    expect(dry.stdout).toContain("would change AGENTS.md\n")
    const without = await hamur(["upgrade", root, "--dry-run", "--no-install"], { env: env() })
    expect(without.stdout).not.toContain("AGENTS.md")
    const full = await hamur(["upgrade", root], { env: env() })
    expect(full.code, full.stderr).toBe(0)
    expect(full.stdout).toContain("Wrote AGENTS.md\n")
    const text = await Bun.file(join(root, "AGENTS.md")).text()
    expect(text).toStartWith("# app\n\nmine\n\n<!-- hamur:begin -->\n\n## Hamur\n")
    expect(text).toContain("`bun run typecheck`")
    expect(text).toContain("- Before you add a package, read the section")
    expect(text).toEndWith("<!-- hamur:end -->\n\nmore of mine\n")
  })

  test("a failed install exits 1 and says package.json was changed", async () => {
    const { root, env } = await app()
    const result = await hamur(["upgrade", root], { env: env({ FAKE_EXIT: "1" }) })
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      `${failureText("HAMUR_E0129", "Install failed: bun install exited with 1; package.json was changed, run it again")}\n`,
    )
    expect(await Bun.file(join(root, "package.json")).text()).toBe(upgraded("1.2.0"))
  })

  test("a run after a failed install does the steps that were left", async () => {
    const { root, log, env } = await app()
    expect((await hamur(["upgrade", root], { env: env({ FAKE_EXIT: "1" }) })).code).toBe(1)
    const dry = await hamur(["upgrade", root, "--dry-run"], { env: env() })
    expect(dry).toEqual({ stdout: "Already on hamur 1.2.0\n", stderr: "", code: 0 })
    const again = await hamur(["upgrade", root], { env: env() })
    expect(again.code, again.stderr).toBe(0)
    expect(again.stdout).toBe(
      [
        ...changes,
        "AGENTS.md left as it is: " + join(root, "node_modules/.bin/hamur") + " not found",
        "Changelog " + changelog,
        FIX_HINT,
        "",
      ].join("\n"),
    )
    expect(await Bun.file(log).text()).toBe((realpathSync(root) + " install\n").repeat(2))
    expect(await exists(join(root, ".hamur"))).toBe(false)
    const last = await hamur(["upgrade", root], { env: env() })
    expect(last.stdout).toBe("Already on hamur 1.2.0\n")
  })

  test("the typegen of an install leaves load files to upgrade --fix, and any other typegen fails on them", async () => {
    const { root } = await fakeApp({
      "app/pages/old.ts": 'export default () => "<p>hi</p>"\n',
      "app/pages/old.load.ts": "export const load = () => ({ name: 1 })\n",
    })
    const message = "HAMUR_E1507 load files are gone"
    const install = await hamur(["typegen", root], { env: { ...cleanEnv(), npm_lifecycle_event: "postinstall" } })
    expect(install.code, install.stderr).toBe(0)
    expect(install.stdout + install.stderr).toContain(message)
    expect(install.stdout + install.stderr).toContain("Run: hamur upgrade --fix")
    const own = await hamur(["typegen", root], { env: { ...cleanEnv(), npm_lifecycle_event: "typecheck" } })
    expect(own.code).toBe(1)
    expect(own.stderr).toContain(message)
  })

  test("a new major needs --major; --no-install runs no package manager", async () => {
    const { root, log, env } = await app()
    const refused = await hamur(["upgrade", root, "--to", "next"], { env: env() })
    expect(refused.code).toBe(1)
    expect(refused.stderr).toBe(
      failureText(
        "HAMUR_E0137",
        "hamur 2.0.0 has breaking changes since 1.1.0; read " + changelog + " and run hamur upgrade --major",
      ) + "\n",
    )
    expect(await Bun.file(join(root, "package.json")).text()).toBe(PACKAGE)
    expect(await exists(join(root, ".hamur"))).toBe(true)
    const major = await hamur(["upgrade", root, "--to", "next", "--major", "--no-install"], { env: env() })
    expect(major.code, major.stderr).toBe(0)
    expect(major.stdout).toContain("hamur 1.1.0 → 2.0.0\n")
    expect(await Bun.file(join(root, "package.json")).text()).toBe(upgraded("2.0.0"))
    expect(await Bun.file(log).exists()).toBe(false)
    expect(await exists(join(root, ".hamur"))).toBe(false)
  })

  test("--to takes an exact version, whose adapter's peer range the library already meets", async () => {
    const { root, env } = await app()
    const exact = await hamur(["upgrade", root, "--to", "1.1.0", "--no-install"], { env: env() })
    expect(exact.code, exact.stderr).toBe(0)
    expect(exact.stdout).toStartWith("@hamur/adapter-react ^1.1.0 → 1.1.0\nhamur ^1.1.0 → 1.1.0\n")
    await writeFile(join(root, "package.json"), PACKAGE)
    const unknown = await hamur(["upgrade", root, "--to", "9.9.9"], { env: env() })
    expect(unknown.code).toBe(1)
    expect(unknown.stderr).toBe(`${failureText("HAMUR_E0117", 'hamur has no version "9.9.9"')}\n`)
    expect(await Bun.file(join(root, "package.json")).text()).toBe(PACKAGE)
  })

  test("a failed request and an answer that is not a package exit 1 with their lines", async () => {
    const { root, env } = await app()
    const missing = await hamur(["upgrade", root, "--dry-run"], {
      env: env({ npm_config_registry: registry + "/missing" }),
    })
    expect(missing.code).toBe(1)
    expect(missing.stderr).toBe(
      failureText("HAMUR_E0113", "Cannot reach " + registry + "/missing: 404 Not Found") + "\n",
    )
    const bad = await hamur(["upgrade", root, "--dry-run"], { env: env({ npm_config_registry: registry + "/bad" }) })
    expect(bad.code).toBe(1)
    expect(bad.stderr).toBe(
      failureText("HAMUR_E0135", registry + "/bad did not answer with a package for hamur") + "\n",
    )
  })

  test("a @hamur/* package the registry does not have stops before anything is written", async () => {
    const { root, env } = await app()
    const text = PACKAGE.replace('"hamur": "^1.1.0",', '"@hamur/i18n": "^1.1.0",\n    "hamur": "^1.1.0",')
    await writeFile(join(root, "package.json"), text)
    const result = await hamur(["upgrade", root, "--no-install"], { env: env() })
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(`${failureText("HAMUR_E0231", "No version of @hamur/i18n accepts hamur 1.2.0")}\n`)
    expect(await Bun.file(join(root, "package.json")).text()).toBe(text)
  })

  test("a UI library beside the adapter is not asked about and keeps its range", async () => {
    const { root, env } = await app()
    const text = PACKAGE.replace('"hamur": "^1.1.0",', '"@hamur/ui-react": "^0.3.0",\n    "hamur": "^1.1.0",')
    await writeFile(join(root, "package.json"), text)
    requests.length = 0
    const result = await hamur(["upgrade", root, "--no-install"], { env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(requests).toEqual(["/hamur", "/@hamur%2Fadapter-react"])
    expect(await Bun.file(join(root, "package.json")).text()).toBe(
      upgraded("1.2.0").replace('"hamur": "1.2.0",', '"@hamur/ui-react": "^0.3.0",\n    "hamur": "1.2.0",'),
    )
  })

  test("a target older than the app's ranges needs --major", async () => {
    const { root, env } = await app()
    await writeFile(join(root, "package.json"), upgraded("1.2.0"))
    const result = await hamur(["upgrade", root, "--to", "1.1.0", "--no-install"], { env: env() })
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      `${failureText("HAMUR_E0136", "hamur 1.1.0 is older than 1.2.0 in package.json; run hamur upgrade --to 1.1.0 --major to move back")}\n`,
    )
    expect(await Bun.file(join(root, "package.json")).text()).toBe(upgraded("1.2.0"))
  })

  test("a hamur entry that is no version range is refused, and @hamur/* packages without hamur too", async () => {
    const { root, env } = await app()
    await writeFile(join(root, "package.json"), '{ "dependencies": { "hamur": "workspace:*" } }\n')
    const result = await hamur(["upgrade", root], { env: env() })
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      failureText(
        "HAMUR_E0134",
        "hamur in " +
          join(root, "package.json") +
          " is not a version range (workspace:*); hamur upgrade changes version ranges only",
      ) + "\n",
    )
    await writeFile(join(root, "package.json"), '{ "dependencies": { "@hamur/adapter-react": "^1.1.0" } }\n')
    const alone = await hamur(["upgrade", root], { env: env() })
    expect(alone.code).toBe(1)
    expect(alone.stderr).toBe(
      failureText(
        "HAMUR_E0230",
        "No hamur in " +
          join(root, "package.json") +
          "; hamur upgrade picks the @hamur/* versions that accept a hamur version, so add hamur first",
      ) + "\n",
    )
  })

  test("optionalDependencies move too; a peerDependencies entry and an override are named and left", async () => {
    const { root, env } = await app()
    await writeFile(
      join(root, "package.json"),
      '{\n  "optionalDependencies": { "hamur": "^1.1.0" },\n  "peerDependencies": { "hamur": "^1.1.0" },\n  "overrides": { "hamur": "1.1.0" }\n}\n',
    )
    const result = await hamur(["upgrade", root, "--no-install"], { env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toContain(
      'peerDependencies "hamur" is left as it is; check it\noverrides "hamur" is left as it is; check it\n',
    )
    expect(await Bun.file(join(root, "package.json")).text()).toBe(
      '{\n  "optionalDependencies": { "hamur": "1.2.0" },\n  "peerDependencies": { "hamur": "^1.1.0" },\n  "overrides": { "hamur": "1.1.0" }\n}\n',
    )
  })

  test("a registry URL with user:password@ never shows them", async () => {
    const { root, env } = await app()
    const result = await hamur(["upgrade", root, "--dry-run"], {
      env: env({ npm_config_registry: registry.replace("http://", "http://me:secret@") + "/missing" }),
    })
    expect(result.code).toBe(1)
    expect(result.stderr).toStartWith("error: HAMUR_E0113 Cannot reach " + registry + "/missing: ")
    expect(result.stderr).not.toContain("secret")
  })

  test("an app without hamur packages is refused", async () => {
    const { root, env } = await app()
    await writeFile(join(root, "package.json"), '{ "name": "app", "dependencies": { "react": "^19.3.0" } }\n')
    const result = await hamur(["upgrade", root], { env: env() })
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      failureText("HAMUR_E0133", "No hamur or @hamur/* package in " + join(root, "package.json")) + "\n",
    )
  })
})

describe("hamur upgrade with one version for every package", () => {
  type Versions = Record<string, { hamur?: string; peers?: Record<string, string>; deprecated?: string }>
  const changelog = pkg.hamur.docsURL + "/changelog"
  let world: Record<string, Versions> = {}
  let server: ReturnType<typeof Bun.serve>
  let registry: string
  const dirs: string[] = []

  const exact = (versions: string[]): Versions =>
    Object.fromEntries(versions.map((version) => [version, { hamur: version }]))
  const standard = (): Record<string, Versions> => ({
    hamur: { "0.0.9": {}, "0.0.10": {}, "0.1.0": {} },
    "@hamur/adapter-react": {
      "0.0.4": { hamur: ">=0.0.4 <0.1.0" },
      "0.0.5": { hamur: ">=0.0.10 <0.1.0" },
      "0.0.6": { hamur: ">=0.1.0 <0.2.0" },
    },
    "@hamur/auth": exact(["0.0.9", "0.0.10", "0.1.0"]),
  })

  beforeAll(() => {
    server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch(request) {
        const name = decodeURIComponent(new URL(request.url).pathname.slice(1))
        const versions = world[name]
        if (!versions) return new Response("missing", { status: 404 })
        const latest = Object.keys(versions)
          .filter((version) => !version.includes("-"))
          .sort((a, b) => Bun.semver.order(a, b))
          .at(-1)!
        return Response.json({
          name,
          "dist-tags": { latest },
          versions: Object.fromEntries(
            Object.entries(versions).map(([version, { hamur, peers, deprecated }]) => [
              version,
              {
                name,
                version,
                ...(hamur || peers ? { peerDependencies: { ...(hamur ? { hamur } : {}), ...peers } } : {}),
                ...(deprecated ? { deprecated } : {}),
              },
            ]),
          ),
        })
      },
    })
    registry = "http://127.0.0.1:" + server.port
  })

  afterAll(async () => {
    await server.stop(true)
    await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
  })

  async function upgrade(dependencies: Record<string, string>, args: string[] = []) {
    const root = await mkdtemp(join(tmpdir(), "hamur-upgrade-own-"))
    dirs.push(root)
    const text = JSON.stringify({ name: "app", dependencies }, null, 2) + "\n"
    await writeFile(join(root, "package.json"), text)
    const result = await hamur(["upgrade", root, "--no-install", ...args], {
      env: { ...cleanEnv(), npm_config_registry: registry },
    })
    const after = JSON.parse(await Bun.file(join(root, "package.json")).text()).dependencies
    return { ...result, before: text, after, unchanged: (await Bun.file(join(root, "package.json")).text()) === text }
  }

  const app = { hamur: "^0.0.9", "@hamur/adapter-react": "^0.0.4", "@hamur/auth": "^0.0.9" }

  test("a patch of hamur moves each package to the target, or its newest version that accepts it, with no --major", async () => {
    world = standard()
    const result = await upgrade(app, ["--to", "0.0.10"])
    expect(result.code, result.stderr).toBe(0)
    expect(result.after).toEqual({ hamur: "0.0.10", "@hamur/adapter-react": "0.0.5", "@hamur/auth": "0.0.10" })
    expect(result.stdout).toStartWith(
      "hamur 0.0.9 → 0.0.10\n@hamur/adapter-react 0.0.4 → 0.0.5\n@hamur/auth 0.0.9 → 0.0.10\n",
    )
  })

  test("a package whose newest version still accepts the target is written exact", async () => {
    world = standard()
    world["@hamur/adapter-react"] = { "0.0.4": { hamur: ">=0.0.4 <0.1.0" } }
    const result = await upgrade(app, ["--to", "0.0.10"])
    expect(result.code, result.stderr).toBe(0)
    expect(result.after["@hamur/adapter-react"]).toBe("0.0.4")
    expect(result.stdout).toContain("@hamur/adapter-react ^0.0.4 → 0.0.4\n")
  })

  test("a new minor below 1.0 needs --major, and with it every package moves", async () => {
    world = standard()
    const refused = await upgrade(app, ["--to", "0.1.0"])
    expect(refused.code).toBe(1)
    expect(refused.stderr).toBe(
      failureText(
        "HAMUR_E0137",
        "hamur 0.1.0 has breaking changes since 0.0.9; read " + changelog + " and run hamur upgrade --major",
      ) + "\n",
    )
    expect(refused.unchanged).toBe(true)
    const moved = await upgrade(app, ["--to", "0.1.0", "--major"])
    expect(moved.code, moved.stderr).toBe(0)
    expect(moved.after).toEqual({ hamur: "0.1.0", "@hamur/adapter-react": "0.0.6", "@hamur/auth": "0.1.0" })
  })

  test("--major leaves the UI libraries, also where they have a version of the target's number", async () => {
    world = standard()
    const ui = { "@hamur/ui-react": "^0.7.0", "@hamur/emoji-data": "^0.7.0", "@hamur/phone-data": "^0.7.0" }
    for (const name of Object.keys(ui)) world[name] = { "0.1.0": {}, "0.7.0": {} }
    const moved = await upgrade({ ...app, ...ui }, ["--to", "0.1.0", "--major"])
    expect(moved.code, moved.stderr).toBe(0)
    expect(moved.after).toEqual({ hamur: "0.1.0", "@hamur/adapter-react": "0.0.6", "@hamur/auth": "0.1.0", ...ui })
    expect(moved.stdout).not.toMatch(/@hamur\/(?:ui-react|emoji-data|phone-data)/)
  })

  test("a deprecated version and a prerelease are passed over", async () => {
    world = standard()
    world["@hamur/adapter-react"]!["0.0.7"] = { hamur: ">=0.0.10 <0.1.0", deprecated: "broken" }
    world["@hamur/adapter-react"]!["0.0.8-rc.1"] = { hamur: ">=0.0.10 <0.1.0" }
    const result = await upgrade(app, ["--to", "0.0.10"])
    expect(result.code, result.stderr).toBe(0)
    expect(result.after["@hamur/adapter-react"]).toBe("0.0.5")
  })

  test("no version that accepts the target exits 1 and changes nothing", async () => {
    world = standard()
    world["@hamur/icon"] = { "0.0.3": { hamur: ">=0.0.3 <0.1.0" } }
    const result = await upgrade({ ...app, "@hamur/icon": "^0.0.3" }, ["--to", "0.1.0", "--major"])
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(`${failureText("HAMUR_E0231", "No version of @hamur/icon accepts hamur 0.1.0")}\n`)
    expect(result.unchanged).toBe(true)
  })

  test("two picks that do not fit each other exit 1 and change nothing", async () => {
    world = standard()
    world["@hamur/fumadocs"] = { "0.0.4": { peers: { "@hamur/adapter-react": ">=0.0.6 <0.1.0" } } }
    const result = await upgrade({ ...app, "@hamur/fumadocs": "^0.0.4" }, ["--to", "0.0.10"])
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      failureText(
        "HAMUR_E0232",
        "@hamur/fumadocs 0.0.4 needs @hamur/adapter-react >=0.0.6 <0.1.0, and hamur 0.0.10 takes @hamur/adapter-react 0.0.5",
      ) + "\n",
    )
    expect(result.unchanged).toBe(true)
  })

  test("a pick older than the app's range, or past its minor, needs --major", async () => {
    world = standard()
    world["@hamur/icon"] = {
      "0.0.3": { hamur: ">=0.0.3 <0.1.0" },
      "0.0.4": { hamur: ">=0.0.4 <0.1.0", deprecated: "broken" },
    }
    const older = await upgrade({ ...app, "@hamur/icon": "^0.0.4" }, ["--to", "0.0.10"])
    expect(older.code).toBe(1)
    expect(older.stderr).toBe(
      failureText(
        "HAMUR_E0136",
        "@hamur/icon 0.0.3 is older than 0.0.4 in package.json; run hamur upgrade --to 0.0.10 --major to move back",
      ) + "\n",
    )
    world["@hamur/icon"] = { "0.0.4": { hamur: ">=0.0.4 <0.1.0" }, "0.1.0": { hamur: ">=0.0.10 <0.1.0" } }
    const breaking = await upgrade({ ...app, "@hamur/icon": "^0.0.4" }, ["--to", "0.0.10"])
    expect(breaking.code).toBe(1)
    expect(breaking.stderr).toBe(
      failureText(
        "HAMUR_E0137",
        "@hamur/icon 0.1.0 has breaking changes since 0.0.4; read " + changelog + " and run hamur upgrade --major",
      ) + "\n",
    )
    expect(breaking.unchanged).toBe(true)
  })

  test("every package of the target moves to it exactly, and the lines name each move", async () => {
    world = {
      hamur: { "0.0.9": {}, "0.1.0": {} },
      "@hamur/adapter-react": exact(["0.0.7", "0.1.0"]),
      "@hamur/auth": exact(["0.0.9", "0.1.0"]),
    }
    const result = await upgrade({ hamur: "^0.0.9", "@hamur/adapter-react": "^0.0.7", "@hamur/auth": "^0.0.9" }, [
      "--major",
    ])
    expect(result.code, result.stderr).toBe(0)
    expect(result.after).toEqual({ hamur: "0.1.0", "@hamur/adapter-react": "0.1.0", "@hamur/auth": "0.1.0" })
    expect(result.stdout).toStartWith(
      "hamur 0.0.9 → 0.1.0\n@hamur/adapter-react 0.0.7 → 0.1.0\n@hamur/auth 0.0.9 → 0.1.0\n",
    )
  })

  test("a range of the target's own version is rewritten exact, and the same app again is already on it", async () => {
    world = { hamur: { "0.1.0": {} }, "@hamur/adapter-react": exact(["0.1.0"]) }
    const first = await upgrade({ hamur: "^0.1.0", "@hamur/adapter-react": "^0.1.0" })
    expect(first.code, first.stderr).toBe(0)
    expect(first.after).toEqual({ hamur: "0.1.0", "@hamur/adapter-react": "0.1.0" })
    expect(first.stdout).toStartWith("hamur ^0.1.0 → 0.1.0\n@hamur/adapter-react ^0.1.0 → 0.1.0\n")
    const again = await upgrade({ hamur: "0.1.0", "@hamur/adapter-react": "0.1.0" })
    expect(again.stdout).toBe("Already on hamur 0.1.0\n")
    expect(again.unchanged).toBe(true)
  })

  test("--to 0.0.9 --major picks a package published before the target's own version", async () => {
    world = {
      hamur: { "0.0.9": {}, "0.1.0": {} },
      "@hamur/adapter-react": { "0.0.7": { hamur: ">=0.0.8 <0.1.0" }, "0.1.0": { hamur: "0.1.0" } },
    }
    const result = await upgrade({ hamur: "^0.1.0", "@hamur/adapter-react": "^0.1.0" }, ["--to", "0.0.9", "--major"])
    expect(result.code, result.stderr).toBe(0)
    expect(result.after).toEqual({ hamur: "0.0.9", "@hamur/adapter-react": "0.0.7" })
  })

  test("a deprecated version of the target falls back to the newest version that accepts it", async () => {
    world = {
      hamur: { "0.0.9": {}, "0.1.0": {} },
      "@hamur/adapter-react": {
        "0.0.7": { hamur: ">=0.0.8 <0.2.0" },
        "0.1.0": { hamur: "0.1.0", deprecated: "broken" },
      },
    }
    const result = await upgrade({ hamur: "^0.0.9", "@hamur/adapter-react": "^0.0.7" }, ["--major"])
    expect(result.code, result.stderr).toBe(0)
    expect(result.after).toEqual({ hamur: "0.1.0", "@hamur/adapter-react": "0.0.7" })
  })

  test("create-hamur moves with the rest", async () => {
    world = { hamur: { "0.1.0": {} }, "create-hamur": exact(["0.1.0"]) }
    const result = await upgrade({ hamur: "^0.1.0", "create-hamur": "^0.1.0" })
    expect(result.code, result.stderr).toBe(0)
    expect(result.after).toEqual({ hamur: "0.1.0", "create-hamur": "0.1.0" })
  })

  test("--dry-run prints the diff and changes nothing", async () => {
    world = standard()
    const root = await mkdtemp(join(tmpdir(), "hamur-upgrade-own-"))
    dirs.push(root)
    const text = JSON.stringify({ name: "app", dependencies: app }, null, 2) + "\n"
    await writeFile(join(root, "package.json"), text)
    const result = await hamur(["upgrade", root, "--dry-run", "--to", "0.0.10"], {
      env: { ...cleanEnv(), npm_config_registry: registry },
    })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe(
      [
        "--- package.json",
        "+++ package.json",
        "@@ -1,8 +1,8 @@",
        " {",
        '   "name": "app",',
        '   "dependencies": {',
        '-    "hamur": "^0.0.9",',
        '-    "@hamur/adapter-react": "^0.0.4",',
        '-    "@hamur/auth": "^0.0.9"',
        '+    "hamur": "0.0.10",',
        '+    "@hamur/adapter-react": "0.0.5",',
        '+    "@hamur/auth": "0.0.10"',
        "   }",
        " }",
        "would change hamur 0.0.9 → 0.0.10",
        "would change @hamur/adapter-react 0.0.4 → 0.0.5",
        "would change @hamur/auth 0.0.9 → 0.0.10",
        "Changelog " + changelog,
        "",
      ].join("\n"),
    )
    expect(await Bun.file(join(root, "package.json")).text()).toBe(text)
  })
})

describe("hamur cleanup", () => {
  const DIRS = [".hamur", ".output", "node_modules/.cache/hamur"]
  const exists = (path: string) =>
    stat(path).then(
      () => true,
      () => false,
    )
  const fill = async (root: string) => {
    for (const dir of DIRS) {
      await mkdir(join(root, dir, "sub"), { recursive: true })
      await writeFile(join(root, dir, "sub/file"), "x")
    }
  }

  test("lists, then removes, buildDir, outputDir and cacheDir; --dry-run removes nothing; then there is nothing to clean", async () => {
    const app = await fakeApp({})
    await fill(app.root)
    const dry = await hamur(["cleanup", app.root, "--dry-run"])
    expect(dry.code, dry.stderr).toBe(0)
    expect(dry.stdout).toBe(DIRS.map((dir) => "Would remove " + dir + "\n").join(""))
    for (const dir of DIRS) expect(await exists(join(app.root, dir, "sub/file"))).toBe(true)
    const result = await hamur(["cleanup", app.root])
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe(DIRS.map((dir) => "Removed " + dir + "\n").join(""))
    for (const dir of DIRS) expect(await exists(join(app.root, dir))).toBe(false)
    expect(await exists(join(app.root, "node_modules/hamur/package.json"))).toBe(true)
    const none = await hamur(["cleanup", app.root])
    expect(none.stdout).toBe("Nothing to clean\n")
  })

  test("a config that does not load cleans the default directories with a line saying so", async () => {
    const app = await fakeApp({}, "export default {\n")
    await fill(app.root)
    const result = await hamur(["cleanup", app.root])
    expect(result.code, result.stderr).toBe(0)
    expect(result.stderr).toContain("[hamur] HAMUR_W0198 Config not loaded (")
    expect(result.stderr).toContain("); cleaning the default directories")
    expect(result.stdout).toBe(DIRS.map((dir) => "Removed " + dir + "\n").join(""))
  })

  test("a symbolic link is refused before anything is removed, and its target is left", async () => {
    const app = await fakeApp({})
    await fill(app.root)
    const elsewhere = await mkdtemp(join(tmpdir(), "hamur-cleanup-target-"))
    try {
      await writeFile(join(elsewhere, "keep"), "x")
      await rm(join(app.root, ".output"), { recursive: true })
      await symlink(elsewhere, join(app.root, ".output"))
      const result = await hamur(["cleanup", app.root])
      expect(result.code).toBe(1)
      expect(result.stderr).toContain(
        `${failureText("HAMUR_E0186", "Refusing to remove .output: it is a symbolic link")}\n`,
      )
      expect(await exists(join(elsewhere, "keep"))).toBe(true)
      expect(await exists(join(app.root, ".hamur/sub/file"))).toBe(true)
    } finally {
      await rm(elsewhere, { recursive: true, force: true })
    }
  })

  test("a directory that holds node_modules is refused, and a directory inside a removed one is not listed", async () => {
    const held = await fakeApp(
      {},
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "fake", outputDir: "node_modules" }));',
    )
    await fill(held.root)
    const refused = await hamur(["cleanup", held.root])
    expect(refused.code).toBe(1)
    expect(refused.stderr).toContain(
      `${failureText("HAMUR_E0186", "Refusing to remove node_modules: it holds node_modules")}\n`,
    )
    expect(await exists(join(held.root, ".hamur/sub/file"))).toBe(true)
    const nested = await fakeApp(
      {},
      "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "fake", cacheDir: ".hamur/cache" }));',
    )
    await fill(nested.root)
    await mkdir(join(nested.root, ".hamur/cache"), { recursive: true })
    const result = await hamur(["cleanup", nested.root])
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe("Removed .hamur\nRemoved .output\n")
  })

  test("a directory outside the root is refused before anything is removed", async () => {
    const outside = await mkdtemp(join(tmpdir(), "hamur-cleanup-outside-"))
    try {
      await writeFile(join(outside, "keep"), "x")
      const app = await fakeApp(
        {},
        "import { defineConfig } from " +
          DEFINE_CONFIG +
          '\nexport default defineConfig(() => ({ framework: "fake", outputDir: ' +
          JSON.stringify(outside) +
          " }));",
      )
      await fill(app.root)
      const result = await hamur(["cleanup", app.root])
      expect(result.code).toBe(1)
      expect(result.stderr).toContain("error: HAMUR_E0186 Refusing to remove " + outside + ": it is outside ")
      expect(await exists(join(outside, "keep"))).toBe(true)
      expect(await exists(join(app.root, ".hamur/sub/file"))).toBe(true)
    } finally {
      await rm(outside, { recursive: true, force: true })
    }
  })
})

test("hamur info prints a listed @hamur/* package out of step with hamur under Warnings:", async () => {
  const app = await fakeApp({
    "package.json": JSON.stringify({
      name: "fixture",
      type: "module",
      dependencies: { "@hamur/adapter-fake": "^1.0.0" },
    }),
    "node_modules/@hamur/adapter-fake/package.json": JSON.stringify({
      name: "@hamur/adapter-fake",
      version: "1.0.0",
      type: "module",
      exports: { "./adapter": "./adapter.js", "./client": "./client.js", "./server": "./server.js" },
      peerDependencies: { hamur: ">=99.0.0 <99.1.0" },
    }),
  })
  const result = await hamur(["info", app.root])
  expect(result.code, result.stderr).toBe(0)
  expect(result.stdout).toContain(
    "Warnings:\n  " +
      diagnostic(
        "HAMUR_W1184",
        "@hamur/adapter-fake 1.0.0 and hamur " +
          pkg.version +
          " are out of step (it accepts hamur >=99.0.0 <99.1.0); run hamur upgrade",
      ) +
      "\n",
  )
})

describe("hamur module add and hamur module search", () => {
  const dirs: string[] = []
  const core = pkg.hamur.templateVersions["@hamur/i18n"]
  let fakes: string
  let logs = 0
  let registry: ReturnType<typeof Bun.serve> | undefined
  const requests: string[] = []

  beforeAll(async () => {
    fakes = await mkdtemp(join(tmpdir(), "hamur-fake-pm-"))
    await fakeBin(
      fakes,
      "bun",
      FAKE_INSTALL +
        `const { readFileSync, writeFileSync } = await import("node:fs");
const manifest = readFileSync("package.json", "utf8");
writeFileSync("package.json", manifest.replace(/"dependencies": \\{\\n/, (line) => line + '    "@hamur/i18n": "${core}",\\n'));
`,
    )
    registry = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      fetch(request) {
        const url = new URL(request.url)
        requests.push(url.pathname + url.search)
        if (url.pathname === "/bad/-/v1/search") return Response.json({ hello: "world" })
        return Response.json({
          objects: [
            { package: { name: "@acme/hamur-seo", version: "1.0.0", description: "Search things" } },
            { package: { name: "@hamur/i18n", version: "9.9.9", description: "Duplicate of the first-party entry" } },
          ],
        })
      },
    })
  })

  afterAll(async () => {
    await registry?.stop(true)
    await Promise.all([fakes, ...dirs].map((dir) => rm(dir, { recursive: true, force: true })))
  })

  async function app(
    config?: string,
  ): Promise<{ dir: string; log: string; env: (extra?: Record<string, string>) => Record<string, string> }> {
    const parent = await mkdtemp(join(tmpdir(), "hamur-module-"))
    dirs.push(parent)
    const dir = join(parent, "app")
    const init = await hamur(["init", dir, "--framework", "react"], { cwd: parent })
    expect(init.code, init.stdout + init.stderr).toBe(0)
    await linkPackages(dir)
    if (config !== undefined) await writeFile(join(dir, "hamur.config.ts"), config)
    const log = join(fakes, "install-" + ++logs + ".log")
    const env = (extra: Record<string, string> = {}) => ({
      ...withPath(cleanEnv(), fakes, process.env.PATH ?? ""),
      FAKE_LOG: log,
      npm_config_registry: "http://127.0.0.1:" + registry!.port,
      ...extra,
    })
    return { dir, log, env }
  }

  const read = (dir: string, file: string) => Bun.file(join(dir, file)).text()
  const head = 'import { defineConfig } from "hamur";\n\n'

  test("--dry-run prints the config and package.json diffs and changes nothing", async () => {
    const { dir, log, env } = await app()
    const config = await read(dir, "hamur.config.ts")
    const manifest = await read(dir, "package.json")
    const result = await hamur(["module", "add", "i18n", "--dry-run"], { cwd: dir, env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toContain("--- hamur.config.ts\n+++ hamur.config.ts\n")
    expect(result.stdout).toContain('+import i18n from "@hamur/i18n"\n')
    expect(result.stdout).toContain(
      '+export default defineConfig(() => ({ framework: "react", use: [devtools(), i18n({ locales: ["en"], defaultLocale: "en" })] }))\n',
    )
    expect(result.stdout).toContain("--- package.json\n+++ package.json\n")
    expect(result.stdout).toContain('+    "@hamur/i18n": "' + core + '",\n')
    expect(await read(dir, "hamur.config.ts")).toBe(config)
    expect(await read(dir, "package.json")).toBe(manifest)
    expect(await Bun.file(log).exists()).toBe(false)
  })

  test("without the flag it installs in one call, lists the module in the config, and a second run is a no-op", async () => {
    const { dir, log, env } = await app()
    const result = await hamur(["module", "add", "i18n", "@hamur/seo"], { cwd: dir, env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe("Added @hamur/i18n to hamur.config.ts\nAdded @hamur/seo to hamur.config.ts\n")
    expect((await Bun.file(log).text()).split("\n").filter(Boolean)).toHaveLength(1)
    expect(await Bun.file(log).text()).toEndWith(" add -E @hamur/i18n@" + core + " @hamur/seo@" + core + "\n")
    const listed =
      'import devtools from "@hamur/devtools"\nimport i18n from "@hamur/i18n"\nimport seo from "@hamur/seo"\n\nexport default defineConfig(() => ({ framework: "react", use: [devtools(), i18n({ locales: ["en"], defaultLocale: "en" }), seo()] }))\n'
    expect(await read(dir, "hamur.config.ts")).toContain(listed)
    expect(await read(dir, "package.json")).toContain('"@hamur/i18n": "' + core + '"')
    const again = await hamur(["module", "add", "i18n", "@hamur/seo", "--no-install"], { cwd: dir, env: env() })
    expect(again.code, again.stderr).toBe(0)
    expect(again.stdout).toBe("@hamur/i18n is already in use\n@hamur/seo is already in use\n")
    expect(await read(dir, "hamur.config.ts")).toContain(listed)
  })

  test("a first-party module and another package are one install where the manager writes the version it is given, and npm installs the other first", async () => {
    const { dir, log, env } = await app()
    const config = await read(dir, "hamur.config.ts")
    const calls: string[] = []
    for (const [manager, lockfile] of [
      ["bun", "bun.lock"],
      ["npm", "package-lock.json"],
      ["pnpm", "pnpm-lock.yaml"],
      ["yarn", "yarn.lock"],
    ] as const) {
      await fakeBin(fakes, manager, FAKE_INSTALL)
      await writeFile(join(dir, lockfile), "")
      const result = await hamur(["module", "add", "@hamur/seo", "@acme/theme"], { cwd: dir, env: env() })
      expect(result.code, manager + ": " + result.stderr).toBe(0)
      await rm(join(dir, lockfile))
      await writeFile(join(dir, "hamur.config.ts"), config)
      calls.push((await Bun.file(log).text()).replace(/^\S+ /gm, ""))
      await rm(log)
    }
    expect(calls).toEqual([
      "add @hamur/seo@" + core + " @acme/theme\n",
      "install @acme/theme\ninstall -E @hamur/seo@" + core + "\n",
      "add @hamur/seo@" + core + " @acme/theme\n",
      "add @hamur/seo@" + core + " @acme/theme\n",
    ])
  })

  test("a failed install exits 1 and leaves the config untouched", async () => {
    const { dir, env } = await app()
    const config = await read(dir, "hamur.config.ts")
    const result = await hamur(["module", "add", "i18n"], { cwd: dir, env: env({ FAKE_EXIT: "1" }) })
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      `${failureText("HAMUR_E0129", `Install failed: bun add -E @hamur/i18n@${core} exited with 1`)}\n`,
    )
    expect(await read(dir, "hamur.config.ts")).toBe(config)
  })

  test("--no-install writes the dependency and does not run the package manager", async () => {
    const { dir, log, env } = await app()
    const result = await hamur(["module", "add", "@acme/seo", "--no-install"], { cwd: dir, env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(await read(dir, "package.json")).toContain('"@acme/seo": "latest"')
    expect(await Bun.file(log).exists()).toBe(false)
  })

  test("a config that is not export default defineConfig prints the line and exits 0", async () => {
    const { dir, env } = await app(
      head + 'const c = defineConfig(() => ({ framework: "react" }));\nexport default c;\n',
    )
    const result = await hamur(["module", "add", "i18n"], { cwd: dir, env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe(
      'Add i18n({ locales: ["en"], defaultLocale: "en" }) to use in hamur.config.ts, with import i18n from "@hamur/i18n"\n',
    )
    expect(await read(dir, "hamur.config.ts")).toBe(
      head + 'const c = defineConfig(() => ({ framework: "react" }));\nexport default c;\n',
    )
  })

  test("one-line and multi-line arrays keep their style, and a missing use key is added first", async () => {
    const single = await app(
      "import { defineConfig } from 'hamur';\nimport seo from '@hamur/seo';\n\nexport default defineConfig(() => ({ framework: 'react', use: [seo()] }));\n",
    )
    expect((await hamur(["module", "add", "i18n", "--no-install"], { cwd: single.dir, env: single.env() })).code).toBe(
      0,
    )
    expect(await read(single.dir, "hamur.config.ts")).toBe(
      "import { defineConfig } from 'hamur';\nimport seo from '@hamur/seo';\nimport i18n from '@hamur/i18n';\n\nexport default defineConfig(() => ({ framework: 'react', use: [seo(), i18n({ locales: ['en'], defaultLocale: 'en' })] }));\n",
    )

    const multi = await app(
      'import { defineConfig } from "hamur";\nimport seo from "@hamur/seo";\nimport db from "@hamur/db";\n\nexport default defineConfig(() => ({\n  framework: "react",\n  use: [\n    seo(),\n    db(),\n  ],\n}));\n',
    )
    expect((await hamur(["module", "add", "i18n", "--no-install"], { cwd: multi.dir, env: multi.env() })).code).toBe(0)
    expect(await read(multi.dir, "hamur.config.ts")).toBe(
      'import { defineConfig } from "hamur";\nimport seo from "@hamur/seo";\nimport db from "@hamur/db";\nimport i18n from "@hamur/i18n";\n\nexport default defineConfig(() => ({\n  framework: "react",\n  use: [\n    seo(),\n    db(),\n    i18n({ locales: ["en"], defaultLocale: "en" }),\n  ],\n}));\n',
    )

    const none = await app(head + 'export default defineConfig(() => ({\n  framework: "react",\n}));\n')
    expect((await hamur(["module", "add", "i18n", "--no-install"], { cwd: none.dir, env: none.env() })).code).toBe(0)
    expect(await read(none.dir, "hamur.config.ts")).toBe(
      'import { defineConfig } from "hamur";\nimport i18n from "@hamur/i18n";\n\nexport default defineConfig(() => ({\n  use: [i18n({ locales: ["en"], defaultLocale: "en" })],\n  framework: "react",\n}));\n',
    )
  })

  test("a first-party module that does not support the library is refused before anything changes", async () => {
    const { dir, log, env } = await app()
    const config = await read(dir, "hamur.config.ts")
    const manifest = await read(dir, "package.json")
    const result = await hamur(["module", "add", "alpine"], { cwd: dir, env: env() })
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(`${failureText("HAMUR_E0124", "@hamur/alpine supports html; this app uses react")}\n`)
    expect(await read(dir, "hamur.config.ts")).toBe(config)
    expect(await read(dir, "package.json")).toBe(manifest)
    expect(await Bun.file(log).exists()).toBe(false)
  })

  test("test-utils is installed as a dev dependency and vite-compat as a dependency, and the config is left alone", async () => {
    const { dir, log, env } = await app()
    const config = await read(dir, "hamur.config.ts")
    const result = await hamur(["module", "add", "test-utils", "vite-compat"], { cwd: dir, env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect((await Bun.file(log).text()).replace(/^\S+ /gm, "")).toBe(
      "add -E @hamur/vite-compat@" + core + "\nadd -D -E @hamur/test-utils@" + core + "\n",
    )
    expect(result.stdout).toBe(
      '@hamur/test-utils is not a module, so hamur.config.ts is unchanged. Use it in a test: import { mountSuspended } from "@hamur/test-utils/react" (or vue, preact, svelte, solid)\n' +
        '@hamur/vite-compat is not a module, so hamur.config.ts is unchanged. Wrap a Vite plugin: import { fromVite } from "@hamur/vite-compat" and use: [fromVite(plugin)] in hamur.config.ts\n',
    )
    expect(await read(dir, "hamur.config.ts")).toBe(config)
  })

  test("--dry-run for test-utils and vite-compat shows the dependency lines, no config diff and the same usage lines", async () => {
    const { dir, log, env } = await app()
    const config = await read(dir, "hamur.config.ts")
    const manifest = await read(dir, "package.json")
    const result = await hamur(["module", "add", "test-utils", "vite-compat", "--dry-run"], { cwd: dir, env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).not.toContain("--- hamur.config.ts")
    expect(result.stdout).not.toContain("+import")
    expect(result.stdout).toContain(`+    "@hamur/vite-compat": "${pkg.hamur.templateVersions["@hamur/vite-compat"]}",`)
    expect(result.stdout).toContain(`+    "@hamur/test-utils": "${pkg.hamur.templateVersions["@hamur/test-utils"]}",`)
    expect(result.stdout).toContain('import { mountSuspended } from "@hamur/test-utils/react"')
    expect(result.stdout).toContain('import { fromVite } from "@hamur/vite-compat"')
    expect(await read(dir, "hamur.config.ts")).toBe(config)
    expect(await read(dir, "package.json")).toBe(manifest)
    expect(await Bun.file(log).exists()).toBe(false)
  })

  test("--no-install writes test-utils to devDependencies", async () => {
    const { dir, env } = await app()
    const result = await hamur(["module", "add", "test-utils", "--no-install"], { cwd: dir, env: env() })
    expect(result.code, result.stderr).toBe(0)
    const manifest = JSON.parse(await read(dir, "package.json")) as Record<string, Record<string, string>>
    expect(manifest.devDependencies!["@hamur/test-utils"]).toBe(pkg.hamur.templateVersions["@hamur/test-utils"])
    expect(manifest.dependencies!["@hamur/test-utils"]).toBeUndefined()
  })

  async function plainPackage(dir: string, files: Record<string, string>): Promise<void> {
    const root = join(dir, "node_modules", "@acme", "plain")
    await mkdir(root, { recursive: true })
    for (const [name, text] of Object.entries(files)) await writeFile(join(root, name), text)
  }

  test("an installed package with no default export is refused and the config is left alone", async () => {
    const { dir, env } = await app()
    const config = await read(dir, "hamur.config.ts")
    await plainPackage(dir, {
      "package.json": '{"name":"@acme/plain","type":"module","exports":{".":"./index.js"}}',
      "index.js": "export const helper = 1\n",
    })
    const installed = await hamur(["module", "add", "@acme/plain"], { cwd: dir, env: env() })
    expect(installed.code).toBe(1)
    expect(installed.stderr).toBe(
      `${failureText("HAMUR_E0258", "@acme/plain has no default export, so it is not a module and hamur.config.ts is unchanged; it is installed, remove it with your package manager if you do not need it")}\n`,
    )
    const dry = await hamur(["module", "add", "@acme/plain", "--dry-run"], { cwd: dir, env: env() })
    expect(dry.code).toBe(1)
    expect(dry.stderr).toBe(
      `${failureText("HAMUR_E0258", "@acme/plain has no default export, so it is not a module and hamur.config.ts is unchanged")}\n`,
    )
    expect(await read(dir, "hamur.config.ts")).toBe(config)
  })

  test("an installed package with subpath exports only is refused, one with a default export is listed", async () => {
    const { dir, env } = await app()
    await plainPackage(dir, {
      "package.json": '{"name":"@acme/plain","type":"module","exports":{"./react":"./react.js"}}',
      "react.js": "export const helper = 1\n",
    })
    const subpath = await hamur(["module", "add", "@acme/plain", "--no-install"], { cwd: dir, env: env() })
    expect(subpath.code).toBe(1)
    expect(subpath.stderr).toContain("HAMUR_E0258")
    await plainPackage(dir, {
      "package.json": '{"name":"@acme/plain","type":"module","exports":{".":"./index.js"}}',
      "index.js": "export default { name: 'plain' }\n",
    })
    const listed = await hamur(["module", "add", "@acme/plain", "--no-install"], { cwd: dir, env: env() })
    expect(listed.code, listed.stderr).toBe(0)
    expect(listed.stdout).toBe("Added @acme/plain to hamur.config.ts\n")
    expect(await read(dir, "hamur.config.ts")).toContain("use: [devtools(), plain()]")
  })

  test("a name that is a path or could be a flag is refused", async () => {
    const { dir, log, env } = await app()
    const local = await hamur(["module", "add", "./x"], { cwd: dir, env: env() })
    expect(local.stderr).toBe(
      `${failureText("HAMUR_E0122", "hamur module add takes a package name; list a local file in use yourself")}\n`,
    )
    const bad = await hamur(["module", "add", "Bad Name"], { cwd: dir, env: env() })
    expect(bad.code).toBe(2)
    expect(bad.stderr).toContain('error: HAMUR_E0123 Invalid package name "Bad Name"')
    const flag = await hamur(["module", "add", "--", "-g"], { cwd: dir, env: env() })
    expect(flag.code).toBe(2)
    expect(flag.stderr).toContain('error: HAMUR_E0123 Invalid package name "-g"')
    expect(await Bun.file(log).exists()).toBe(false)
  })

  test("module search prints the first-party matches, then the registry entries, and --format json has them as its result", async () => {
    const { dir, env } = await app()
    requests.length = 0
    const result = await hamur(["module", "search", "i18n"], { cwd: dir, env: env() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe(
      "i18n  @hamur/i18n  " +
        core +
        "  Routing and messages for every library\n@acme/hamur-seo  1.0.0  Search things\n",
    )
    expect(requests).toEqual(["/-/v1/search?text=keywords:hamur-module+i18n&size=20"])
    const json = await hamur(["module", "search", "i18n", "--format", "json"], { cwd: dir, env: env() })
    expect(JSON.parse(json.stdout).result).toEqual({
      firstParty: [
        { name: "i18n", package: "@hamur/i18n", version: core, description: "Routing and messages for every library" },
      ],
      registry: [{ name: "@acme/hamur-seo", version: "1.0.0", description: "Search things" }],
    })
    expect(JSON.parse(json.stdout)).toMatchObject({ schema: "hamur.module-search/1", diagnostics: [] })
    const agent = await hamur(["module", "search", "i18n", "--format", "agent"], { cwd: dir, env: env() })
    expect(agent.stdout.split("\n")[0]).toBe("hamur module search: ok. no problems. 2 modules.")
  })

  test("a registry answer that is not a search result is unexpected answer", async () => {
    const { dir, env } = await app()
    const result = await hamur(["module", "search", "i18n"], {
      cwd: dir,
      env: env({ npm_config_registry: "http://127.0.0.1:" + registry!.port + "/bad" }),
    })
    expect(result.code).toBe(0)
    expect(result.stdout).toBe(
      "i18n  @hamur/i18n  " +
        core +
        "  Routing and messages for every library\nnpm search unavailable: unexpected answer\n",
    )
  })

  test("a stopped registry prints the first-party matches and the offline line, exit 0", async () => {
    const { dir, env } = await app()
    const stopped = Bun.serve({ port: 0, hostname: "127.0.0.1", fetch: () => new Response("") })
    const url = "http://127.0.0.1:" + stopped.port
    await stopped.stop(true)
    const result = await hamur(["module", "search", "i18n"], { cwd: dir, env: env({ npm_config_registry: url }) })
    expect(result.code, result.stderr).toBe(0)
    const lines = result.stdout.split("\n")
    expect(lines[0]).toBe("i18n  @hamur/i18n  " + core + "  Routing and messages for every library")
    expect(lines[1]).toStartWith("npm search unavailable: HAMUR_E0113 Cannot reach " + url)

    const json = await hamur(["module", "search", "i18n", "--format", "json"], {
      cwd: dir,
      env: env({ npm_config_registry: url }),
    })
    expect(json.code, json.stderr).toBe(0)
    const document = JSON.parse(json.stdout) as {
      schema: string
      status: string
      counts: { warnings: number }
      diagnostics: Array<{ code: string; severity: string; title: string; message: string; fix: string }>
      result: { firstParty: unknown[]; registry: unknown; error?: string }
    }
    expect(document).toMatchObject({ schema: "hamur.module-search/1", status: "ok", counts: { warnings: 1 } })
    expect(document.result.registry).toBeNull()
    expect(document.result.firstParty).toHaveLength(1)
    expect(document.result).not.toHaveProperty("error")
    expect(document.diagnostics).toMatchObject([
      {
        code: "HAMUR_W0250",
        severity: "warning",
        title: "npm search is unavailable",
        fix: "Check the network and the registry in `.npmrc`, then run it again.",
      },
    ])
    expect(document.diagnostics[0]!.message).toStartWith("npm search unavailable: HAMUR_E0113 Cannot reach " + url)

    const agent = await hamur(["module", "search", "i18n", "--format", "agent"], {
      cwd: dir,
      env: env({ npm_config_registry: url }),
    })
    expect(agent.stdout.split("\n")[0]).toBe("hamur module search: ok. 1 warning. 1 module.")
  })

  async function manifestDir(manifest?: unknown): Promise<string> {
    const dir = await mkdtemp(join(tmpdir(), "hamur-replaces-"))
    dirs.push(dir)
    if (manifest !== undefined) await writeFile(join(dir, "package.json"), JSON.stringify(manifest))
    return dir
  }
  const replacesEnv = () => ({
    ...withPath(cleanEnv(), fakes, process.env.PATH ?? ""),
    npm_config_registry: "http://127.0.0.1:" + registry!.port,
  })

  test("module replaces prints a line for each dependency a module replaces, dependencies first, then the count, and asks the registry nothing", async () => {
    const dir = await manifestDir({
      name: "app",
      dependencies: { nodemailer: "^6.9.0", react: "^19.0.0", "@fontsource/inter": "^5.0.0" },
      devDependencies: { "next-intl": "^3.0.0", typescript: "^5.0.0" },
    })
    requests.length = 0
    const result = await hamur(["module", "replaces"], { cwd: dir, env: replacesEnv() })
    expect(result.code, result.stderr).toBe(0)
    expect(result.stdout).toBe(
      "@fontsource/inter  dependencies     @hamur/fonts  /fonts\n" +
        "nodemailer         dependencies     @hamur/mail   /mail\n" +
        "next-intl          devDependencies  @hamur/i18n   /i18n\n" +
        "3 packages that a module replaces\n",
    )
    expect(requests).toEqual([])
    expect(await Bun.file(join(dir, "package.json")).exists()).toBe(true)
    expect((await readdir(dir)).sort()).toEqual(["package.json"])
  })

  test("module replaces says so when no package is replaced, and counts one package in the singular", async () => {
    const none = await manifestDir({ name: "app", dependencies: { react: "^19.0.0", "drizzle-orm": "^0.40.0" } })
    const empty = await hamur(["module", "replaces"], { cwd: none, env: replacesEnv() })
    expect([empty.code, empty.stdout]).toEqual([0, "no package that a module replaces\n"])
    const one = await manifestDir({ dependencies: { nodemailer: "^6.9.0" } })
    const single = await hamur(["module", "replaces"], { cwd: one, env: replacesEnv() })
    expect(single.stdout).toBe("nodemailer  dependencies  @hamur/mail  /mail\n1 package that a module replaces\n")
  })

  test("module replaces --format json has each package with its range, field, module, page, whether the module is installed and the note", async () => {
    const dir = await manifestDir({
      dependencies: { nodemailer: "^6.9.0", "@hamur/mail": "1.2.3" },
      devDependencies: { "@fontsource/roboto": "^5.0.0" },
    })
    const json = await hamur(["module", "replaces", "--format", "json"], { cwd: dir, env: replacesEnv() })
    expect(json.code, json.stderr).toBe(0)
    const document = JSON.parse(json.stdout) as { schema: string; result: { replaces: Array<Record<string, unknown>> } }
    expect(document.schema).toBe("hamur.module-replaces/1")
    expect(document.result.replaces).toEqual([
      {
        package: "nodemailer",
        version: "^6.9.0",
        field: "dependencies",
        module: "@hamur/mail",
        page: "/mail",
        installed: true,
        note: "SMTP is a transport of `@hamur/mail`",
      },
      {
        package: "@fontsource/roboto",
        version: "^5.0.0",
        field: "devDependencies",
        module: "@hamur/fonts",
        page: "/fonts",
        installed: false,
        note: "`@hamur/fonts` writes the `@font-face` rules and serves the files from your origin",
      },
    ])
    const none = await manifestDir({ dependencies: {} })
    const empty = await hamur(["module", "replaces", "--format", "json"], { cwd: none, env: replacesEnv() })
    expect(JSON.parse(empty.stdout).result).toEqual({ replaces: [] })
    const agent = await hamur(["module", "replaces", "--format", "agent"], { cwd: dir, env: replacesEnv() })
    expect(agent.stdout.split("\n")[0]).toBe(
      "hamur module replaces: ok. no problems. 2 packages that a module replaces.",
    )
  })

  test("module replaces outside an app, with a flag of add or with an argument is an error", async () => {
    const empty = await manifestDir()
    const missing = await hamur(["module", "replaces"], { cwd: empty, env: replacesEnv() })
    expect(missing.code).toBe(1)
    expect(missing.stderr).toContain("error: HAMUR_E0270 No package.json in ")
    expect(missing.stderr).toContain("; run hamur module replaces in the folder of the app")
    const dir = await manifestDir({ dependencies: {} })
    const flag = await hamur(["module", "replaces", "--dry-run"], { cwd: dir, env: replacesEnv() })
    expect(flag.code).toBe(2)
    expect(flag.stderr).toContain("HAMUR_E0131")
    const extra = await hamur(["module", "replaces", "nodemailer"], { cwd: dir, env: replacesEnv() })
    expect(extra.code).toBe(2)
    expect(extra.stderr).toContain("HAMUR_E0068")
    const unknown = await hamur(["module", "replace"], { cwd: dir, env: replacesEnv() })
    expect(unknown.code).toBe(2)
    expect(unknown.stderr).toContain('HAMUR_E0073 Unknown command "hamur module replace"; use add, search or replaces')
  })
})

describe("--config, --log-level, --set, debug and the rc file", () => {
  const entryOf = async (outputDir: string) =>
    ((await Bun.file(join(outputDir, "server/manifest.json")).json()) as { entry: string }).entry
  const RC_ONLY =
    "cannot be set in an rc file; it holds developer settings (devServer, logLevel, debug); set it in hamur.config.ts"

  test("build --config hamur.staging.config.ts uses its app.baseURL; a missing file and another extension fail", async () => {
    const app = await fakeApp({
      "hamur.staging.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", app: { baseURL: "/staging/" } }));`,
    })
    const built = await hamur(["build", app.root, "--config", "hamur.staging.config.ts"], { cwd: app.root })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    expect(await entryOf(join(app.root, ".output"))).toStartWith("/staging/_hamur/")
    const missing = await hamur(["build", app.root, "--config", "nope.config.ts"], { cwd: app.root })
    expect(missing.code).toBe(1)
    expect(missing.stderr).toBe(
      `${failureText("HAMUR_E0009", `Config file not found: ${join(realpathSync(app.root), "nope.config.ts")}`)}\n`,
    )
    const json = await hamur(["build", app.root, "--config=x.json"], { cwd: app.root })
    expect(json.stderr).toBe(
      `${failureText("HAMUR_E0008", '--config must name a .ts, .js or .mjs file (got "x.json")')}\n`,
    )
    const info = await hamur(["info", app.root, "--config", "hamur.staging.config.ts"], { cwd: app.root })
    expect(info.stdout).toMatch(/^Config\s+\S*hamur\.staging\.config\.ts$/m)
  }, 60_000)

  test("--set app.baseURL=/docs/ --set outputDir=out writes out/ with /docs/_hamur/ URLs", async () => {
    const app = await fakeApp(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
    )
    const built = await hamur(["build", app.root, "--set", "app.baseURL=/docs/", "--set", "outputDir=out"], {
      cwd: app.root,
    })
    expect(built.code, built.stdout + built.stderr).toBe(0)
    expect(await entryOf(join(app.root, "out"))).toStartWith("/docs/_hamur/")
    expect(await Bun.file(join(app.root, ".output/server/manifest.json")).exists()).toBe(false)
  }, 60_000)

  test("each --set error is one line, and a value that fails a check names its --set", async () => {
    const app = await fakeApp({})
    const run = (...args: string[]) =>
      hamur(["build", app.root, ...args], { cwd: app.root }).then((result) => [result.code, result.stderr])
    expect(await run("--set", "app.baseURL=https://x")).toEqual([
      1,
      `${failureText("HAMUR_E0018", 'Invalid config (hamur.config.ts):\n  --set app.baseURL=https://x: app.baseURL must be a path such as "/docs/" (got "https://x")')}\n`,
    ])
    expect(await run("--set", "app.baseURL")).toEqual([
      2,
      `${failureText("HAMUR_E0010", '--set needs key=value (got "app.baseURL")')}\n`,
    ])
    expect(await run("--set")).toEqual([2, `${failureText("HAMUR_E0067", "--set needs a value")}\n`])
    expect(await run("--set", "rootDir=x")).toEqual([
      2,
      `${failureText("HAMUR_E0013", "--set rootDir: rootDir is the [root] argument")}\n`,
    ])
    expect(await run("--set", "extends=./base")).toEqual([
      1,
      `${failureText("HAMUR_E0018", 'Invalid config (hamur.config.ts):\n  --set extends=./base: extends was removed; import the layer and use it: import base from "./layers/base/hamur.config.ts" and use: [base()]')}\n`,
    ])
    expect(await run("--set", "$production.ssr=false")).toEqual([
      1,
      `${failureText("HAMUR_E0018", "Invalid config (hamur.config.ts):\n  --set $production.ssr=false: $production was removed; export a function and read the context: defineConfig(({ mode }) => ({ … }))")}\n`,
    ])
    expect(await run("--set", "__proto__.ssr=false")).toEqual([
      1,
      `${failureText("HAMUR_E0011", '--set __proto__.ssr=false: "__proto__" cannot be a key')}\n`,
    ])
    expect(await run("--set", "app.constructor=1")).toEqual([
      1,
      `${failureText("HAMUR_E0011", '--set app.constructor=1: "constructor" cannot be a key')}\n`,
    ])
    expect(await Bun.file(join(app.root, ".output/hamur.json")).exists()).toBe(false)
  }, 60_000)

  test("debug: { hooks: true } prints one line per hook call; --log-level warn prints no info line and still the error of a failing build", async () => {
    const app = await fakeApp(
      {},
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", debug: { hooks: true } }));`,
    )
    const built = await hamur(["build", app.root], { cwd: app.root })
    expect(built.code, built.stderr).toBe(0)
    expect(built.stdout.match(/^\[hamur\] hook pages:extend \d+ ms$/gm)).toHaveLength(1)
    expect(built.stdout).toMatch(/^\[hamur\] hook build:done \d+ ms$/m)
    const quiet = await hamur(["build", app.root, "--log-level", "warn"], { cwd: app.root })
    expect(quiet.code, quiet.stderr).toBe(0)
    expect(quiet.stdout).not.toContain("[hamur] hook")
    await app.write("app/pages/bad.ts", `import x from "./nothere";\nexport default () => x;\n`)
    for (const level of ["warn", "silent"]) {
      const failed = await hamur(["build", app.root, "--log-level", level], { cwd: app.root })
      expect(failed.code).toBe(1)
      expect(failed.stderr).toContain("error: ")
      expect(failed.stderr).toContain(`app/pages/bad.ts:1:15: Could not resolve: "./nothere"`)
    }
    const loud = await hamur(["build", app.root, "--log-level", "loud"], { cwd: app.root })
    expect([loud.code, loud.stderr]).toEqual([
      2,
      `${failureText("HAMUR_E0069", '--log-level must be one of "trace", "debug", "info", "warn", "error", "fatal", "silent" (got "loud")')}\n`,
    ])
  }, 90_000)

  test("debug templates and modules print each written template and the option keys a module's setup changed", async () => {
    const module = `import { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "changer" }, setup(_options, hamur) { hamur.options.routeRules = { ...hamur.options.routeRules, "/x": { ssr: false } }; hamur.options.ignorePrefix = "~"; } });`
    const hooks = `hooks: { "templates:extend": (templates) => { templates.push({ filename: "changer.txt", write: true, getContents: () => "x" }); } }`
    const app = await fakeApp(
      {
        "modules/changer.ts": module,
        "modules/quiet.ts": `import { defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "quiet" }, setup() {} });`,
      },
      `import changer from "./modules/changer.ts";
import quiet from "./modules/quiet.ts";

import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [changer(), quiet()], debug: { templates: true, modules: true }, ${hooks} }));`,
    )
    const built = await hamur(["build", app.root], { cwd: app.root })
    expect(built.code, built.stderr).toBe(0)
    expect(built.stdout).toMatch(/^\[hamur\] template \.hamur\/changer\.txt$/m)
    const changed = /^\[hamur\] module changer changed (.+)$/m.exec(built.stdout)?.[1]
    expect(changed?.split(", ").toSorted()).toEqual(["ignorePrefix", "routeRules"])
    expect(built.stdout).not.toContain("[hamur] module quiet")
    expect(built.stdout).not.toContain("[hamur] hook ")
  }, 60_000)

  test("a home rc and a project rc are read and listed by hamur info, project first; ssr=false in one fails with its line and builds nothing", async () => {
    const home = await mkdtemp(join(tmpdir(), "hamur-home-"))
    try {
      await writeFile(join(home, ".hamurrc"), "devServer.open=true\n")
      const app = await fakeApp(
        { ".hamurrc": "# project\ndevServer.port=4000\n" },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", devServer: { port: 5000 } }));`,
      )
      const env = { ...cleanEnv(), HOME: home }
      const info = await hamur(["info", app.root, "--format", "json"], { cwd: app.root, env })
      expect(info.code, info.stderr).toBe(0)
      expect(JSON.parse(info.stdout).schema).toBe("hamur.info/1")
      expect(JSON.parse(info.stdout).result.rc).toEqual([join(app.root, ".hamurrc"), join(home, ".hamurrc")])
      const text = await hamur(["info", app.root], { cwd: app.root, env })
      expect(text.stdout).toContain(`rc:\n  ${join(app.root, ".hamurrc")}\n  ${join(home, ".hamurrc")}\n`)
      const load = join(import.meta.dir, "../packages/hamur/src/config/load.ts")
      const script =
        "const { loadConfig } = await import(" +
        JSON.stringify(load) +
        "); const c = await loadConfig({ rootDir: " +
        JSON.stringify(app.root) +
        " }); console.log(JSON.stringify([c.devServer.port, c.devServer.open]));"
      const read = Bun.spawn([process.execPath, "-e", script], { cwd: app.root, env, stdout: "pipe", stderr: "pipe" })
      const [printed, readCode] = await Promise.all([new Response(read.stdout).text(), read.exited])
      expect(readCode).toBe(0)
      expect(JSON.parse(printed.trim().split("\n").at(-1)!)).toEqual([5000, "/"])
      await writeFile(join(home, ".hamurrc"), "devServer.open=true\nssr=false\n")
      const built = await hamur(["build", app.root], { cwd: app.root, env })
      expect([built.code, built.stderr]).toEqual([
        1,
        failureText("HAMUR_E0036", '"ssr" ' + RC_ONLY, "~/.hamurrc:2") + "\n",
      ])
      expect(await Bun.file(join(app.root, ".output/hamur.json")).exists()).toBe(false)
    } finally {
      await rm(home, { recursive: true, force: true })
    }
  }, 60_000)
})

describe("output for every reader", () => {
  /** No agent, no CI and no HAMUR_FORMAT, so the reader is the pipe or the terminal the test gives. */
  const person = (extra: Record<string, string> = {}) => {
    const { HAMUR_FORMAT: _format, FORCE_COLOR: _force, ...env } = cleanEnv()
    return { ...env, AI_AGENT: "0", CI: "false", TERM: "xterm-256color", ...extra }
  }

  test("hamur biuld exits 2 with HAMUR_E0233, its fix and page, and names hamur --help", async () => {
    const result = await hamur(["biuld"], { env: person() })
    expect(result).toEqual({
      code: 2,
      stdout: "next: hamur --help   (lists the commands)\n",
      stderr: [
        'error: HAMUR_E0233 Unknown command "biuld"; run hamur --help for the commands',
        "  fix: Check the spelling, or run `hamur --help`.",
        "  see: https://server.hamur.dev/errors/HAMUR_E0233",
        "",
      ].join("\n"),
    })
  })

  test("hamur build --nope exits 2 with HAMUR_E0234 and names hamur build --help", async () => {
    const app = await fakeApp({})
    const result = await hamur(["build", app.root, "--nope"], { env: person() })
    expect(result.code).toBe(2)
    expect(result.stderr).toBe(
      failureText("HAMUR_E0234", "Unknown option --nope for hamur build; run hamur build --help for its flags") + "\n",
    )
    expect(result.stdout).toBe("next: hamur build --help   (lists its flags)\n")
  })

  test("hamur info --json exits 2 with HAMUR_E0238", async () => {
    const app = await fakeApp({})
    const result = await hamur(["info", app.root, "--json"], { env: person() })
    expect([result.code, result.stderr]).toEqual([
      2,
      failureText("HAMUR_E0238", "--json is replaced by --format json") + "\n",
    ])
  })

  test("info and routes --format json stay one document while a module logs and prints at load and at setup", async () => {
    const talk = `import { defineModule, useLogger } from "hamur/kit";
useLogger("talk").info("loaded");
console.log("printed at load");
export default defineModule({ meta: { name: "talk" }, setup() { useLogger("talk").info("set up"); console.log("printed at setup"); } });`
    const app = await fakeApp(
      { "modules/talk.ts": talk },
      `import talk from "./modules/talk.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [talk()] }));`,
    )
    for (const command of ["info", "routes"]) {
      const result = await hamur([command, app.root, "--format", "json"], { cwd: app.root, env: person() })
      expect(result.code, result.stderr).toBe(0)
      const document = JSON.parse(result.stdout) as { schema: string; status: string; result: unknown }
      expect([document.schema, document.status]).toEqual([`hamur.${command}/1`, "ok"])
      expect(document.result).not.toBeNull()
      expect(result.stderr).toContain("printed at load")
    }
  }, 60_000)

  test("a failure that is not the call's fault exits 1 with fix: and see:", async () => {
    const result = await hamur(["build", "/nonexistent-hamur-root"], { env: person() })
    expect([result.code, result.stderr]).toEqual([
      1,
      failureText("HAMUR_E0016", "Root directory not found: " + resolve("/nonexistent-hamur-root")) + "\n",
    ])
    expect(result.stdout).toBe("")
  })

  test("FORCE_COLOR=1 colours error: on a pipe; an empty NO_COLOR does not stop colour on a TTY", async () => {
    const forced = await hamur(["biuld"], { env: person({ FORCE_COLOR: "1" }) })
    expect(forced.stderr).toStartWith("\x1b[31merror:\x1b[39m HAMUR_E0233")
    let text = ""
    const decoder = new TextDecoder()
    const { NO_COLOR: _off, ...env } = person()
    const proc = Bun.spawn([process.execPath, bin, "biuld"], {
      env: { ...env, NO_COLOR: "" },
      terminal: { data: (_terminal, data) => void (text += decoder.decode(data)) },
    })
    expect(await proc.exited).toBe(2)
    await Bun.sleep(100)
    // The Windows console redraws what it is sent, in its own sequences.
    if (process.platform === "win32") expect(text).toMatch(/\x1b\[31m(?:\x1b\[H)?error:\x1b\[m/)
    else expect(text).toContain("\x1b[31merror:\x1b[39m HAMUR_E0233")
  })

  /** `person()` without its `AI_AGENT=0`, so the variables of `extra` decide who reads. */
  const agent = (extra: Record<string, string>) => {
    const { AI_AGENT: _person, ...env } = person()
    return { ...env, ...extra }
  }

  /** Runs `hamur init` with a real terminal for stdin, stdout and stderr; `type` answers once `waitFor` is on the screen. */
  async function initOnTerminal(
    dir: string,
    env: Record<string, string>,
    options: { waitFor?: string; type?: string; args?: string[] } = {},
  ) {
    let screen = ""
    const decoder = new TextDecoder()
    const proc = Bun.spawn([process.execPath, bin, "init", dir, ...(options.args ?? [])], {
      env,
      terminal: { data: (_terminal, data) => void (screen += decoder.decode(data)) },
    })
    const timer = setTimeout(() => proc.kill("SIGKILL"), 20_000)
    if (options.waitFor !== undefined) {
      for (let waited = 0; !screen.includes(options.waitFor) && waited < 15_000; waited += 50) await Bun.sleep(50)
      proc.terminal?.write(options.type ?? "")
    }
    const code = await proc.exited
    clearTimeout(timer)
    await Bun.sleep(100)
    proc.terminal?.close()
    return { code, screen }
  }

  test("a person on a terminal is asked, and Ctrl+C exits 130 with nothing written", async () => {
    const parent = await mkdtemp(join(tmpdir(), "hamur-init-tty-"))
    try {
      const result = await initOnTerminal(join(parent, "app"), person(), { waitFor: "Library", type: "\x03" })
      expect(result.code).toBe(130)
      expect(await readdir(parent)).toEqual([])
    } finally {
      await rm(parent, { recursive: true, force: true })
    }
  }, 60_000)

  test("a coding agent on a real terminal is not asked: exit 2 with the report and the flag to pass", async () => {
    const parent = await mkdtemp(join(tmpdir(), "hamur-init-tty-"))
    try {
      for (const extra of [{ CLAUDECODE: "1" }, { AI_AGENT: "claude-code_2-1-332_agent" }]) {
        const result = await initOnTerminal(join(parent, "app"), agent(extra))
        expect(result.code).toBe(2)
        expect(result.screen).not.toContain("Library")
        expect(result.screen).toContain("hamur init: action required. 1 error.")
        expect(result.screen).toContain("error HAMUR_E0168 Missing --framework <id> (one of: react, vue,")
        expect(result.screen).toMatch(/next: hamur init \S+ --framework '<id>' {3}\(one of: react, vue,/)
        expect(await readdir(parent)).toEqual([])
      }
    } finally {
      await rm(parent, { recursive: true, force: true })
    }
  }, 60_000)

  test("an agent that asks for the text format on a terminal is still not asked: the failure block and exit 2", async () => {
    const parent = await mkdtemp(join(tmpdir(), "hamur-init-tty-"))
    try {
      const result = await initOnTerminal(join(parent, "app"), agent({ GEMINI_CLI: "1" }), {
        args: ["--format", "text"],
      })
      expect(result.code).toBe(2)
      expect(result.screen).not.toContain("Library")
      expect(result.screen).toContain("error: HAMUR_E0168 Missing --framework <id>")
      expect(result.screen).toContain("  fix: Pass `--framework` with one of the listed libraries.")
      expect(await readdir(parent)).toEqual([])
    } finally {
      await rm(parent, { recursive: true, force: true })
    }
  }, 60_000)

  test("AI_AGENT gives the agent report; GitHub Actions gives annotations", async () => {
    const agent = await hamur(["biuld"], { env: person({ AI_AGENT: "claude-code_2-1-332_agent" }) })
    expect(agent).toEqual({
      code: 2,
      stdout: [
        "hamur: action required. 1 error.",
        'error HAMUR_E0233 Unknown command "biuld"; run hamur --help for the commands. fix: Check the spelling, or run `hamur --help`.',
        "next: hamur --help   (lists the commands)",
        "",
      ].join("\n"),
      stderr: "",
    })
    const actions = await hamur(["biuld"], { env: person({ CI: "true", GITHUB_ACTIONS: "true" }) })
    expect(actions.stderr.split("\n")[0]).toBe(
      '::error title=HAMUR_E0233 Hamur has no such command::Unknown command "biuld"; run hamur --help for the commands%0Afix: Check the spelling, or run `hamur --help`.%0Ahttps://server.hamur.dev/errors/HAMUR_E0233',
    )
  })
})

describe("commands that run until stopped, and output a child writes", () => {
  const reader = (extra: Record<string, string> = {}) => {
    const { HAMUR_FORMAT: _format, FORCE_COLOR: _force, ...env } = cleanEnv()
    return { ...env, AI_AGENT: "0", CI: "false", ...extra }
  }

  /** Reads stdout until `until` matches, then sends SIGTERM and returns everything both streams wrote. */
  async function stopWhen(args: string[], env: Record<string, string>, until: RegExp) {
    const proc = Bun.spawn([process.execPath, bin, ...args], { env, stdout: "pipe", stderr: "pipe" })
    const stderr = new Response(proc.stderr).text()
    const decoder = new TextDecoder()
    let stdout = ""
    let seen = false
    const timer = setTimeout(() => proc.kill("SIGKILL"), 30_000)
    for await (const chunk of proc.stdout) {
      stdout += decoder.decode(chunk, { stream: true })
      if (!seen && until.test(stdout)) {
        seen = true
        proc.kill("SIGTERM")
      }
    }
    const code = await proc.exited
    clearTimeout(timer)
    return { seen, code, stdout, stderr: await stderr }
  }

  test("dev, dev logs -f, preview and build --watch refuse --format json with exit 2", async () => {
    const app = await fakeApp({})
    for (const [args, words] of [
      [["dev", app.root], "dev"],
      [["dev", "logs", app.root, "-f"], "dev logs"],
      [["preview", app.root], "preview"],
      [["build", app.root, "--watch"], "build"],
      [["generate", app.root, "--watch"], "generate"],
    ] as const) {
      const result = await hamur([...args, "--format", "json"], { env: reader() })
      expect(result.code, words).toBe(2)
      const document = JSON.parse(result.stdout) as {
        status: string
        diagnostics: Array<{ code: string; message: string }>
      }
      expect([document.status, document.diagnostics], words).toMatchObject([
        "action_required",
        [
          {
            code: "HAMUR_E0239",
            message: `hamur ${words} runs until it is stopped and has no JSON document; use --format jsonl`,
          },
        ],
      ])
    }
  }, 60_000)

  async function printingApp(): Promise<string> {
    const root = await previewApp("bun")
    await writeFile(
      join(root, ".output/server/index.mjs"),
      `console.log("printed by the server");\nBun.serve({ port: Number(process.env.PORT), hostname: process.env.HOST, fetch: () => new Response("bun") });\n`,
    )
    return root
  }

  test("an agent reads preview's URL while it serves, and the server's own stdout goes to stderr", async () => {
    const root = await printingApp()
    try {
      const agent = await stopWhen(["preview", root], reader({ AI_AGENT: "codex" }), /➜ Local: /)
      expect(agent.seen).toBe(true)
      expect(agent.stdout).not.toContain("printed by the server")
      expect(agent.stderr).toContain("printed by the server")
    } finally {
      await rm(root, { recursive: true, force: true })
    }
  }, 60_000)

  test.skipIf(process.platform === "win32")(
    "preview --format jsonl ends with an end record, and the server's own stdout goes to stderr (skipped on Windows: a SIGTERM ends the process at once)",
    async () => {
      const root = await printingApp()
      try {
        const jsonl = await stopWhen(["preview", root, "--format", "jsonl"], reader(), /➜ Local: /)
        expect(jsonl.seen).toBe(true)
        const records = jsonl.stdout
          .trimEnd()
          .split("\n")
          .map((line) => JSON.parse(line) as { type: string })
        expect([records[0]!.type, records.at(-1)!.type]).toEqual(["start", "end"])
        expect(jsonl.stderr).toContain("printed by the server")
      } finally {
        await rm(root, { recursive: true, force: true })
      }
    },
    60_000,
  )

  test("build --cpu-prof --format json is the document of the profiled build, failure included", async () => {
    const app = await fakeApp({ "app/pages/bad.ts": `import x from "./nothere";\nexport default () => x;\n` })
    const result = await hamur(["build", app.root, "--cpu-prof", "--format", "json"], { cwd: app.root, env: reader() })
    expect(result.code).toBe(1)
    const document = JSON.parse(result.stdout) as { status: string; exitCode: number; counts: { errors: number } }
    expect([document.status, document.exitCode]).toEqual(["failed", 1])
    expect(document.counts.errors).toBeGreaterThan(0)
  }, 90_000)

  test("console.log of a page prerendered in a worker goes to stderr in json", async () => {
    const app = await fakeApp(
      {
        "app/pages/index.ts": `export default () => { console.log("logged by a page"); return "<h1>home</h1>"; };`,
        "app/pages/about.ts": `export default () => { console.log("logged by a page"); return "<h1>about</h1>"; };`,
      },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { workers: 2, routes: ["/about"] } }));`,
    )
    const result = await hamur(["build", app.root, "--format", "json"], { cwd: app.root, env: reader() })
    expect(result.code, result.stderr).toBe(0)
    expect(JSON.parse(result.stdout).status).toBe("ok")
    expect(result.stderr).toContain("logged by a page")
  }, 90_000)
})

describe("build diagnostics for every reader", () => {
  const person = (extra: Record<string, string> = {}) => {
    const { HAMUR_FORMAT: _format, FORCE_COLOR: _force, ...env } = cleanEnv()
    return { ...env, AI_AGENT: "0", CI: "false", ...extra }
  }

  const warning = "import() with a computed specifier is not bundled"
  const computedImport = {
    "app/pages/index.ts": `export const later = (name: string) => import(name);\nexport default () => "<h1>home</h1>" + typeof later;\n`,
  }
  const moduleSink = {
    "modules/sink.ts": `import { defineModule, setLogSink } from "hamur/kit";
export default defineModule({ meta: { name: "sink" }, setup() { setLogSink(import.meta.dir + "/writer.ts"); } });`,
    "modules/writer.ts": `import { defineLogSink } from "hamur/server";
export default defineLogSink(() => ({ write(record) { console.error("module sink: " + record.msg); } }));`,
  }
  const withModule = `import sink from "./modules/sink.ts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [sink()] }));`

  for (const [name, files, config] of [
    ["without a module sink", computedImport, undefined],
    ["with a module that calls setLogSink", { ...computedImport, ...moduleSink }, withModule],
  ] as const) {
    test(`a warning logged after the modules ran is a diagnostic in json and jsonl, ${name}`, async () => {
      const app = await fakeApp({ ...files }, config)
      const json = await hamur(["build", app.root, "--format", "json"], { cwd: app.root, env: person() })
      expect(json.code, json.stderr).toBe(0)
      const document = JSON.parse(json.stdout) as {
        counts: { warnings: number }
        diagnostics: Array<{ code?: string; severity: string; file?: string }>
      }
      expect(document.counts.warnings).toBe(1)
      expect(document.diagnostics).toMatchObject([
        { code: "HAMUR_W1218", severity: "warning", file: "app/pages/index.ts" },
      ])
      if (config) expect(json.stderr).toContain("module sink: ")

      const jsonl = await hamur(["build", app.root, "--format", "jsonl"], { cwd: app.root, env: person() })
      expect(jsonl.code, jsonl.stderr).toBe(0)
      const records = jsonl.stdout
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line) as { type: string; code?: string })
      expect(records.filter((entry) => entry.type === "diagnostic").map((entry) => entry.code)).toEqual(["HAMUR_W1218"])
    }, 120_000)

    test(`the same warning is a finding in agent and one ::warning in github, ${name}`, async () => {
      const app = await fakeApp({ ...files }, config)
      const agent = await hamur(["build", app.root, "--format", "agent"], { cwd: app.root, env: person() })
      expect(agent.code, agent.stderr).toBe(0)
      expect(agent.stdout.split("\n")[0]).toContain("1 warning")
      expect(agent.stdout).toContain(`warning HAMUR_W1218 app/pages/index.ts:1:40 ${warning}`)

      const actions = await hamur(["build", app.root], {
        cwd: app.root,
        env: person({ CI: "true", GITHUB_ACTIONS: "true", GITHUB_WORKSPACE: app.root }),
      })
      expect(actions.code, actions.stderr).toBe(0)
      const annotations = actions.stderr.split("\n").filter((line) => line.startsWith("::warning"))
      expect(annotations).toHaveLength(1)
      expect(annotations[0]).toContain("file=app/pages/index.ts")
    }, 120_000)
  }
})

describe("hamur build and generate for every reader", () => {
  const person = (extra: Record<string, string> = {}) => {
    const { HAMUR_FORMAT: _format, FORCE_COLOR: _force, ...env } = cleanEnv()
    return { ...env, AI_AGENT: "0", CI: "false", ...extra }
  }
  const staticConfig = `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static", prerender: { routes: ["/"] } }));`
  const bad = { "app/pages/bad.ts": `import x from "./nothere";\nexport default () => x;\n` }

  for (const command of ["build", "generate"] as const) {
    test(`${command} --format json has the typed result, and result.report is .output/report.json`, async () => {
      const app = await fakeApp({}, staticConfig)
      const result = await hamur([command, app.root, "--format", "json"], { cwd: app.root, env: person() })
      expect(result.code, result.stderr).toBe(0)
      const document = JSON.parse(result.stdout) as {
        schema: string
        status: string
        result: { outputDir: string; preset: string; files: Array<{ file: string; size: number }>; report: unknown }
      }
      expect([document.schema, document.status]).toEqual([`hamur.${command}/1`, "ok"])
      expect([document.result.outputDir, document.result.preset]).toEqual([".output", "static"])
      expect(document.result.files.map((entry) => entry.file)).toContain("public/index.html")
      expect(document.result.report).toEqual(JSON.parse(await Bun.file(join(app.root, ".output/report.json")).text()))
      expect(result.stdout).not.toMatch(/^File\s+Size/m)
      expect(result.stderr).not.toContain("\x1b[2K")
    }, 60_000)
  }

  test("a build without flags writes .output/report.json", async () => {
    const app = await fakeApp({})
    const result = await hamur(["build", app.root], { cwd: app.root, env: person() })
    expect(result.code, result.stderr).toBe(0)
    const text = await Bun.file(join(app.root, ".output/report.json")).text()
    expect(JSON.parse(text)).toHaveProperty("routes")
    expect(text.endsWith("}\n")).toBe(true)
    expect(result.stdout).toMatch(/^File\s+Size\s+Gzip$/m)
    expect(result.stdout).not.toMatch(/^report\.json\s/m)
    expect(result.stdout + result.stderr).not.toMatch(/^Wrote .*report\.json/m)
  }, 60_000)

  test("--format agent prints the verdict as line 1 and no file table", async () => {
    const app = await fakeApp({}, staticConfig)
    const result = await hamur(["build", app.root, "--format", "agent"], { cwd: app.root, env: person() })
    expect(result.code, result.stderr).toBe(0)
    const lines = result.stdout.trimEnd().split("\n")
    expect(lines[0]).toMatch(/^hamur build: ok\. no problems\. Built \.output for the static preset in \d+\.\d s\.$/)
    expect(result.stdout).not.toMatch(/^File\s+Size/m)
    expect(result.stdout).not.toContain("server/index.mjs")
    expect(result.stdout).not.toContain("Routes:")
  }, 60_000)

  test("a build error is a finding in agent, a diagnostic in json and jsonl, and one ::error in github", async () => {
    const app = await fakeApp(bad)
    const place = "app/pages/bad.ts:1:15"
    const agent = await hamur(["build", app.root, "--format", "agent"], { cwd: app.root, env: person() })
    expect(agent.code).toBe(1)
    expect(agent.stdout.split("\n")[0]).toStartWith("hamur build: failed. 1 error.")
    expect(agent.stdout).toContain(`${place}: Could not resolve: "./nothere"`)

    const json = await hamur(["build", app.root, "--format", "json"], { cwd: app.root, env: person() })
    const document = JSON.parse(json.stdout) as {
      counts: { errors: number }
      diagnostics: Array<{ file?: string; line?: number; column?: number }>
    }
    expect(document.counts.errors).toBe(1)
    expect(document.diagnostics[0]).toMatchObject({ file: "app/pages/bad.ts", line: 1, column: 15 })

    const jsonl = await hamur(["build", app.root, "--format", "jsonl"], { cwd: app.root, env: person() })
    const records = jsonl.stdout
      .trim()
      .split("\n")
      .map((line) => JSON.parse(line) as { type: string; file?: string })
    expect(records.filter((entry) => entry.type === "diagnostic").map((entry) => entry.file)).toEqual([
      "app/pages/bad.ts",
    ])

    const actions = await hamur(["build", app.root], {
      cwd: app.root,
      env: person({ CI: "true", GITHUB_ACTIONS: "true", GITHUB_WORKSPACE: app.root }),
    })
    const errors = actions.stderr.split("\n").filter((line) => line.startsWith("::error"))
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain("file=app/pages/bad.ts,line=1,col=15")
  }, 120_000)

  test("a config that does not load is one ::error with its file under GITHUB_ACTIONS and a diagnostic in json", async () => {
    const app = await fakeApp({}, "export default {{{\n")
    const actions = await hamur(["build", app.root], {
      cwd: app.root,
      env: person({ CI: "true", GITHUB_ACTIONS: "true", GITHUB_WORKSPACE: app.root }),
    })
    expect(actions.code).toBe(1)
    const errors = actions.stderr.split("\n").filter((line) => line.startsWith("::error"))
    expect(errors).toHaveLength(1)
    expect(errors[0]).toContain("file=hamur.config.ts")
    const json = await hamur(["build", app.root, "--format", "json"], { cwd: app.root, env: person() })
    const document = JSON.parse(json.stdout) as { counts: { errors: number }; diagnostics: Array<{ file?: string }> }
    expect(document.counts.errors).toBe(1)
    expect(document.diagnostics[0]!.file).toBe("hamur.config.ts")
  }, 60_000)
})
