import { afterAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"

const CLI = join(import.meta.dir, "../../bin/hamur.ts")
const apps: FakeApp[] = []
afterAll(async () => {
  await Promise.all(apps.map((app) => app.cleanup()))
})

const page = (text: string) => `export default () => "<h1>${text}</h1>";`
const BROKEN = `export default () => { return <<<; };`

function watching(command: "build" | "generate", root: string) {
  const child = track(
    Bun.spawn([process.execPath, CLI, command, root, "--watch"], {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1" },
    }),
  )
  let output = ""
  const decoder = new TextDecoder()
  for (const stream of [child.stdout, child.stderr]) {
    void (async () => {
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  }
  return {
    child,
    output: () => output,
    async until(check: () => boolean | Promise<boolean>, what: string, ms = 20000): Promise<void> {
      const end = Date.now() + ms
      while (Date.now() < end) {
        if (await check()) return
        if (child.exitCode !== null) throw new Error(`hamur exited (${child.exitCode}) before ${what}:\n${output}`)
        await Bun.sleep(50)
      }
      throw new Error(`timed out waiting for ${what}:\n${output}`)
    },
  }
}

const readText = (file: string) =>
  Bun.file(file)
    .text()
    .catch(() => "")
const count = (text: string, part: string) => text.split(part).length - 1
const outputText = async (root: string, sub: string, ext: string) => {
  const dir = join(root, ".output", sub)
  const files = await readdir(dir, { recursive: true }).catch(() => [] as string[])
  return (await Promise.all(files.filter((file) => file.endsWith(ext)).map((file) => readText(join(dir, file))))).join(
    "\n",
  )
}
const serverText = (root: string) => outputText(root, "server", ".mjs")

test("build --watch rebuilds on a page change and a new route", async () => {
  const app = await createApp({ "app/pages/index.ts": page("one") })
  apps.push(app)
  const run = watching("build", app.root)
  try {
    const manifest = join(app.root, ".output/server/manifest.json")
    await run.until(() => run.output().includes("Watching for changes"), "the watcher")
    const before = await readText(manifest)
    expect(before).not.toBe("")
    await app.write("app/pages/about.ts", page("about"))
    await run.until(async () => (await readText(manifest)) !== before, "the manifest to change")
    await app.write("app/pages/index.ts", page("two"))
    await run.until(async () => (await serverText(app.root)).includes("<h1>two</h1>"), "the page edit in the bundle")
    await run.until(() => /Rebuilt in \d+ ms/.test(run.output()), "the rebuild line")
  } finally {
    run.child.kill("SIGTERM")
    await run.child.exited
  }
}, 60_000)

test("build --watch survives a syntax error and rebuilds on the fix", async () => {
  const app = await createApp({ "app/pages/index.ts": page("one") })
  apps.push(app)
  const run = watching("build", app.root)
  try {
    await run.until(() => run.output().includes("Watching for changes"), "the watcher")
    await app.write("app/pages/index.ts", BROKEN)
    await run.until(() => run.output().includes("error:"), "the build error")
    expect(run.child.exitCode).toBeNull()
    const rebuilt = count(run.output(), "Rebuilt in")
    await app.write("app/pages/index.ts", page("fixed"))
    await run.until(() => count(run.output(), "Rebuilt in") > rebuilt, "the rebuild after the fix")
    expect(await serverText(app.root)).toContain("<h1>fixed</h1>")
  } finally {
    run.child.kill("SIGTERM")
    await run.child.exited
  }
}, 60_000)

test("build --watch stays up when the first build fails and builds on the fix", async () => {
  const app = await createApp({ "app/pages/index.ts": BROKEN })
  apps.push(app)
  const run = watching("build", app.root)
  try {
    await run.until(() => run.output().includes("Watching for changes"), "the watcher")
    expect(run.output()).toContain("error:")
    expect(run.child.exitCode).toBeNull()
    await app.write("app/pages/index.ts", page("fixed"))
    await run.until(() => run.output().includes("Rebuilt in"), "the build after the fix")
    expect(await serverText(app.root)).toContain("<h1>fixed</h1>")
  } finally {
    run.child.kill("SIGTERM")
    await run.child.exited
  }
}, 60_000)

test("build --watch rebuilds on a change in a directory a module names with addWatchDir", async () => {
  const outside = await createApp({ "notes/a.md": "one" })
  apps.push(outside)
  const app = await createApp(
    { "app/pages/index.ts": page("one") },
    `import { defineConfig } from "hamur";
import { addWatchDir, defineModule } from "hamur/kit";
const module = defineModule({
  meta: { name: "notes" },
  setup() {
    addWatchDir(${JSON.stringify(join(outside.root, "notes"))});
    addWatchDir("../missing");
  },
});
export default defineConfig(() => ({ framework: "fake", use: [module()] }));`,
  )
  apps.push(app)
  const run = watching("build", app.root)
  try {
    await run.until(() => run.output().includes("Watching for changes"), "the watcher")
    expect(run.output()).not.toContain("Rebuilt in")
    expect(run.output()).toContain("addWatchDir: ../missing is not a directory")
    await outside.write("notes/a.md", "two")
    await run.until(() => run.output().includes("Rebuilt in"), "the rebuild")
  } finally {
    run.child.kill("SIGTERM")
    await run.child.exited
  }
}, 60_000)

test("build --watch does not build again for what a build writes into a directory named below the build directory", async () => {
  const app = await createApp(
    { "app/pages/index.ts": page("one") },
    `import { mkdir, writeFile } from "node:fs/promises";
import { defineConfig } from "hamur";
import { addWatchDir, defineModule } from "hamur/kit";
const module = defineModule({
  meta: { name: "api" },
  hooks: {
    async "build:before"() {
      await mkdir(import.meta.dir + "/.hamur/api", { recursive: true });
      await writeFile(import.meta.dir + "/.hamur/api/a.md", String(Math.random()));
    },
  },
  setup() {
    addWatchDir(".hamur/api");
  },
});
export default defineConfig(() => ({ framework: "fake", use: [module()] }));`,
  )
  apps.push(app)
  const run = watching("build", app.root)
  try {
    await run.until(() => run.output().includes("Watching for changes"), "the watcher")
    await app.write("app/pages/index.ts", page("two"))
    await run.until(() => run.output().includes("Rebuilt in"), "the rebuild")
    await Bun.sleep(2_000)
    expect(count(run.output(), "Rebuilt in")).toBe(1)
  } finally {
    run.child.kill("SIGTERM")
    await run.child.exited
  }
}, 60_000)

test("build --watch does not build again for its own output after the first config failed", async () => {
  const app = await createApp({ "app/pages/index.ts": page("one") }, "export default (")
  apps.push(app)
  const run = watching("build", app.root)
  try {
    await run.until(() => run.output().includes("Watching for changes"), "the watcher")
    await app.write(
      "hamur.config.ts",
      `import { defineConfig } from "hamur";
export default defineConfig(() => ({ framework: "fake", outputDir: "dist" }));`,
    )
    await run.until(() => run.output().includes("Rebuilt in"), "the build after the fix")
    await Bun.sleep(2_000)
    expect(count(run.output(), "Rebuilt in")).toBe(1)
  } finally {
    run.child.kill("SIGTERM")
    await run.child.exited
  }
}, 60_000)

test("generate --watch reprerenders on a change", async () => {
  const app = await createApp({ "app/pages/index.ts": page("one") })
  apps.push(app)
  const run = watching("generate", app.root)
  try {
    await run.until(() => run.output().includes("Watching for changes"), "the watcher")
    await app.write("app/pages/index.ts", page("two"))
    await run.until(
      async () => (await readText(join(app.root, ".output/public/index.html"))).includes("<h1>two</h1>"),
      "the prerendered page",
    )
  } finally {
    run.child.kill("SIGTERM")
    await run.child.exited
  }
}, 60_000)
