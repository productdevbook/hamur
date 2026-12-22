import { afterAll, expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { appendFile, cp, mkdir, mkdtemp, rename, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
import { clientBundle } from "./utils/dev.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess } from "./utils/processes.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
let root: string | undefined
let adapterRoot: string | undefined
let startRoot: string | undefined
const watchRoots: string[] = []
let proc: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
let output = ""

afterAll(async () => {
  if (proc) await stopProcess(proc)
  if (root) await rm(root, { recursive: true, force: true })
  if (adapterRoot) await rm(adapterRoot, { recursive: true, force: true })
  if (startRoot) await rm(startRoot, { recursive: true, force: true })
  for (const dir of watchRoots) await rm(dir, { recursive: true, force: true })
})

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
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

const MODULE = `import { appendFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { defineModule, addTemplate, updateTemplates } from "hamur/kit";

export default defineModule({
  meta: { name: "content" },
  hooks: {
    "dev:change": async (change) => {
      appendFileSync(process.env.HOOK_LOG, JSON.stringify({ type: change.type, relative: change.relative }) + "\\n");
      if (change.relative === "content/throw.md") throw new Error("boom");
      if (change.relative === "content/rebuild.md") change.rebuildServer = true;
      await updateTemplates();
    },
  },
  setup(_options, hamur) {
    addTemplate({ filename: "content.json", write: true, getContents: () => JSON.stringify({ text: readFileSync(join(hamur.options.rootDir, "content/a.md"), "utf8").trim() }) });
  },
});
`

test("dev:change runs for a watched file, updateTemplates in it updates a page, rebuildServer starts a generation, a throw is logged", async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-change-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await mkdir(join(root, "content"), { recursive: true })
  await mkdir(join(root, "modules"), { recursive: true })
  for (const name of ["a", "throw", "rebuild"]) await writeFile(join(root, `content/${name}.md`), "one")
  await writeFile(join(root, "modules/content.ts"), MODULE)
  await writeFile(
    join(root, "hamur.config.ts"),
    `import content from "./modules/content.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [content()] }));\n`,
  )
  await writeFile(
    join(root, "app/pages/text.ts"),
    `import data from "../../.hamur/content.json";\nexport default (): string => "<main>text:" + data.text + "</main>";\n`,
  )
  await linkPackages(root)
  const hookLog = join(root, "..", `${basename(root)}.hook.log`)
  await writeFile(hookLog, "")
  const calls = () =>
    readFileSync(hookLog, "utf8")
      .trim()
      .split("\n")
      .filter(Boolean)
      .map((line) => JSON.parse(line) as { type: string; relative: string })
  const port = freePort()
  const base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    cwd: root,
    env: { ...process.env, HOOK_LOG: hookLog },
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  void drain(proc.stdout)
  void drain(proc.stderr)
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
    40_000,
  )

  const html = async () => (await fetch(`${base}/text`, { headers: { accept: "text/html" } })).text()
  expect(await until(html, (text) => text.includes("text:one"), "the first text", 20_000)).toContain("text:one")
  expect(calls()).toEqual([])

  await writeFile(join(root, "content/a.md"), "two")
  expect(await until(html, (text) => text.includes("text:two"), "the new text", 2_000)).toContain("text:two")
  expect(calls().filter((call) => call.relative === "content/a.md")).toEqual([
    { type: "change", relative: "content/a.md" },
  ])

  const generations = output.split("server rebuilt").length
  const flagged = output.split("dev:change: server rebuilt").length
  await writeFile(join(root, "content/rebuild.md"), "two")
  await until(
    async () => output.split("dev:change: server rebuilt").length,
    (count) => count === flagged + 1,
    "a generation",
    5_000,
  )
  expect(output.split("server rebuilt").length).toBe(generations + 1)

  await writeFile(join(root, "content/throw.md"), "two")
  await until(
    async () => output,
    (text) => text.includes("dev:change hook failed for content/throw.md: boom"),
    "the hook failure",
    5_000,
  )
  expect(output).not.toContain("restarting")
  await rm(hookLog, { force: true })
}, 120_000)

test("an adapter's hooks add a dev handler and send a dev event, and its dependents load a page again in the SSR and client builds", async () => {
  if (proc) await stopProcess(proc)
  output = ""
  adapterRoot = await mkdtemp(join(tmpdir(), "hamur-dev-dependents-"))
  const app = adapterRoot
  await cp(join(import.meta.dir, "fixtures/adapter-third-party"), app, { recursive: true })
  await writeFile(
    join(app, "hamur.config.ts"),
    `import adapter from "./adapter/module.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "dom", use: [adapter()], devServer: { hmr: false } }));\n`,
  )
  await writeFile(join(app, "app/pages/stray.txt"), "one")
  await linkPackages(app)
  const port = freePort()
  const base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", app, "--port", String(port)], {
    env: cliEnv(),
    cwd: app,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  void drain(proc.stdout)
  void drain(proc.stderr)
  await until(
    async () => output,
    (text) => text.includes("Local:"),
    "the dev server",
    40_000,
  )

  const html = async () => (await fetch(`${base}/`, { headers: { accept: "text/html" } })).text()
  expect(await until(html, (text) => text.includes("<p>Plain strings</p>"), "the inlined note", 20_000)).toContain(
    "<p>Plain strings</p>",
  )
  await clientBundle(base, "Plain strings")

  expect(await (await fetch(`${base}/__adapter`)).text()).toBe("adapter dom")
  const thrown = await fetch(`${base}/__adapter/throw`)
  expect(thrown.status).toBe(500)
  expect(await thrown.text()).toBe("adapter boom")
  await until(
    async () => output,
    (text) =>
      /\[hamur\] dev handler \/__adapter \(adapter \S+[\\/]adapter[\\/]adapter\.ts\) threw: adapter boom/.test(text),
    "the dev handler failure",
    5_000,
  )

  const socket = new WebSocket(`${base.replace(/^http/, "ws")}/_hamur/reload`, { headers: { origin: base } } as never)
  const messages: string[] = []
  socket.onmessage = (event) => void messages.push(String(event.data))
  await new Promise<void>((resolve, reject) => {
    socket.onopen = () => resolve()
    socket.onerror = () => reject(new Error("the reload socket did not open"))
  })
  try {
    await writeFile(join(app, "app/pages/index.txt"), "Edited note\n")
    expect(await until(html, (text) => text.includes("<p>Edited note</p>"), "the edited note", 10_000)).toContain(
      "<p>Edited note</p>",
    )
    await until(
      async () => messages,
      (list) => list.includes(`{"type":"custom","event":"dom:note","data":{"text":"Edited note"}}`),
      "the dev event",
      5_000,
    )
    expect((await clientBundle(base, "Edited note", 10_000)).source).not.toContain("Plain strings")
  } finally {
    socket.close()
  }

  await writeFile(join(app, "app/pages/stray.txt"), "two")
  await until(
    async () => output,
    (text) =>
      text.includes(
        `[hamur] dev:change hook for app/pages/stray.txt: dependents[0] must be an absolute path (got "x.ts")`,
      ),
    "the dependents line",
    5_000,
  )
  expect(output).not.toContain("missing.ts")
  expect(output).not.toContain("restarting")
}, 120_000)

test("a page and a content file written while the server starts are served and reported", async () => {
  if (proc) await stopProcess(proc)
  output = ""
  startRoot = await mkdtemp(join(tmpdir(), "hamur-dev-start-"))
  const app = startRoot
  await cp(join(import.meta.dir, "fixtures/dev-server"), app, { recursive: true })
  await mkdir(join(app, "content"))
  await writeFile(
    join(app, "hamur.config.ts"),
    `import { defineModule } from "hamur/kit";
const module = defineModule({
  meta: { name: "log-changes" },
  hooks: { "dev:change": (change) => console.log("changed " + change.type + " " + change.relative) },
});
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [module()] }));\n`,
  )
  await appendFile(
    join(app, "server/index.ts"),
    `import { defineServer } from "hamur/server";
import { latePlugin } from "./late.ts";
export default defineServer({ plugins: [latePlugin] });
`,
  )
  await writeFile(
    join(app, "server/late.ts"),
    `import { existsSync, writeFileSync } from "node:fs";
import { definePlugin } from "hamur/server";

const page = ${JSON.stringify(join(app, "app/pages/late.ts"))};
export const latePlugin = definePlugin(() => {
  if (existsSync(page)) return;
  writeFileSync(page, 'export default (): string => "<main>late page</main>";\\n');
  writeFileSync(${JSON.stringify(join(app, "content/late.md"))}, "late");
});
`,
  )
  await linkPackages(app)
  const port = freePort()
  proc = Bun.spawn([process.execPath, CLI, "dev", app, "--port", String(port)], {
    env: cliEnv(),
    cwd: app,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  void drain(proc.stdout)
  void drain(proc.stderr)
  const late = async () => (await fetch(`http://localhost:${port}/late`, { headers: { accept: "text/html" } })).text()
  expect(await until(late, (text) => text.includes("late page"), "the late page", 40_000)).toContain("late page")
  await until(
    async () => output,
    (text) => text.includes("changed add content/late.md"),
    "the change hook",
    5_000,
  )
}, 120_000)

for (const poll of [false, 100]) {
  test(`a file added, changed and removed in an addWatchDir directory reaches dev:change with no restart (poll: ${poll})`, async () => {
    if (proc) await stopProcess(proc)
    output = ""
    const parent = await mkdtemp(join(tmpdir(), "hamur-dev-watch-dir-"))
    watchRoots.push(parent)
    const app = join(parent, "app")
    await cp(join(import.meta.dir, "fixtures/dev-server"), app, { recursive: true })
    await mkdir(join(app, "notes"))
    await mkdir(join(parent, "docs/guide"), { recursive: true })
    await writeFile(join(app, "notes/n.md"), "one")
    await writeFile(join(parent, "docs/guide/a.md"), "one")
    await writeFile(
      join(app, "hamur.config.ts"),
      `import { addWatchDir, defineModule } from "hamur/kit";
const module = defineModule({
  meta: { name: "log-changes" },
  hooks: { "dev:change": (change) => console.log("changed " + change.type + " " + change.relative + ";") },
  setup() {
    for (const dir of ["../docs", "notes", "drafts", "../missing", "../missing"]) addWatchDir(dir);
  },
});
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [module()], devServer: { watch: { poll: ${poll} } } }));\n`,
    )
    await linkPackages(app)
    proc = Bun.spawn([process.execPath, CLI, "dev", app, "--port", String(freePort())], {
      env: cliEnv(),
      cwd: app,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    void drain(proc.stdout)
    void drain(proc.stderr)
    const logged = (text: string, ms = 5_000) =>
      until(
        async () => output,
        (all) => all.includes(text),
        text,
        ms,
      )
    await logged("Local:", 40_000)

    await writeFile(join(parent, "docs/guide/a.md"), "two")
    await logged("changed change ../docs/guide/a.md;")
    await writeFile(join(parent, "docs/b.md"), "one")
    await logged("changed add ../docs/b.md;")
    await rm(join(parent, "docs/b.md"))
    await logged("changed unlink ../docs/b.md;")

    await writeFile(join(app, "notes/n.md.tmp"), "two")
    await rename(join(app, "notes/n.md.tmp"), join(app, "notes/n.md"))
    await logged(" notes/n.md;")
    await Bun.sleep(500)
    expect(output.split(" notes/n.md;")).toHaveLength(2)

    expect(output.split("addWatchDir: ../missing is not a directory")).toHaveLength(2)
    expect(output).not.toContain("addWatchDir: drafts")
    await mkdir(join(parent, "missing"))
    await writeFile(join(parent, "missing/late.md"), "one")
    await logged("changed add ../missing/late.md;")
    await rm(join(parent, "docs"), { recursive: true })
    await logged("changed unlink ../docs/guide/a.md;")
    await mkdir(join(parent, "docs/guide"), { recursive: true })
    await writeFile(join(parent, "docs/guide/back.md"), "one")
    await logged("changed add ../docs/guide/back.md;")
    expect(output).not.toContain("restarting")
  }, 120_000)
}
