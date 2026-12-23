import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { freePort, linkPackages } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { stopProcess, track } from "./utils/processes.ts"

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")

const FILES: Record<string, string> = {
  "app/hamur.config.ts": `import { defineConfig } from "hamur"
import content from "@hamur/content"

export default defineConfig(() => ({
  framework: "html",
  preset: "static",
  build: { cache: true },
  use: [content()],
}))
`,
  "app/content.config.ts": `import { defineCollection, defineContentConfig, glob } from "@hamur/content"

export default defineContentConfig({
  collections: {
    docs: defineCollection({
      type: "page",
      source: [
        { cwd: "../../content-watch-docs", include: "*.md" },
        { cwd: "in", include: "*.md" },
      ],
    }),
    teams: defineCollection({ type: "data", loader: glob({ pattern: "*.yml", base: "../../teams" }) }),
  },
})
`,
  "app/app/pages/[...slug].ts": `import { ContentRenderer, useContentPage } from "@hamur/content/html"

export default function Page(): string {
  const page = useContentPage("docs")
  return \`<main>\${page ? ContentRenderer({ value: page }) : ""}</main>\`
}
`,
  "app/app/pages/index.ts": `export default (): string => "<main>home</main>"\n`,
  "content-watch-docs/a.md": "outside one\n",
  "app/content/in/b.md": "inside one\n",
  "teams/core.yml": "name: one\n",
}

let base = ""

beforeAll(async () => {
  base = await mkdtemp(join(tmpdir(), "hamur-content-outside-"))
})
afterAll(() => rm(base, { recursive: true, force: true }))

async function setup(name: string) {
  const parent = join(base, name)
  for (const [file, text] of Object.entries(FILES)) {
    await mkdir(dirname(join(parent, file)), { recursive: true })
    await writeFile(join(parent, file), text)
  }
  const root = join(parent, "app")
  await linkPackages(root)
  return { root, outside: join(parent, "content-watch-docs"), inside: join(root, "content/in") }
}

async function checkDevSources(poll: false | number) {
  const { root, outside, inside } = await setup("dev-" + poll)
  if (poll)
    await writeFile(
      join(root, "hamur.config.ts"),
      FILES["app/hamur.config.ts"]!.replace(
        'framework: "html"',
        `framework: "html", devServer: { watch: { poll: ${poll} } }`,
      ),
    )
  const port = freePort()
  const origin = `http://localhost:${port}`
  const proc = track(
    Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
      cwd: root,
      env: cliEnv(),
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  let output = ""
  for (const stream of [proc.stdout, proc.stderr])
    void (async () => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) output += decoder.decode(chunk)
    })()
  const until = async (done: () => boolean | Promise<boolean>, what: string, ms = 5_000) => {
    const end = Date.now() + ms
    while (Date.now() < end) {
      if (await Promise.resolve(done()).catch(() => false)) return
      await Bun.sleep(50)
    }
    throw new Error(`Timed out waiting for ${what}\n${output}`)
  }
  const html = async (path: string) => (await fetch(`${origin}${path}`, { headers: { accept: "text/html" } })).text()
  const shows = (path: string, text: string, ms?: number) =>
    until(async () => (await html(path)).includes(text), `${text} at ${path}`, ms)
  let socket: WebSocket | undefined
  try {
    await until(() => output.includes("Local:"), "the dev server", 40_000)
    await shows("/a", "outside one", 20_000)
    await shows("/b", "inside one")

    const messages: string[] = []
    const opened = new WebSocket(`${origin.replace(/^http/, "ws")}/_hamur/reload`, { headers: { origin } } as never)
    socket = opened
    opened.onmessage = (event) => void messages.push(String(event.data))
    await new Promise<void>((resolve, reject) => {
      opened.onopen = () => resolve()
      opened.onerror = () => reject(new Error("the reload socket did not open"))
    })
    const updated = (id: string, collection = "docs") =>
      until(
        () =>
          messages.includes(
            `{"type":"custom","event":"content:update","data":{"collection":"${collection}","id":"${id}"}}`,
          ),
        `content:update of ${id}`,
      )

    await writeFile(join(outside, "a.md"), "outside two\n")
    expect(await html("/a")).toContain("outside two")
    await updated("a")
    await shows("/a", "outside two")
    await writeFile(join(inside, "b.md"), "inside two\n")
    expect(await html("/b")).toContain("inside two")
    await updated("b")
    await shows("/b", "inside two")

    await writeFile(join(root, "../teams/core.yml"), "name: two\n")
    expect(await html("/_hamur/content/dev/chunks/teams.json")).toContain("two")
    await updated("core", "teams")

    await writeFile(join(outside, "c.md"), "outside three\n")
    expect(await html("/c")).toContain("outside three")
    await updated("c")
    await shows("/c", "outside three")
    await rm(join(outside, "c.md"))
    expect(await html("/c")).not.toContain("outside three")
    expect(output).not.toContain("restarting")
  } finally {
    socket?.close()
    await stopProcess(proc)
  }
}

test(
  "hamur dev updates a page of a source outside the app as one inside it: a saved, an added and a removed file",
  () => checkDevSources(false),
  120_000,
)
test("the first request sees content saves before the watcher polls", () => checkDevSources(60_000), 120_000)

test("with build.cache an edited, an added and a removed content file is a miss, outside and inside the app, and so is an edit of content.config.ts", async () => {
  const { root, outside, inside } = await setup("build")
  const build = async () => {
    const proc = Bun.spawn([process.execPath, CLI, "build", root], {
      cwd: root,
      env: cliEnv({ NODE_ENV: "production", HAMUR_LOG_LEVEL: "debug" }),
      stdout: "pipe",
      stderr: "pipe",
    })
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    expect(code, stdout + stderr).toBe(0)
    return (stdout + stderr).includes("Build cache: restored")
  }
  const page = (path: string) => Bun.file(join(root, ".output/public", path, "index.html"))

  expect(await build()).toBe(false)
  expect(await page("a").text()).toContain("outside one")
  expect(await page("b").text()).toContain("inside one")
  expect(await build()).toBe(true)

  for (const [dir, name] of [
    [outside, "a"],
    [inside, "b"],
  ] as const) {
    await writeFile(join(dir, `${name}.md`), `${name} edited\n`)
    expect(await build()).toBe(false)
    expect(await page(name).text()).toContain(`${name} edited`)
    await writeFile(join(dir, `new-${name}.md`), `new ${name}\n`)
    expect(await build()).toBe(false)
    expect(await page(`new-${name}`).text()).toContain(`new ${name}`)
    await rm(join(dir, `new-${name}.md`))
    expect(await build()).toBe(false)
    expect(await page(`new-${name}`).exists()).toBe(false)
  }

  await writeFile(join(outside, "notes.txt"), "read by no source\n")
  expect(await build()).toBe(true)
  const config = join(root, "content.config.ts")
  await writeFile(
    config,
    (await Bun.file(config).text()).replace('cwd: "in", include: "*.md"', 'cwd: "in", include: "x*.md"'),
  )
  expect(await build()).toBe(false)
  expect(await page("b").exists()).toBe(false)
}, 240_000)
