import { afterAll, beforeAll, expect, test } from "bun:test"
import { cp, mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { OVERLAY_HOOK_SCRIPT } from "../packages/hamur/src/dev/overlay.ts"
import { linkPackages } from "./utils/app.ts"
import { clientBundle } from "./utils/dev.ts"
import { diagnostic } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { posix } from "./utils/paths.ts"
import { stopProcess } from "./utils/processes.ts"
import { removeDirectory } from "./utils/remove.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x30, 0x30, 0x30, 0x30])
const ONE_PIXEL = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
let root: string
let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
let base: string
let output = ""

function freePort(): number {
  const probe = Bun.serve({ port: 0, fetch: () => new Response() })
  const { port } = probe
  probe.stop(true)
  return port!
}

async function until<T>(read: () => Promise<T>, done: (value: T) => boolean, what: string, ms = 20_000): Promise<T> {
  const end = Date.now() + ms
  let last: T | undefined
  while (Date.now() < end) {
    try {
      last = await read()
      if (done(last)) return last
    } catch {}
    await Bun.sleep(100)
  }
  throw new Error(`Timed out waiting for ${what}; last value ${JSON.stringify(last)}\n${output}`)
}

async function drain(stream: ReadableStream<Uint8Array>): Promise<void> {
  const decoder = new TextDecoder()
  for await (const chunk of stream) output += decoder.decode(chunk)
}

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-dev-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), root, { recursive: true })
  await linkPackages(root)
  await writeFile(
    join(root, "app/pages/img.ts"),
    `import "../style.css";\nimport logo from "../logo.png";\n\nexport default (): string => \`<main><img src="\${logo}"></main>\`;\n`,
  )
  await writeFile(join(root, "app/style.css"), `body { background: url(./bg.png); }\n`)
  await writeFile(join(root, "app/logo.png"), PNG)
  await writeFile(
    join(root, "app/pages/bare.ts"),
    `import "../bare.css";\n\nexport default (): string => "<main>bare</main>";\n`,
  )
  await writeFile(join(root, "app/bare.css"), `body { background: url(images/bare.png); }\n`)
  await mkdir(join(root, "app/images"), { recursive: true })
  await writeFile(join(root, "app/images/bare.png"), new Uint8Array([...PNG, ...new Uint8Array(200_000).fill(0x34)]))
  await writeFile(join(root, "app/bg.png"), new Uint8Array([...PNG, ...new Uint8Array(200_000).fill(0x32)]))
  const port = freePort()
  base = `http://localhost:${port}`
  proc = Bun.spawn([process.execPath, CLI, "dev", root, "--port", String(port)], {
    env: cliEnv(),
    cwd: root,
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
  )
}, 30_000)

afterAll(async () => {
  if (proc) await stopProcess(proc)
  await removeDirectory(root)
})

const FIXTURE_LOADS = `export { loadIndex } from "./pages/index.ts";\nexport { loadLogBoom } from "./pages/log-boom.ts";\n`

const json = async (path: string) => (await fetch(`${base}${path}`)).json()

const route = (name: string, path: string, body: string, head = "") =>
  `import { defineHandler } from "hamur/server";\n${head}\nexport const ${name} = defineHandler({\n  route: ${JSON.stringify(path)},\n  method: "*",\n  raw: true,\n  handler: (_input, { event }) => {\n${body}\n  },\n});\n`

/** Writes `server/<name>.ts` and lists it in `server/index.ts`, as a handler or as `defineServer` middleware; the returned function takes both back. */
async function expose(
  dir: string,
  name: string,
  source: string,
  as: "handler" | "middleware" = "handler",
): Promise<() => Promise<void>> {
  const door = join(dir, "server/index.ts")
  const before = await readFile(door, "utf8")
  await writeFile(join(dir, `server/${name}.ts`), source)
  const listed =
    as === "handler"
      ? `${before}export { ${name} } from "./${name}.ts";\n`
      : `import { defineServer } from "hamur/server";\nimport { ${name} } from "./${name}.ts";\n${before}export default defineServer({ middleware: [${name}] });\n`
  await writeFile(door, listed)
  return async () => {
    await writeFile(door, before)
    await rm(join(dir, `server/${name}.ts`), { force: true })
  }
}

test("editing a server route applies on the next request, in the same dev process", async () => {
  expect(await json("/api/hello")).toEqual({ hello: "route-1" })
  const pid = proc.pid
  await writeFile(
    join(root, "server/api/hello.ts"),
    `import { defineHandler } from "hamur/server";\n\nexport const apiHello = defineHandler({ route: "/api/hello", method: "*", raw: true, handler: () => ({ hello: "route-2" }) });\n`,
  )
  await until(
    () => json("/api/hello"),
    (body) => (body as { hello: string }).hello === "route-2",
    "the edited route",
  )
  expect(proc.pid).toBe(pid)
  expect(proc.exitCode).toBeNull()
}, 30_000)

test("a file server/index.ts reaches rebuilds the server; another file under server/ does not", async () => {
  const stray = join(root, "server/stray.ts")
  const mark = output.length
  await writeFile(stray, `export const stray = 1;\n`)
  await Bun.sleep(1_500)
  expect(output.slice(mark)).not.toContain("server rebuilt")
  await rm(stray)
  const reached = output.length
  await writeFile(
    join(root, "server/api/hello.ts"),
    `import { defineHandler } from "hamur/server";\n\nexport const apiHello = defineHandler({ route: "/api/hello", method: "*", raw: true, handler: () => ({ hello: "route-3" }) });\n`,
  )
  await until(
    () => json("/api/hello"),
    (body) => (body as { hello: string }).hello === "route-3",
    "the edited route",
  )
  expect(output.slice(reached)).toContain("server/api/hello.ts: server rebuilt")
}, 30_000)

test("adding and removing a server route applies without a restart", async () => {
  const pid = proc.pid
  expect((await fetch(`${base}/api/added`)).status).toBe(404)
  const remove = await expose(root, "added", route("added", "/api/added", "    return { added: true };"))
  await until(
    () => fetch(`${base}/api/added`).then((response) => response.status),
    (status) => status === 200,
    "the added route",
  )
  expect(await json("/api/added")).toEqual({ added: true })
  await remove()
  await until(
    () => fetch(`${base}/api/added`).then((response) => response.status),
    (status) => status === 404,
    "the removed route",
  )
  expect(proc.pid).toBe(pid)
  expect(proc.exitCode).toBeNull()
}, 30_000)

test("adding and removing a server middleware applies without a restart", async () => {
  const header = () => fetch(`${base}/api/hello`).then((response) => response.headers.get("x-added-middleware"))
  expect(await header()).toBeNull()
  const remove = await expose(
    root,
    "addedMiddleware",
    `import { defineMiddleware } from "hamur/server";\n\nexport const addedMiddleware = defineMiddleware(({ event, next }) => {\n  event.response.headers.set("x-added-middleware", "1");\n  return next();\n});\n`,
    "middleware",
  )
  await until(header, (value) => value === "1", "the added middleware")
  await remove()
  await until(header, (value) => value === null, "the removed middleware")
  expect(proc.exitCode).toBeNull()
}, 30_000)

test("editing a loader re-runs it and tells the browser to refresh the page data", async () => {
  const refresh = join(root, ".hamur/dev/virtual/__data-refresh.ts")
  const before = await readFile(refresh, "utf8")
  expect(before).toMatch(/import\.meta\.hot\.data\.refresh = \d+/)
  const html = async () => (await fetch(base, { headers: { accept: "text/html" } })).text()
  expect(await html()).toContain("Loader: loader-1")
  await writeFile(
    join(root, "server/pages/index.ts"),
    `import { defineHandler } from "hamur/server";\n\nexport const loadIndex = defineHandler({ method: "GET", handler: () => ({ version: "loader-2" }) });\n`,
  )
  await until(html, (text) => text.includes("Loader: loader-2"), "the edited loader")
  await until(
    () => readFile(refresh, "utf8"),
    (text) => text !== before,
    "the data refresh signal",
  )
}, 30_000)

test("a page request sent as soon as Bun has the client update gets the new SSR HTML", async () => {
  const script = async () =>
    (await (await fetch(`${base}/_hamur/shell`)).text()).match(/\/_bun\/client\/[^"]+\.js/)?.[0]
  const before = await script()
  expect(before).toBeString()
  await writeFile(
    join(root, "app/pages/index.ts"),
    `import { read, useData } from "@hamur/adapter-html";\nimport { loadIndex } from "#server";\nexport const reads = { index: read(loadIndex) };\nexport default function Home(): string {\n  return \`<main><h1>Loader: \${useData(reads).index.version}</h1><p>page-2</p></main>\`;\n}\n`,
  )
  const end = Date.now() + 5_000
  while ((await script()) === before && Date.now() < end) await Bun.sleep(5)
  expect(await (await fetch(base, { headers: { accept: "text/html" } })).text()).toContain("page-2")
}, 30_000)

test("a client error report is mapped to the app file through the dev bundle, in the overlay answer and the log", async () => {
  // The overlay fetches the script itself; a client rebuild after the bundle was read turns it into a reload stub, so only a report whose script URL is still current counts.
  const info = await until(
    async () => {
      const { script, source } = await clientBundle(base, "<h1>Loader: ")
      const lines = source.split("\n")
      const line = lines.findIndex((text) => text.includes("<h1>Loader: ")) + 1
      const column = lines[line - 1]!.indexOf("<h1>Loader: ") + 1
      expect(line).toBeGreaterThan(0)
      const stack = `Error: crash-client\n    at Home (${script}:${line}:${column})\n    at render (${script}:1:1)`
      const response = await fetch(`${base}/_hamur/overlay`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: "Error: crash-client", stack }),
      })
      const answer = (await response.json()) as { file?: string; line?: number; stack: string }
      const current = (await (await fetch(`${base}/_hamur/shell`)).text()).includes(script.slice(base.length))
      return { ...answer, current }
    },
    (answer) => answer.current,
    "a client error report against the current client bundle",
  )
  const page = join(root, "app/pages/index.ts")
  expect([info.file, info.line]).toEqual([page, 5])
  expect(info.stack).toContain(`at Home (${page}:5:`)
  expect(info.stack.split("\n")[1]).not.toContain("/_bun/client/")
  await until(
    async () => output,
    (text) => text.includes(`[hamur] Client error: Error: crash-client`) && text.includes(`${page}:5:`),
    "the client error log",
  )
}, 30_000)

test("a dev page registers the overlay hook script before Bun's HMR client module", async () => {
  const html = await (await fetch(base, { headers: { accept: "text/html" } })).text()
  const hook = html.indexOf(OVERLAY_HOOK_SCRIPT)
  expect(hook).toBeGreaterThan(-1)
  expect(hook).toBeLessThan(html.indexOf("data-bun-dev-server-script"))
})

test("a WebSocket route works through the dev server, relayed to the worker", async () => {
  const probe = await fetch(`${base}/ws`, {
    headers: {
      upgrade: "websocket",
      connection: "Upgrade",
      "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
      "sec-websocket-version": "13",
    },
  })
  expect(probe.status).toBe(101)
  await probe.body?.cancel()
  const ws = new WebSocket(`${base.replace("http", "ws")}/ws`, { headers: { "x-probe": "dev" } } as never)
  const messages: string[] = []
  const closed = new Promise<CloseEvent>((resolve) => (ws.onclose = resolve))
  ws.onmessage = (event) => messages.push(String(event.data))
  await new Promise((resolve, reject) => {
    ws.onopen = resolve
    ws.onerror = reject
  })
  await until(
    async () => messages.length,
    (count) => count >= 1,
    "the open message",
  )
  ws.send("hi")
  await until(
    async () => messages.length,
    (count) => count >= 2,
    "the echo",
  )
  expect(messages).toEqual(["open dev", "echo hi"])
  ws.send("bye")
  const event = await closed
  expect(event.code).toBe(4000)
  expect(event.reason).toBe("done")
  expect((await fetch(`${base}/ws`)).status).toBe(426)
}, 30_000)

test("the dev relay refuses a WebSocket upgrade from another origin and accepts the page's own", async () => {
  const upgrade = {
    upgrade: "websocket",
    connection: "Upgrade",
    "sec-websocket-key": "dGhlIHNhbXBsZSBub25jZQ==",
    "sec-websocket-version": "13",
  }
  const refused = await fetch(`${base}/ws`, { headers: { ...upgrade, origin: "https://evil.example" } })
  expect(refused.status).toBe(403)
  expect(await refused.json()).toMatchObject({ status: 403, message: "WebSocket origin not allowed" })
  const own = await fetch(`${base}/ws`, { headers: { ...upgrade, origin: base } })
  expect(own.status).toBe(101)
  await own.body?.cancel()
}, 30_000)

test("the client bundle's entry module id names a module the bundle defines", async () => {
  const { source: body } = await clientBundle(base, "main: ")
  const main = body.match(/\n\s*main: ("[^"]+")/)?.[1]
  expect(main).toBeString()
  expect({ main, defined: body.includes(`\n  ${main}: [`) }).toEqual({ main, defined: true })
})

test("a client connecting during a route change checks its bundle only after the new routes are published", async () => {
  const socket = new WebSocket(base.replace("http", "ws") + "/_hamur/reload")
  const file = join(root, "app/pages/bundle-check.ts")
  const events: string[] = []
  socket.onmessage = ({ data }) => {
    const { type, state } = JSON.parse(String(data))
    events.push(state ?? type)
    if (state === "building") socket.send(JSON.stringify({ type: "bundle", script: "/_bun/client/old.js" }))
  }
  try {
    await until(
      async () => events,
      (seen) => seen.includes("reload"),
      "the initial reload stamp",
    )
    events.length = 0
    await writeFile(file, 'export default () => "<main>bundle check</main>"\n')
    await until(
      async () => events,
      (seen) => seen.includes("stale"),
      "the answer to the bundle check",
    )
    expect(events.slice(0, events.indexOf("stale"))).toContain("reload")
  } finally {
    socket.close()
  }
}, 60_000)

test("an imported image has one URL in the SSR HTML and the client bundle, served from disk; a CSS url() over the inline limit is the same URL", async () => {
  const html = await (await fetch(`${base}/img`, { headers: { accept: "text/html" } })).text()
  const src = html.match(/<img src="([^"]+)">/)?.[1] ?? ""
  expect(src).toMatch(/^\/_hamur\/logo-[0-9a-f]{8}\.png$/)
  await clientBundle(base, JSON.stringify(src))
  const image = await fetch(`${base}${src}`)
  expect(image.status).toBe(200)
  expect(image.headers.get("content-type")).toBe("image/png")
  expect(new Uint8Array(await image.arrayBuffer())).toEqual(PNG)
  const etag = image.headers.get("etag")!
  expect(etag).toBeString()
  expect((await fetch(`${base}${src}`, { headers: { "if-none-match": etag } })).status).toBe(304)

  const next = new Uint8Array([...PNG, 0x33])
  await writeFile(join(root, "app/logo.png"), next)
  const again = await (await fetch(`${base}/img`, { headers: { accept: "text/html" } })).text()
  expect(again).toContain(`<img src="${src}">`)
  await until(
    async () => new Uint8Array(await (await fetch(`${base}${src}`)).arrayBuffer()),
    (bytes) => bytes.length === next.length,
    "the rewritten image",
  )

  expect((await fetch(`${base}/_hamur/nothere-00000000.png`)).status).toBe(404)
  for (const path of ["/_hamur/../hamur.config.ts", "/_hamur/%2e%2e/hamur.config.ts", "/_hamur/.env"]) {
    const response = await fetch(`${base}${path}`)
    expect(await response.text()).not.toContain("framework")
  }

  const shell = await (await fetch(`${base}/_hamur/shell`)).text()
  const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
  const css = (
    await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${base}/_hamur/shell`))).text()))
  ).join("\n")
  const background = css.match(/url\("?([^")]+)"?\)/)?.[1] ?? ""
  expect(background).toMatch(/^\/_hamur\/bg-[0-9a-f]{8}\.png$/)
  expect((await fetch(`${base}${background}`)).status).toBe(200)
}, 30_000)

test("a CSS url() without ./ over the inline limit is a served file, not a data: URI", async () => {
  const shell = await (await fetch(`${base}/_hamur/shell`)).text()
  const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
  const css = (
    await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${base}/_hamur/shell`))).text()))
  ).join("\n")
  expect(css).not.toContain("data:image/png")
  const urls = [...css.matchAll(/url\("?([^")]+)"?\)/g)].map((match) => match[1]!)
  expect(urls.length).toBeGreaterThanOrEqual(2)
  for (const url of urls) expect((await fetch(`${base}${url}`)).status).toBe(200)
}, 30_000)

test("a CSS url(/…) that names a file of public/ stays its URL and the dev server answers it", async () => {
  try {
    await mkdir(join(root, "public/fonts"), { recursive: true })
    await writeFile(join(root, "public/fonts/dev.woff2"), new Uint8Array(20_000).fill(7))
    await writeFile(join(root, "app/root-url.css"), `@font-face { font-family: f; src: url(/fonts/dev.woff2); }\n`)
    await writeFile(
      join(root, "app/pages/root-url.ts"),
      `import "../root-url.css";\n\nexport default (): string => "<main>root url</main>";\n`,
    )
    const css = await until(
      async () => {
        const shell = await (await fetch(`${base}/_hamur/shell`)).text()
        const sheets = [...shell.matchAll(/<link[^>]+href="([^"]+\.css)"/g)].map((match) => match[1]!)
        return (
          await Promise.all(sheets.map(async (href) => (await fetch(new URL(href, `${base}/_hamur/shell`))).text()))
        ).join("\n")
      },
      (text) => /url\("?\/fonts\/dev\.woff2"?\)/.test(text),
      "the stylesheet with the public URL",
    ).catch(async (error: Error) => {
      const mark = output.length
      const page = join(root, "app/pages/root-url.ts")
      await writeFile(page, `${await readFile(page, "utf8")}\n`)
      const resaved = await until(
        async () => output.slice(mark),
        (text) => text.includes("server rebuilt"),
        "a rebuild for a second save of app/pages/root-url.ts",
        3_000,
      ).then(
        () => "a second save was handled: the first save's event was lost or came later than the wait",
        () => "a second save was not handled either: the watcher or its queue is stuck",
      )
      error.message = `${error.message}\n${resaved}`
      throw error
    })
    expect(css).not.toContain("data:font/woff2")
    expect((await fetch(`${base}/fonts/dev.woff2`)).status).toBe(200)
  } finally {
    await rm(join(root, "app/pages/root-url.ts"), { force: true })
    await rm(join(root, "app/root-url.css"), { force: true })
  }
}, 40_000)

const status = (path: string) => fetch(`${base}${path}`).then((response) => response.status)

test("a crashed server process is replaced: each request after a crash is served, three times in a row", async () => {
  const from = output.length
  const remove = await expose(
    root,
    "crash",
    route(
      "crash",
      "/api/crash",
      `    setTimeout(() => {\n      throw new Error("boom async");\n    }, 10);\n    return { ok: 1 };`,
    ),
  )
  for (let round = 1; round <= 3; round++) {
    await until(
      () => status("/api/crash"),
      (code) => code === 200,
      `the crash route, round ${round}`,
    )
    await until(
      async () => output.slice(from).split("restarting it").length - 1,
      (count) => count >= round,
      `the restart log, round ${round}`,
    )
    await until(
      () => status("/api/hello"),
      (code) => code === 200,
      `the server after crash ${round}`,
      10_000,
    )
    // Two crashes within 1 s of ready in a row count as a boot crash loop.
    await Bun.sleep(1_100)
  }
  expect(output.slice(from)).toContain("[hamur] The server process exited with code 1; restarting it")
  expect(output.slice(from)).not.toContain("ERR_IPC_CHANNEL_CLOSED")
  await remove()
  await until(
    () => status("/api/crash"),
    (code) => code === 404,
    "the removed crash route",
  )
}, 60_000)

test("adding or removing app/error.ts rewrites the client virtual module and reloads the page", async () => {
  const virtualDir = join(root, ".hamur/dev/virtual")
  const stamp = async () =>
    Number((await readFile(join(virtualDir, "client-entry.ts"), "utf8")).match(/stamp=(\d+)/)?.[1])
  const cases = [
    {
      file: join(root, "app/error.ts"),
      source: `export default (): string => "<h1>custom error</h1>";\n`,
      virtual: join(virtualDir, "error-page.ts"),
    },
  ]
  for (const { file, source, virtual } of cases) {
    const before = await stamp()
    expect(await readFile(virtual, "utf8")).not.toContain(file)
    await writeFile(file, source)
    await until(
      () => readFile(virtual, "utf8"),
      (text) => text.includes(JSON.stringify(file)),
      `${virtual} importing ${file}`,
    )
    await until(stamp, (value) => value > before, "the reload stamp after adding")
    const added = await stamp()
    await rm(file)
    await until(
      () => readFile(virtual, "utf8"),
      (text) => !text.includes(file),
      `${virtual} without ${file}`,
    )
    await until(stamp, (value) => value > added, "the reload stamp after removing")
  }
}, 60_000)

test("hamur dev serves no public/ dotfile outside .well-known/", async () => {
  await mkdir(join(root, "public/.well-known"), { recursive: true })
  await mkdir(join(root, "public/a"), { recursive: true })
  await mkdir(join(root, "public/.git"), { recursive: true })
  await writeFile(join(root, "public/.env"), "SECRET=1")
  await writeFile(join(root, "public/a/.hidden"), "SECRET=2")
  await writeFile(join(root, "public/.git/config"), "[core]")
  await writeFile(join(root, "public/.well-known/security.txt"), "Contact: mailto:a@example.com\n")
  try {
    await until(
      () => fetch(`${base}/.well-known/security.txt`).then((response) => response.text()),
      (text) => text.startsWith("Contact:"),
      "the .well-known file",
    )
    for (const path of ["/.env", "/%2eenv", "/a/.hidden", "/.git/config"]) {
      for (const accept of ["*/*", "text/html"]) {
        const response = await fetch(`${base}${path}`, { headers: { accept } })
        expect(await response.text()).not.toMatch(/SECRET|\[core\]/)
        if (accept === "*/*") expect(response.status).toBe(404)
      }
    }
  } finally {
    await rm(join(root, "public"), { recursive: true, force: true })
  }
}, 60_000)

test("a file added to or removed from public/ is served and listed for the client without a rebuild or a reload", async () => {
  const virtualDir = join(root, ".hamur/dev/virtual")
  const before = output.length
  const remove = await expose(
    root,
    "generation",
    route("generation", "/api/generation", "    return { id };", "const id = crypto.randomUUID();\n"),
  )
  await until(
    () => json("/api/generation") as Promise<{ id: string }>,
    (body) => typeof body.id === "string",
    "the generation route",
  )
  await until(
    async () => output.slice(before),
    (text) => text.includes("Reloading the browser"),
    "the reload for the added route",
  )
  // macOS can report the two files in two bursts and rebuild again for the route's own; once a save of it is served, a late event is a repeat.
  const saved = output.length
  await writeFile(
    join(root, "server/generation.ts"),
    route("generation", "/api/generation", "    return { id, saved: true };", "const id = crypto.randomUUID();\n"),
  )
  const boot = await until(
    () => json("/api/generation") as Promise<{ id: string; saved?: boolean }>,
    (body) => body.saved === true,
    "the saved generation route",
  )
  await until(
    async () => output.slice(saved),
    (text) => text.includes("server/generation.ts: server rebuilt"),
    "the rebuild for the saved route",
  )
  const stamp = async () =>
    Number((await readFile(join(virtualDir, "client-entry.ts"), "utf8")).match(/stamp=(\d+)/)?.[1])
  const listed = (name: string) =>
    readFile(join(virtualDir, "client-paths.ts"), "utf8").then((text) => text.includes(name))
  const reloads = await stamp()
  const mark = output.length

  await mkdir(join(root, "public"), { recursive: true })
  await writeFile(join(root, "public/added.png"), PNG)
  await until(
    () => fetch(`${base}/added.png`).then((response) => response.status),
    (status) => status === 200,
    "the added public file",
  )
  expect(new Uint8Array(await (await fetch(`${base}/added.png`)).arrayBuffer())).toEqual(PNG)
  await until(() => listed("/added.png"), Boolean, "client-paths listing the added file")
  expect(await readFile(join(virtualDir, "client-paths.ts"), "utf8")).toContain("import.meta.hot.accept()")

  await rm(join(root, "public/added.png"))
  await until(
    () => listed("/added.png"),
    (found) => !found,
    "client-paths without the removed file",
  )
  await until(
    () => fetch(`${base}/added.png`).then((response) => response.status),
    (status) => status === 404,
    "the removed public file",
  )
  await Bun.sleep(1_000)

  const generation = await json("/api/generation")
  if (JSON.stringify(generation) !== JSON.stringify(boot))
    throw new Error(
      `the generation route was evaluated again after the added route was served\n${output.slice(before)}`,
    )
  expect(await stamp()).toBe(reloads)
  expect(output.slice(mark)).not.toContain("server rebuilt")
  expect(output.slice(mark)).not.toContain("Reloading the browser")
  await remove()
  await until(
    () => fetch(`${base}/api/generation`).then((response) => response.status),
    (status) => status === 404,
    "the removed generation route",
  )
}, 60_000)

test("a scan error in a running dev server prints its message on one line, without Hamur's stack", async () => {
  const from = output.length
  const file = join(root, "app/pages/index.load.ts")
  await writeFile(file, `export const load = () => ({});\n`)
  await until(
    async () => output.slice(from),
    (text) => text.includes("load files are gone"),
    "the scan error",
  )
  await Bun.sleep(200)
  const logged = output.slice(from)
  expect(logged).toContain(
    `[hamur] app/pages/index.load.ts: ${diagnostic("HAMUR_E1507", "load files are gone; the page names its data in export const reads. Run: hamur upgrade --fix")}\n`,
  )
  expect(logged).not.toMatch(/at (?:async )?(?:checkPageFiles|scanPages)/)
  await rm(file)
  await until(
    () => status("/api/hello"),
    (code) => code === 200,
    "the server after the load file is removed",
  )
}, 30_000)

test("a page importing a .server file answers 500 with the importing line from the first build", async () => {
  const other = await mkdtemp(join(tmpdir(), "hamur-dev-server-import-"))
  let child: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
  try {
    await cp(join(import.meta.dir, "fixtures/dev-server"), other, { recursive: true })
    await linkPackages(other)
    await writeFile(join(other, "app/secret.server.ts"), `export const load = (): number => 1;\n`)
    await writeFile(
      join(other, "app/pages/p2.ts"),
      `import { load } from "../secret.server";\n\nexport default (): string => \`<p>\${typeof load}</p>\`;\n`,
    )
    const port = freePort()
    child = Bun.spawn([process.execPath, CLI, "dev", other, "--port", String(port)], {
      env: cliEnv(),
      cwd: other,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    let log = ""
    const collect = async (stream: ReadableStream<Uint8Array>) => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    }
    void collect(child.stdout)
    void collect(child.stderr)
    const answer = await until(
      () =>
        fetch(`http://localhost:${port}/p2`, { headers: { accept: "text/html" } }).then(async (response) => ({
          status: response.status,
          text: await response.text(),
        })),
      (result) => result.status === 500,
      "the 500 for the page that imports a .server file",
    ).catch((error: Error) => {
      throw new Error(`${error.message}\n${log}`)
    })
    // The document request answers Bun's build-error page, which carries the error base64-encoded.
    const encoded = answer.text.match(/atob\("([^"]+)"\)/)?.[1] ?? ""
    expect(Buffer.from(encoded, "base64").toString("latin1")).toContain("app/pages/p2.ts:1:22")
    expect(log).toContain("app/pages/p2.ts:1:22")
  } finally {
    if (child) await stopProcess(child)
    await removeDirectory(other)
  }
}, 40_000)

async function withDevServer<T>(
  files: Record<string, string>,
  use: (base: string, log: () => string, root: string, pid: number) => Promise<T>,
): Promise<T> {
  const other = await mkdtemp(join(tmpdir(), "hamur-dev-guard-"))
  let child: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
  try {
    await cp(join(import.meta.dir, "fixtures/dev-server"), other, { recursive: true })
    await linkPackages(other)
    for (const [file, content] of Object.entries(files)) {
      await mkdir(join(other, file, ".."), { recursive: true })
      await writeFile(join(other, file), content)
    }
    const port = freePort()
    child = Bun.spawn([process.execPath, CLI, "dev", other, "--port", String(port)], {
      env: cliEnv(),
      cwd: other,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    let log = ""
    const collect = async (stream: ReadableStream<Uint8Array>) => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    }
    void collect(child.stdout)
    void collect(child.stderr)
    const deadline = Date.now() + 20_000
    while (!log.includes("Local:") && Date.now() < deadline) await Bun.sleep(100)
    return await use(`http://localhost:${port}`, () => log, other, child.pid)
  } finally {
    if (child) await stopProcess(child)
    await removeDirectory(other)
  }
}

test("the client build in dev refuses server/ code with the import chain, in the build-error page and the log", async () => {
  const chain =
    "server/utils/db.ts is server-only (server/) and cannot be imported from client code: app/pages/leak.ts → app/utils/a.ts → server/utils/db.ts"
  await withDevServer(
    {
      "server/utils/db.ts": `export const db = { query: () => "DB" };\n`,
      "app/utils/a.ts": `import { db } from "../../server/utils/db.ts";\n\nexport const a = (): string => db.query();\n`,
      "app/pages/leak.ts": `import { a } from "../utils/a.ts";\n\nexport default (): string => \`<p>\${typeof a}</p>\`;\n`,
    },
    async (base, log) => {
      const answer = await until(
        () =>
          fetch(`${base}/leak`, { headers: { accept: "text/html" } }).then(async (response) => ({
            status: response.status,
            text: await response.text(),
          })),
        (result) => result.status === 500,
        "the build-error page for a page that reaches server/ code",
      ).catch((error: Error) => {
        throw new Error(`${error.message}\n${log()}`)
      })
      const encoded = answer.text.match(/atob\("([^"]+)"\)/)?.[1] ?? ""
      expect(Buffer.from(encoded, "base64").toString("utf8")).toContain(chain)
      expect(log()).toContain(`app/utils/a.ts:1:20: HAMUR_E1371 ${chain}`)
    },
  )
}, 40_000)

test("serverOnly() in the dev client bundle throws and keeps the server code out", async () => {
  await withDevServer(
    {
      "server/utils/db.ts": `export const db = { query: () => "DB_QUERY_MARKER" };\n`,
      "app/pages/leak.ts": `import { serverOnly } from "hamur/app";\nimport { db } from "../../server/utils/db.ts";\n\nexport const q = serverOnly(() => db.query());\nexport default (): string => "<p>" + typeof q + "</p>";\n`,
    },
    async (base) => {
      expect((await fetch(`${base}/leak`, { headers: { accept: "text/html" } })).status).toBe(200)
      const { source } = await clientBundle(base, "serverOnly() function called in the browser")
      expect(source).not.toContain("DB_QUERY_MARKER")
    },
  )
}, 40_000)

test("a server function in dev: the client bundle holds its stub and no handler, the dev server answers its id", async () => {
  const id = new Bun.CryptoHasher("sha256").update("#server#getClock").digest("hex").slice(0, 16)
  await withDevServer(
    {
      "server/index.ts": `export { getClock } from "./clock.ts";\n${FIXTURE_LOADS}`,
      "server/clock.ts": `import { defineHandler } from "hamur/server";\n\nexport const getClock = defineHandler({ handler: () => ({ at: new Date(1), mark: "CLOCK_HANDLER_MARK" }) });\n`,
      "app/pages/clock.ts": `import { getClock } from "#server";\n\nexport default (): string => "<p>" + getClock.url + "</p>";\n`,
    },
    async (base) => {
      expect(await (await fetch(`${base}/clock`, { headers: { accept: "text/html" } })).text()).toContain(
        `<p>/_hamur/fn/${id}</p>`,
      )
      const { source } = await clientBundle(base, `/_hamur/fn/${id}`)
      expect(source).not.toContain("CLOCK_HANDLER_MARK")
      const answer = await fetch(`${base}/_hamur/fn/${id}`, {
        method: "POST",
        headers: { "content-type": "application/json" },
      })
      expect([answer.status, answer.headers.get("x-hamur-fn")]).toEqual([200, "value"])
      expect(await answer.text()).toContain("CLOCK_HANDLER_MARK")
    },
  )
}, 40_000)

test("removing a used export from server/index.ts shows the message in the overlay and the terminal, and the old stub stops answering; the fix answers again", async () => {
  const door = `export { a, b } from "./q.ts";\n${FIXTURE_LOADS}`
  const message = `app/pages/door.ts imports b from "#server", which server/index.ts does not export; add it: export { b } from "./q.ts"`
  await withDevServer(
    {
      "server/index.ts": door,
      "server/q.ts": `import { defineHandler } from "hamur/server";\n\nexport const a = defineHandler({ handler: () => 1 });\nexport const b = defineHandler({ handler: () => 2 });\n`,
      "app/pages/door.ts": `import { a, b } from "#server";\n\nexport default (): string => "<p>" + a.url + b.url + "</p>";\n`,
    },
    async (base, log, root) => {
      const page = () => fetch(`${base}/door`, { headers: { accept: "text/html" } })
      expect((await page()).status).toBe(200)
      await writeFile(join(root, "server/index.ts"), `export { a } from "./q.ts";\n${FIXTURE_LOADS}`)
      const refused = await until(page, (response) => response.status === 500, "the page to stop serving the old stub")
      expect((await refused.text()).replaceAll("&quot;", '"')).toContain(message)
      await until(
        async () => log(),
        (text) => text.includes(message),
        "the terminal to carry the message",
      )
      await writeFile(join(root, "server/index.ts"), door)
      await until(page, (response) => response.status === 200, "the page to answer again")
    },
  )
}, 60_000)

const BOOT_DOOR = `import { defineServer } from "hamur/server";\nimport boot from "./plugins/boot.ts";\n\n${FIXTURE_LOADS}export default defineServer({ plugins: [boot] });\n`
const BOOT_OK = `import { definePlugin } from "hamur/server";\n\nexport default definePlugin(() => {});\n`

test("a server plugin that throws at boot answers every page with the overlay naming its file, and the fix serves without a restart", async () => {
  await withDevServer(
    {
      "server/index.ts": BOOT_DOOR,
      "server/plugins/boot.ts": `import { definePlugin } from "hamur/server";\n\nexport default definePlugin(() => {\n  throw new Error("boot <b>failed</b>");\n});\n`,
    },
    async (base, _log, root) => {
      const page = () => fetch(`${base}/`, { headers: { accept: "text/html" } })
      const refused = await page()
      expect(refused.status).toBe(500)
      expect(refused.headers.get("x-hamur-overlay")).toBe("1")
      const html = await refused.text()
      expect(posix(html)).toContain("server/plugins/boot.ts")
      expect(html).toContain("boot &lt;b&gt;failed&lt;/b&gt;")
      expect(html).not.toContain("<b>failed</b>")
      expect((await fetch(`${base}/about`, { headers: { accept: "text/html" } })).status).toBe(500)
      await writeFile(join(root, "server/plugins/boot.ts"), BOOT_OK)
      await until(page, (response) => response.status === 200, "the page to answer after the fix")
    },
  )
}, 60_000)

test("a syntax error in a server file answers the overlay naming the file, and the fix serves without a restart", async () => {
  await withDevServer(
    {
      "server/index.ts": BOOT_DOOR,
      "server/plugins/boot.ts": `export default definePlugin(( => {});\n`,
    },
    async (base, _log, root) => {
      const page = () => fetch(`${base}/`, { headers: { accept: "text/html" } })
      const refused = await page()
      expect(refused.status).toBe(500)
      expect(await refused.text()).toContain("server/plugins/boot.ts")
      await writeFile(join(root, "server/plugins/boot.ts"), BOOT_OK)
      await until(page, (response) => response.status === 200, "the page to answer after the fix")
    },
  )
}, 60_000)

const stampPlugin = (header: string, value: string) =>
  `import { appendFileSync } from "node:fs";\nimport { join } from "node:path";\nimport { definePlugin } from "hamur/server";\n\nexport default definePlugin((server) => {\n  server.hooks.hook("beforeResponse", (_event, response) => void response.headers.set(${JSON.stringify(header)}, ${JSON.stringify(value)}));\n  server.hooks.hook("close", () => appendFileSync(join(process.cwd(), "close.log"), ${JSON.stringify(header + "=" + value)} + "\\n"));\n});\n`
const stampDoor = (names: string[]) =>
  `import { defineServer } from "hamur/server";\n${names.map((name) => "import " + name + ' from "./plugins/' + name + '.ts";\n').join("")}\n${FIXTURE_LOADS}export default defineServer({ plugins: [${names.join(", ")}] });\n`

test("saving, adding and removing a server plugin listed in defineServer changes the next response without a restart, and the retired generation's close hook runs once", async () => {
  await withDevServer(
    { "server/index.ts": stampDoor(["stamp"]), "server/plugins/stamp.ts": stampPlugin("x-stamp", "one") },
    async (base, log, root, pid) => {
      const headers = async () => (await fetch(`${base}/`, { headers: { accept: "text/html" } })).headers
      const closed = () => readFile(join(root, "close.log"), "utf8")
      expect((await headers()).get("x-stamp")).toBe("one")
      await writeFile(join(root, "server/plugins/stamp.ts"), stampPlugin("x-stamp", "two"))
      await until(headers, (value) => value.get("x-stamp") === "two", "the saved plugin")
      await until(closed, (text) => text === "x-stamp=one\n", "the retired generation's close hook")
      await Bun.sleep(1_000)
      expect(await closed()).toBe("x-stamp=one\n")
      await writeFile(join(root, "server/plugins/extra.ts"), stampPlugin("x-extra", "yes"))
      await writeFile(join(root, "server/index.ts"), stampDoor(["stamp", "extra"]))
      await until(headers, (value) => value.get("x-extra") === "yes", "the added plugin")
      expect((await headers()).get("x-stamp")).toBe("two")
      await writeFile(join(root, "server/index.ts"), stampDoor(["stamp"]))
      await until(headers, (value) => value.get("x-extra") === null, "the removed plugin")
      expect((await headers()).get("x-stamp")).toBe("two")
      expect(log().match(/Local:/g)?.length).toBe(1)
      expect(process.kill(pid, 0)).toBe(true)
    },
  )
}, 90_000)

test("adding a client part to handlerMiddleware in server/index.ts reaches the dev client bundle", async () => {
  const guard = `import { defineMiddleware } from "hamur/app";\n\nexport const guard = defineMiddleware({ client: ({ next }) => next({ headers: { "x-guard": "GUARD_CLIENT_MARK" } }) });\n`
  await withDevServer(
    {
      "server/index.ts": `export { a } from "./q.ts";\n${FIXTURE_LOADS}`,
      "server/q.ts": `import { defineHandler } from "hamur/server";\n\nexport const a = defineHandler({ handler: () => 1 });\n`,
      "server/guard.ts": guard,
      "app/pages/door.ts": `import { a } from "#server";\n\nexport default (): string => "<p>" + a.url + "</p>";\n`,
    },
    async (base, log, root) => {
      expect((await fetch(`${base}/door`, { headers: { accept: "text/html" } })).status).toBe(200)
      expect((await clientBundle(base, "/_hamur/fn/")).source).not.toContain("GUARD_CLIENT_MARK")
      await writeFile(
        join(root, "server/index.ts"),
        `import { defineServer } from "hamur/server";\nimport { guard } from "./guard.ts";\n\nexport { a } from "./q.ts";\n${FIXTURE_LOADS}export default defineServer({ handlerMiddleware: [guard] });\n`,
      )
      await clientBundle(base, "GUARD_CLIENT_MARK").catch((error: Error) => {
        throw new Error(`${error.message}\n${log()}`)
      })
    },
  )
}, 60_000)

test("adding a client part to a module door's handlerMiddleware reaches the dev client bundle", async () => {
  const guard = `import { defineMiddleware } from "hamur/app";\n\nexport const guard = defineMiddleware({ client: ({ next }) => next({ headers: { "x-guard": "MODULE_GUARD_MARK" } }) });\n`
  await withDevServer(
    {
      "hamur.config.ts": `import m from "./modules/m/module.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [m()] }));\n`,
      "modules/m/module.ts": `import { addServer, defineModule } from "hamur/kit";\n\nexport default defineModule({ meta: { name: "m" }, setup() { addServer(import.meta.dir + "/server.ts"); } });\n`,
      "modules/m/server.ts": `export { a } from "./q.ts";\n`,
      "modules/m/q.ts": `import { defineHandler } from "hamur/server";\n\nexport const a = defineHandler({ handler: () => 1 });\n`,
      "modules/m/guard.ts": guard,
      "server/index.ts": `export { a } from "#server/m";\n${FIXTURE_LOADS}`,
      "app/pages/door.ts": `import { a } from "#server";\n\nexport default (): string => "<p>" + a.url + "</p>";\n`,
    },
    async (base, log, root) => {
      expect((await fetch(`${base}/door`, { headers: { accept: "text/html" } })).status).toBe(200)
      expect((await clientBundle(base, "/_hamur/fn/")).source).not.toContain("MODULE_GUARD_MARK")
      await writeFile(
        join(root, "modules/m/server.ts"),
        `import { defineServer } from "hamur/server";\nimport { guard } from "./guard.ts";\n\nexport { a } from "./q.ts";\nexport default defineServer({ handlerMiddleware: [guard] });\n`,
      )
      await clientBundle(base, "MODULE_GUARD_MARK").catch((error: Error) => {
        throw new Error(`${error.message}\n${log()}`)
      })
    },
  )
}, 60_000)

test("requests during a respawn after a crash and a page added and removed never read a removed build file", async () => {
  const page = join(root, "app/pages/extra.ts")
  const remove = await expose(
    root,
    "crashGen",
    route(
      "crashGen",
      "/api/crash-gen",
      `    setTimeout(() => {\n      throw new Error("boom gen");\n    }, 10);\n    return { ok: 1 };`,
    ),
  )
  await until(
    () => status("/api/crash-gen"),
    (code) => code === 200,
    "the crash route",
  )
  const answers: string[] = []
  const requests = (async () => {
    for (let i = 0; i < 20; i++) {
      answers.push(
        await fetch(`${base}/`, { headers: { accept: "text/html" } }).then(
          (response) => response.text(),
          (error) => String(error),
        ),
      )
      await Bun.sleep(30)
    }
  })()
  await Bun.sleep(100)
  await writeFile(page, `export default (): string => "<p>extra</p>";\n`)
  await Bun.sleep(300)
  await rm(page)
  await requests
  expect(answers.filter((text) => text.includes("ENOENT"))).toEqual([])
  await remove()
  await until(
    () => status("/api/crash-gen"),
    (code) => code === 404,
    "the removed crash route",
  )
}, 60_000)

test("a document request during a client build error answers Bun's build-error page; the fix answers SSR HTML again", async () => {
  const file = join(root, "app/pages/index.ts")
  const good = await readFile(file, "utf8")
  const page = () =>
    fetch(base, { headers: { accept: "text/html" } }).then(async (response) => ({
      status: response.status,
      cache: response.headers.get("cache-control"),
      text: await response.text(),
    }))
  await writeFile(file, good.replace("export default", "const oops = ;\n\nexport default"))
  const broken = await until(page, (answer) => answer.status === 500, "the build-error answer")
  expect(broken.text).toContain("Build Failed")
  expect(broken.cache).toBe("no-store")
  expect(broken.text).not.toContain("Loader: ")
  expect(await status("/api/hello")).toBe(200)
  await writeFile(file, good)
  const fixed = await until(page, (answer) => answer.status === 200, "the SSR HTML after the fix", 5_000)
  expect(fixed.text).toContain("Loader: ")
}, 30_000)

test("the JSON error answer of a server route or middleware carries the mapped stack in dev", async () => {
  const answer = async (path: string, headers?: Record<string, string>) => {
    const response = await fetch(`${base}${path}`, { headers })
    return {
      status: response.status,
      body: (await response.json()) as { status: number; message: string; stack?: string[] },
    }
  }
  const removeRoute = await expose(
    root,
    "stack",
    route(
      "stack",
      "/api/stack",
      `    if (event.url.searchParams.has("gone")) throw createError({ status: 404 });\n    throw new Error("route boom");`,
      `import { createError } from "hamur/server";\n`,
    ),
  )
  const removeMiddleware = await expose(
    root,
    "stackMiddleware",
    `import { defineMiddleware } from "hamur/server";\n\nexport const stackMiddleware = defineMiddleware(({ event, next }) => {\n  if (event.request.headers.has("x-stack-boom")) throw new Error("middleware boom");\n  return next();\n});\n`,
    "middleware",
  )
  try {
    const thrown = await until(
      () => answer("/api/stack"),
      (value) => value.status === 500 && value.body.message === "route boom",
      "the throwing route",
    )
    expect(thrown.body.status).toBe(500)
    expect(thrown.body.stack![0]).toContain("server/stack.ts:10")
    expect(thrown.body.stack![0]).not.toContain(root)
    expect(thrown.body.stack!.length).toBeLessThanOrEqual(30)
    expect((await answer("/api/stack?gone")).body.stack).toBeUndefined()
    const guarded = await until(
      () => answer("/api/stack", { "x-stack-boom": "1" }),
      (value) => value.body.message === "middleware boom",
      "the throwing middleware",
    )
    expect(guarded.body.stack![0]).toContain("server/stackMiddleware.ts:4")
  } finally {
    await removeMiddleware()
    await removeRoute()
  }
}, 60_000)

const lines = () => output.split("\n")
const requestLine = (path: string, status: number) =>
  new RegExp(`^\\[hamur\\] GET ${path.replace(/[/.]/g, "\\$&")} ${status} \\d+(\\.\\d)?ms$`, "m")

test("hamur dev prints the bare request line for a page, and none for the reload endpoint or a build asset", async () => {
  const page = await fetch(`${base}/about`, { headers: { accept: "text/html" } })
  expect(page.status).toBe(200)
  await until(
    async () => output,
    (text) => requestLine("/about", 200).test(text),
    "the request line of /about",
  )
  const logo = (await (await fetch(`${base}/img`, { headers: { accept: "text/html" } })).text()).match(
    /\/_hamur\/logo-[0-9a-f]{8}\.png/,
  )![0]
  expect((await fetch(`${base}${logo}`)).status).toBe(200)
  await fetch(`${base}/_hamur/reload`)
  await clientBundle(base, "main: ")
  await fetch(`${base}/api/hello`)
  await until(
    async () => output,
    (text) => requestLine("/api/hello", 200).test(text),
    "the request line of the sentinel",
  )
  expect(
    lines().filter(
      (line) =>
        line.startsWith("[hamur] GET") &&
        (line.includes("/_hamur/reload") || line.includes("/_bun/") || line.includes("logo-")),
    ),
  ).toEqual([])
}, 30_000)

test("hamur dev answers a page with a Server-Timing header that holds total", async () => {
  const page = await fetch(`${base}/about`, { headers: { accept: "text/html" } })
  expect(page.status).toBe(200)
  await page.arrayBuffer()
  expect(page.headers.get("server-timing")).toMatch(/(^|, )total;dur=\d+\.\d$/)
})

test("100 concurrent requests never split or interleave a line of the terminal", async () => {
  const before = lines().length - 1
  await Promise.all(
    Array.from({ length: 100 }, (_, i) =>
      fetch(`${base}/about?n=${i}`, { headers: { accept: "text/html" } }).then((response) => response.text()),
    ),
  )
  await until(
    async () =>
      lines()
        .slice(before)
        .filter((line) => line.startsWith("[hamur] GET /about")).length,
    (count) => count >= 100,
    "100 request lines",
  )
  const printed = lines()
    .slice(before)
    .filter((line) => line.trim())
  const isRequest = (line: string) => /^\[hamur\] GET \/about 200 \d+(\.\d)?ms$/.test(line)
  expect(printed.filter(isRequest)).toHaveLength(100)
  // A watcher or bundler line from an earlier test may land in this window; it must be whole and no piece of a request line.
  for (const line of printed.filter((line) => !isRequest(line))) {
    expect(line).toMatch(/^(\[hamur\] \S.*|Bundled page in \d+ms: \S+)$/)
    expect(line).not.toMatch(/GET|\/about|\d(\.\d)?ms$/)
  }
}, 30_000)

const events = (text: string) =>
  text
    .split("\n")
    .filter((line) => line.startsWith("data: "))
    .map((line) => JSON.parse(line.slice(6)) as { msg: string; level: string; bindings: { reqId?: string } })

test("GET /_hamur/logs?once=1 answers the buffered records as text/event-stream and closes; reqId keeps one request", async () => {
  const page = await fetch(`${base}/about?id`, { headers: { accept: "text/html" } })
  const id = page.headers.get("x-request-id")!
  expect(id).toBeString()
  await page.text()
  const all = await fetch(`${base}/_hamur/logs?once=1`)
  expect(all.status).toBe(200)
  expect(all.headers.get("content-type")).toStartWith("text/event-stream")
  const records = events(await all.text())
  expect(records.length).toBeGreaterThan(1)
  const own = records.filter((record) => record.bindings.reqId === id)
  expect(own.map((record) => record.msg)).toEqual([expect.stringMatching(/^GET \/about 200 /)])
  const one = events(await (await fetch(`${base}/_hamur/logs?once=1&reqId=${id}`)).text())
  expect(one).toEqual(own)
  expect(lines().some((line) => line.includes("/_hamur/logs"))).toBe(false)
}, 30_000)

test("an open /_hamur/logs stream receives a new record before its first : ping heartbeat, and then the heartbeat", async () => {
  const abort = new AbortController()
  const stream = await fetch(`${base}/_hamur/logs`, { signal: abort.signal })
  const reader = stream.body!.getReader()
  const decoder = new TextDecoder()
  let text = ""

  const pump = (async () => {
    try {
      for (;;) {
        const chunk = await reader.read()
        if (chunk.done) return
        text += decoder.decode(chunk.value)
      }
    } catch {}
  })()
  await Bun.sleep(300)
  const count = (seen: string) => seen.split("GET /api/hello 200").length
  const known = count(text)
  await fetch(`${base}/api/hello`)
  const withRecord = await until(
    async () => text,
    (seen) => count(seen) > known,
    "the new record",
    10_000,
  )
  expect(withRecord).not.toContain(": ping")
  await until(
    async () => text,
    (seen) => seen.includes(": ping"),
    "the heartbeat",
    20_000,
  )
  abort.abort()
  await pump
}, 40_000)

test("a page whose read logs and then throws answers the overlay with a Log section holding the line, escaped", async () => {
  const response = await fetch(`${base}/log-boom`, { headers: { accept: "text/html" } })
  expect(response.status).toBe(500)
  const html = await response.text()
  expect(html).toContain("<summary>Log</summary>")
  expect(html).toMatch(/\d\d:\d\d:\d\d\.\d{3} info before &lt;b&gt;/)
  expect(html).not.toContain("before <b>")
  expect(html).toMatch(/error \[hamur\] loader boom/)
  expect(html).toContain(`<meta name="hamur-request-id" content="${response.headers.get("x-request-id")}">`)
  await until(
    async () => output,
    (text) => text.includes("before <b>"),
    "the line of the read in the terminal",
  )
}, 30_000)

test("hamur dev --debug prints the debug record of a route", async () => {
  const debugRoot = await mkdtemp(join(tmpdir(), "hamur-dev-debug-"))
  let text = ""
  const port = freePort()
  await cp(join(import.meta.dir, "fixtures/dev-server"), debugRoot, { recursive: true })
  await linkPackages(debugRoot)
  const child = Bun.spawn([process.execPath, CLI, "dev", debugRoot, "--port", String(port), "--debug"], {
    env: cliEnv(),
    cwd: debugRoot,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const decoder = new TextDecoder()
  for (const stream of [child.stdout, child.stderr])
    void (async () => {
      for await (const chunk of stream) text += decoder.decode(chunk)
    })()
  try {
    await until(
      async () => text,
      (seen) => seen.includes("Local:"),
      "the debug dev server",
    )
    expect((await fetch(`http://localhost:${port}/api/missing`)).status).toBe(404)
    await until(
      async () => text,
      (seen) =>
        /^\[hamur\] Not Found phase=render status=404$/m.test(seen) && /^\[hamur\] GET \/api\/missing 404 /m.test(seen),
      "the debug record of the route",
    )
  } finally {
    await stopProcess(child)
    await removeDirectory(debugRoot)
  }
  expect(output).not.toMatch(/^\[hamur\] Not Found phase=render/m)
}, 60_000)

test("the SSR HTML of a page rendering an svg imported with type text holds the SVG markup", async () => {
  await writeFile(join(root, "app/mark.svg"), `<svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg>`)
  await writeFile(
    join(root, "app/pages/mark.ts"),
    `import raw from "../mark.svg" with { type: "text" };\n\nexport default (): string => \`<main>\${raw}</main>\`;\n`,
  )
  const html = await until(
    () => fetch(`${base}/mark`, { headers: { accept: "text/html" } }).then((response) => response.text()),
    (text) => text.includes("<main>"),
    "the mark page",
  )
  expect(html).toContain(`<main><svg xmlns="http://www.w3.org/2000/svg"><circle r="1"/></svg></main>`)
  await rm(join(root, "app/pages/mark.ts"))
}, 40_000)

test("a page saved together with its opengraph image gets its route", async () => {
  const dir = join(root, "app/pages/card")
  await mkdir(dir)
  await Promise.all([
    writeFile(join(dir, "opengraph-image.png"), Buffer.from(ONE_PIXEL, "base64")),
    writeFile(join(dir, "index.ts"), `export default (): string => "<main>card</main>";\n`),
  ])
  try {
    await until(
      () => fetch(`${base}/card`, { headers: { accept: "text/html" } }).then((response) => response.text()),
      (text) => text.includes("<main>card</main>"),
      "the page saved with its image",
    )
  } finally {
    await rm(dir, { recursive: true })
  }
}, 40_000)

test("?raw, ?url and ?inline give one value in the SSR HTML and the client bundle, and a .css ?url is served bundled", async () => {
  await writeFile(join(root, "app/q.svg"), `<!-- query --><svg></svg>`)
  await writeFile(join(root, "app/q.png"), PNG)
  await writeFile(join(root, "app/q.css"), `.a { color: red; .b { color: blue } }`)
  await writeFile(join(root, "app/q-lib.ts"), `export const createPage = (n: number): number => n + 1;\n`)
  await writeFile(
    join(root, "app/pages/queries.ts"),
    [
      `import raw from "../q.svg?raw";`,
      `import url from "../q.png?url";`,
      `import inline from "../q.png?inline";`,
      `import css from "../q.css?inline";`,
      `import sheet from "../q.css?url";`,
      `import script from "../q-lib.ts?url";`,
      `export default (): string => \`<main>\${[raw, url, inline, css, sheet, script].join("|")}</main>\`;`,
      "",
    ].join("\n"),
  )
  const html = await until(
    () => fetch(`${base}/queries`, { headers: { accept: "text/html" } }).then((response) => response.text()),
    (text) => text.includes("<main>"),
    "the queries page",
  )
  const values = html.match(/<main>(.*)<\/main>/s)![1]!.split("|")
  const [raw, url, inline, css, sheet, script] = values as [string, string, string, string, string, string]
  expect(raw).toBe(`<!-- query --><svg></svg>`)
  expect(url).toMatch(/^\/_hamur\/q-[0-9a-f]{8}\.png$/)
  expect(inline).toBe(`data:image/png;base64,${Buffer.from(PNG).toString("base64")}`)
  expect(css).toContain(".a .b")
  expect(css).not.toContain("&")
  expect(css).not.toContain("sourceMappingURL")
  expect(sheet).toMatch(/^\/_hamur\/q-[0-9a-f]{8}\.css$/)
  const served = await fetch(`${base}${sheet}`)
  expect(served.status).toBe(200)
  expect(await served.text()).toBe(css)
  expect(script).toMatch(/^\/_hamur\/q-lib-[0-9a-f]{8}\.js$/)
  const built = await fetch(`${base}${script}`)
  expect(built.status).toBe(200)
  expect(await built.text()).toContain("createPage")
  // Bun's printer writes a string with a newline as a template literal, so the CSS (it ends in "\n") is looked up in either form.
  for (const value of [raw, url, inline, css, sheet]) {
    const { source } = await clientBundle(base, value.trim())
    expect(source.includes(JSON.stringify(value)) || source.includes(`\`${value}\``)).toBe(true)
  }
  expect(new Uint8Array(await (await fetch(`${base}${url}`)).arrayBuffer())).toEqual(PNG)
  // the page is not saved, so the client loads it again only through the runner's write back of its first byte
  await writeFile(join(root, "app/q.svg"), `<!-- saved --><svg></svg>`)
  await clientBundle(base, "<!-- saved -->")
  await rm(join(root, "app/pages/queries.ts"))
}, 60_000)

test("saving a composed module alone updates the importing class in SSR and the client", async () => {
  const page = join(root, "app/pages/composed.ts")
  const other = join(root, "app/other.module.css")
  await writeFile(other, ".button { composes: first from global }")
  await writeFile(join(root, "app/actions.module.css"), '.primary { composes: button from "./other.module.css" }')
  await writeFile(
    page,
    'import styles from "../actions.module.css"; export default () => "<main>" + styles.primary + "</main>";',
  )
  try {
    for (const name of ["first", "second"]) {
      if (name === "second") await writeFile(other, ".button { composes: second from global }")
      const html = await until(
        () => fetch(`${base}/composed`, { headers: { accept: "text/html" } }).then((response) => response.text()),
        (text) => text.includes(` ${name}</main>`),
        `the ${name} composition on the server`,
      )
      const classes = html.match(/<main>([^<]+)<\/main>/)![1]!
      expect(classes).toMatch(/^actions_primary_\w+ other_button_\w+ (first|second)$/)
      expect((await clientBundle(base, classes)).source).toContain(classes)
    }
  } finally {
    await rm(page)
  }
}, 90_000)

test("an unknown import query is a build error in the terminal with the one list, and removing it builds again", async () => {
  await writeFile(
    join(root, "app/pages/sized.ts"),
    `import size from "../q.png?size";\n\nexport default (): string => String(size);\n`,
  )
  await until(
    async () => output,
    (text) =>
      text.includes(
        `app/pages/sized.ts: HAMUR_E1423 "../q.png?size": unknown query ?size (?raw, ?url, ?inline, ?script, ?worker, ?sharedworker; ?meta, ?placeholder, ?component for images; ?init, ?module for .wasm)`,
      ),
    "the build error",
  )
  await rm(join(root, "app/pages/sized.ts"))
  await until(
    () => status("/about"),
    (code) => code === 200,
    "the app again",
  )
}, 40_000)

test("importing a .scss file that no plugin compiles is a build error in the terminal, and the fix builds again", async () => {
  await writeFile(join(root, "app/main.scss"), `.a { color: red; }\n`)
  await writeFile(
    join(root, "app/pages/styled.ts"),
    `import "../main.scss";\n\nexport default (): string => "<main>styled</main>";\n`,
  )
  await until(
    async () => output,
    (text) =>
      text.includes(
        `app/main.scss: HAMUR_E1426 Sass needs the @hamur/css module: install @hamur/css and sass and add css() to use in hamur.config.ts`,
      ),
    "the build error",
  )
  await rm(join(root, "app/pages/styled.ts"))
  await until(
    () => status("/about"),
    (code) => code === 200,
    "the app again",
  )
  await rm(join(root, "app/main.scss"))
}, 40_000)

test("a client module reading process.env.<NAME> is a warning in the terminal, once per location; the page still loads", async () => {
  await writeFile(
    join(root, "app/pages/envread.ts"),
    `export default function EnvRead(): string {\n  const guarded = typeof process !== "undefined" ? process.env.GUARDED_KEY : "";\n  return \`<main>\${process.env.API_KEY}\${guarded}</main>\`;\n}\n`,
  )
  const line =
    "app/pages/envread.ts:3:19: process.env.API_KEY reaches the client bundle; use useRuntimeConfig().public, import.meta.env or #hamur/env/public"
  await until(
    async () => (await fetch(`${base}/_hamur/shell`)).status,
    (status) => status === 200,
    "the shell",
  )
  await clientBundle(base, "envread")
  await until(
    async () => output,
    (text) => text.includes(line),
    "the warning",
  )
  await Bun.sleep(300)
  expect(output.split(line).length - 1).toBe(1)
  expect(output).not.toContain("GUARDED_KEY reaches")
  const overlay = await fetch(`${base}/_hamur/overlay`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ message: "Error: x", stack: "" }),
  })
  expect(((await overlay.json()) as { build?: string[] }).build).toEqual([line])
  expect((await fetch(`${base}/envread`, { headers: { accept: "text/html" } })).status).toBe(200)
  await rm(join(root, "app/pages/envread.ts"))
}, 40_000)

async function welcomeApp(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-welcome-"))
  await mkdir(join(dir, "server"), { recursive: true })
  await writeFile(
    join(dir, "hamur.config.ts"),
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html" }));\n`,
  )
  await writeFile(join(dir, "server/index.ts"), `export { apiHello } from "./hello.ts";\n`)
  await writeFile(
    join(dir, "server/hello.ts"),
    `import { defineHandler } from "hamur/server";\n\nexport const apiHello = defineHandler({ route: "/api/hello", method: "*", raw: true, handler() { return { hello: "welcome" }; } });\n`,
  )
  await linkPackages(dir)
  return dir
}

async function devOn(dir: string): Promise<{ url: string; text: () => string; stop: () => Promise<void> }> {
  let log = ""
  const port = freePort()
  const child = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", String(port)], {
    env: cliEnv(),
    cwd: dir,
    stdin: "ignore",
    stdout: "pipe",
    stderr: "pipe",
  })
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) log += decoder.decode(chunk)
  }
  void read(child.stdout)
  void read(child.stderr)
  const wait = async () => {
    const end = Date.now() + 20_000
    while (!log.includes("Local:") && Date.now() < end) await Bun.sleep(100)
    if (!log.includes("Local:")) throw new Error(`The dev server did not start\n${log}`)
  }
  await wait()
  return {
    url: `http://localhost:${port}`,
    text: () => log,
    stop: async () => {
      await stopProcess(child)
    },
  }
}

test("an app without pages answers / with the welcome page, 404 elsewhere, and the first page replaces it without a restart", async () => {
  const dir = await welcomeApp()
  const dev = await devOn(dir)
  try {
    const home = await fetch(`${dev.url}/`, { headers: { accept: "text/html" } })
    expect(home.status).toBe(200)
    expect(home.headers.get("cache-control")).toBe("no-store")
    const html = await home.text()
    expect(html).toContain("<title>Welcome to Hamur</title>")
    expect(html).toContain("hamur add page index")
    const nonce = html.match(/<script nonce="([^"]+)"/)![1]!
    expect(html.match(/<(?:script|style)(?![^>]*nonce=)/g)).toBeNull()
    expect(html).toContain(`<style nonce="${nonce}">`)
    expect((await fetch(`${dev.url}/nope`, { headers: { accept: "text/html" } })).status).toBe(404)
    expect(await (await fetch(`${dev.url}/api/hello`)).json()).toEqual({ hello: "welcome" })

    await mkdir(join(dir, "app/pages"), { recursive: true })
    await writeFile(join(dir, "app/pages/index.ts"), `export default (): string => "<main>first page</main>";\n`)
    const page = await until(
      async () => (await fetch(`${dev.url}/`, { headers: { accept: "text/html" } })).text(),
      (text) => text.includes("first page"),
      "the first page",
    )
    expect(page).not.toContain("Welcome to Hamur")
    await until(
      async () => dev.text(),
      (text) => text.includes("Files added or removed: server rebuilt"),
      "the rescan",
    )
    await Bun.sleep(500)
    expect(dev.text().split("Files added or removed: server rebuilt").length - 1).toBe(1)
  } finally {
    await dev.stop()
    await removeDirectory(dir)
  }
}, 60_000)

test("a handler with route / answers before the welcome page", async () => {
  const dir = await welcomeApp()
  await writeFile(
    join(dir, "server/root.ts"),
    `import { defineHandler } from "hamur/server";\n\nexport const root = defineHandler({ route: "/", method: "GET", raw: true, handler() { return new Response("root handler"); } });\n`,
  )
  await writeFile(
    join(dir, "server/index.ts"),
    `export { apiHello } from "./hello.ts";\nexport { root } from "./root.ts";\n`,
  )
  const dev = await devOn(dir)
  try {
    const text = await until(
      async () => (await fetch(`${dev.url}/`, { headers: { accept: "text/html" } })).text(),
      (body) => body.length > 0,
      "the answer",
    )
    expect(text).toBe("root handler")
  } finally {
    await dev.stop()
    await removeDirectory(dir)
  }
}, 60_000)

test("hamur build of an app without pages warns and writes no welcome page", async () => {
  const dir = await welcomeApp()
  try {
    const built = Bun.spawn([process.execPath, CLI, "build", dir], {
      env: cliEnv(),
      cwd: dir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    const [out, err] = await Promise.all([
      new Response(built.stdout).text(),
      new Response(built.stderr).text(),
      built.exited,
    ])
    expect(out + err).toContain(diagnostic("HAMUR_W1189", "No pages in app/pages; the build serves server routes only"))
    for await (const file of new Bun.Glob("**/*").scan({ cwd: join(dir, ".output"), onlyFiles: true })) {
      expect(await Bun.file(join(dir, ".output", file)).text()).not.toContain("Welcome to Hamur")
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}, 120_000)

async function shortcutDev(env: Record<string, string>): Promise<{
  text: () => string
  send: (input: string) => void
  /** Ctrl+C: the terminal sends SIGINT to the whole process group. */
  interrupt: () => void
  exited: Promise<number>
  stop: () => Promise<void>
  dir: string
}> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-keys-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), dir, { recursive: true })
  await linkPackages(dir)
  await writeFile(join(dir, "server/index.ts"), stampDoor(["stamp"]))
  await mkdir(join(dir, "server/plugins"), { recursive: true })
  await writeFile(join(dir, "server/plugins/stamp.ts"), stampPlugin("x-stamp", "one"))
  let log = ""
  const child = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", String(freePort())], {
    cwd: dir,
    env: { ...process.env, ...env },
    stdin: "pipe",
    stdout: "pipe",
    stderr: "pipe",
    detached: process.platform !== "win32",
  })
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) log += decoder.decode(chunk)
  }
  void read(child.stdout)
  void read(child.stderr)
  const count = (text: string) => text.split("Local:").length - 1
  const text = () => log
  await until(
    async () => log,
    (value) => count(value) === 1,
    "the dev server",
  )
  return {
    text,
    dir,
    send: (input) => {
      child.stdin.write(input)
      void child.stdin.flush()
    },
    interrupt: () => void process.kill(-child.pid, "SIGINT"),
    exited: child.exited,
    stop: async () => {
      await stopProcess(child)
      await removeDirectory(dir)
    },
  }
}

const localLines = (text: string) => text.split("Local:").length - 1

test("dev shortcuts: r restarts the runner, u reprints the URLs, an unknown key is named", async () => {
  const dev = await shortcutDev({ HAMUR_DEV_SHORTCUTS: "1" })
  try {
    const hints = (text: string) => text.split("[hamur] press h + enter to show help").length - 1
    await until(
      async () => hints(dev.text()),
      (count) => count === 1,
      "the shortcut hint",
    )
    dev.send("u\n")
    await until(
      async () => localLines(dev.text()),
      (count) => count === 2,
      "the reprinted URLs",
    )
    dev.send("x\n\n")
    await until(
      async () => dev.text(),
      (text) => text.includes('[hamur] Unknown shortcut "x"; press h + enter to show help'),
      "the unknown shortcut line",
    )
    dev.send("r\n")
    await until(
      async () => dev.text(),
      (text) => text.includes("[hamur] restarting") && localLines(text) === 3 && hints(text) === 2,
      "the restarted runner's Local line and hint",
    )
  } finally {
    await dev.stop()
  }
}, 90_000)

test("dev shortcuts: q runs the close hook and exits 0", async () => {
  const dev = await shortcutDev({ HAMUR_DEV_SHORTCUTS: "1" })
  try {
    dev.send("q\n")
    expect(await dev.exited).toBe(0)
    expect(await readFile(join(dev.dir, "close.log"), "utf8")).toBe("x-stamp=one\n")
  } finally {
    await dev.stop()
  }
}, 60_000)

test.skipIf(process.platform === "win32")(
  "Ctrl+C runs the server's close hook once and exits 0 (skipped on Windows: no process group to signal)",
  async () => {
    const dev = await shortcutDev({})
    try {
      dev.interrupt()
      expect(await dev.exited).toBe(0)
      expect(await readFile(join(dev.dir, "close.log"), "utf8")).toBe("x-stamp=one\n")
    } finally {
      await dev.stop()
    }
  },
  60_000,
)

test("dev shortcuts: a piped stdin without HAMUR_DEV_SHORTCUTS is not read, =0 turns them off", async () => {
  for (const env of [{}, { HAMUR_DEV_SHORTCUTS: "0" }] as Record<string, string>[]) {
    const dev = await shortcutDev(env)
    try {
      dev.send("r\nu\n")
      await Bun.sleep(1_500)
      expect(localLines(dev.text())).toBe(1)
      expect(dev.text()).not.toContain("press h + enter")
      expect(dev.text()).not.toContain("restarting")
    } finally {
      await dev.stop()
    }
  }
}, 90_000)

async function warmupDev(
  files: Record<string, string>,
  env: Record<string, string>,
): Promise<{
  text: () => string
  send: (input: string) => void
  base: string
  localAt: number
  startedAt: number
  stop: () => Promise<void>
}> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-warmup-"))
  await cp(join(import.meta.dir, "fixtures/dev-server"), dir, { recursive: true })
  await linkPackages(dir)
  for (const [file, content] of Object.entries(files)) await writeFile(join(dir, file), content)
  const port = freePort()
  let log = ""
  const startedAt = Date.now()
  const child = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", String(port)], {
    cwd: dir,
    env: { ...process.env, ...env },
    stdin: "pipe",
    stdout: "pipe",
    stderr: "pipe",
  })
  const read = async (stream: ReadableStream<Uint8Array>) => {
    const decoder = new TextDecoder()
    for await (const chunk of stream) log += decoder.decode(chunk)
  }
  void read(child.stdout)
  void read(child.stderr)
  await until(
    async () => log,
    (text) => text.includes("Local:"),
    "the dev server",
    30_000,
  )
  return {
    text: () => log,
    send: (input) => {
      child.stdin.write(input)
      void child.stdin.flush()
    },
    base: "http://localhost:" + port,
    localAt: Date.now(),
    startedAt,
    stop: async () => {
      await stopProcess(child)
      await removeDirectory(dir)
    },
  }
}

const countingConfig = (counter: string, warmup: string[]) =>
  'import { appendFileSync } from "node:fs";\n\n' +
  "import { defineConfig } from " +
  DEFINE_CONFIG +
  "\nexport default defineConfig(() => ({\n" +
  '  framework: "html",\n' +
  "  devServer: { warmup: " +
  JSON.stringify(warmup) +
  " },\n" +
  "  build: {\n" +
  "    plugins: [\n" +
  "      {\n" +
  '        name: "count-client-bundles",\n' +
  "        setup(build) {\n" +
  '          build.onStart(() => void (build.config?.target !== "bun" && appendFileSync(' +
  JSON.stringify(counter) +
  ', "x")));\n' +
  "        },\n" +
  "      },\n" +
  "    ],\n" +
  "  },\n" +
  "}));\n"

const ABOUT_LOGGING =
  'export default function About(): string {\n  console.log("about-rendered");\n  return "<main><h1>About</h1></main>";\n}\n'

test("hamur dev warms the client bundle and the listed pages after Local:, outside the request log", async () => {
  const scratch = await mkdtemp(join(tmpdir(), "hamur-warmup-count-"))
  const counter = join(scratch, "client-bundles")
  await writeFile(counter, "")
  const dev = await warmupDev(
    { "hamur.config.ts": countingConfig(counter, ["/about", "/missing"]), "app/pages/about.ts": ABOUT_LOGGING },
    { HAMUR_LOG_LEVEL: "debug" },
  )
  try {
    await until(
      async () => dev.text(),
      (text) => text.includes("about-rendered") && text.includes("Warmup /missing failed: status 404"),
      "the warmed page and the failed warmup path",
    )
    const warmedAt = Date.now()
    const bundles = () => readFile(counter, "utf8").then((text) => text.length)
    const warmed = await bundles()
    expect(warmed).toBeGreaterThanOrEqual(1)
    expect(dev.text().split("Warmup /missing failed").length - 1).toBe(1)
    expect(dev.text()).not.toMatch(/GET \/(about|missing|_hamur\/shell|_bun\/client)/)

    const asked = performance.now()
    const page = await fetch(dev.base + "/", { headers: { accept: "text/html" } })
    const html = await page.text()
    expect(page.status).toBe(200)
    const src = html.match(/\/_bun\/client\/[^"]+\.js/)?.[0]
    expect(src).toBeDefined()
    const script = await fetch(dev.base + src)
    await script.text()
    expect(script.status).toBe(200)
    const firstPage = Math.round(performance.now() - asked)
    expect(await bundles()).toBe(warmed)

    await (await fetch(dev.base + "/about", { headers: { accept: "text/html" } })).text()
    await until(
      async () => dev.text(),
      (text) => /GET \/about 200/.test(text),
      "the request log line of a real visit",
    )
    console.log(
      "ready times (information only, P6): Local: after " +
        (dev.localAt - dev.startedAt) +
        " ms, warmup done " +
        (warmedAt - dev.localAt) +
        " ms after Local:, first GET / and its client script " +
        firstPage +
        " ms",
    )
  } finally {
    await dev.stop()
    await rm(scratch, { recursive: true, force: true })
  }
}, 60_000)

test("a restart right after Local: aborts the warmup without a failure line or an unhandled rejection", async () => {
  const dev = await warmupDev(
    {
      "hamur.config.ts":
        "import { defineConfig } from " +
        DEFINE_CONFIG +
        '\nexport default defineConfig(() => ({ framework: "html", devServer: { warmup: ["/about"] } }));\n',
    },
    { HAMUR_LOG_LEVEL: "debug", HAMUR_DEV_SHORTCUTS: "1" },
  )
  try {
    dev.send("r\n")
    await until(
      async () => localLines(dev.text()),
      (count) => count === 2,
      "the restarted runner's Local line",
    )
    await until(
      () => fetch(dev.base + "/about", { headers: { accept: "text/html" } }).then((response) => response.status),
      (status) => status === 200,
      "the restarted server",
    )
    expect(dev.text()).not.toContain("Warmup ")
    expect(dev.text()).not.toMatch(/unhandled/i)
  } finally {
    await dev.stop()
  }
}, 60_000)

/** Resolves true once a WebSocket to `url` opens, false when it is refused or does not open within 2 s. */
function socketOpens(url: string): Promise<boolean> {
  return new Promise((done) => {
    const socket = new WebSocket(url)
    const timer = setTimeout(() => {
      socket.close()
      done(false)
    }, 2_000)
    socket.onopen = () => {
      clearTimeout(timer)
      socket.close()
      done(true)
    }
    socket.onerror = () => {
      clearTimeout(timer)
      done(false)
    }
  })
}

test("--inspect prints a Debugger: URL that accepts a WebSocket after Local: and again after a server-file edit", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-inspect-"))
  let child: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
  let log = ""
  try {
    await cp(join(import.meta.dir, "fixtures/dev-server"), dir, { recursive: true })
    await linkPackages(dir)
    const port = freePort()
    const inspector = freePort()
    child = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", String(port), "--inspect=" + inspector], {
      env: cliEnv(),
      cwd: dir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    const collect = async (stream: ReadableStream<Uint8Array>) => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    }
    void collect(child.stdout)
    void collect(child.stderr)
    const line = await until(
      async () => log.match(/\[hamur\] Debugger: (ws:\/\/\S+)/),
      (match) => match !== null && log.includes("Local:") && log.indexOf("Local:") < log.indexOf("Debugger:"),
      "the Debugger: line after Local:",
    )
    const url = line![1]!
    expect(url).toBe("ws://127.0.0.1:" + inspector + "/hamur")
    await until(() => socketOpens(url), Boolean, "the inspector WebSocket")
    const hello = async () => (await (await fetch(`http://localhost:${port}/api/hello`)).json()) as { hello: string }
    expect(await hello()).toEqual({ hello: "route-1" })
    await writeFile(
      join(dir, "server/api/hello.ts"),
      `import { defineHandler } from "hamur/server";\n\nexport const apiHello = defineHandler({ route: "/api/hello", method: "*", raw: true, handler: () => ({ hello: "route-2" }) });\n`,
    )
    await until(hello, (body) => body.hello === "route-2", "the edited route under the inspector")
    await until(() => socketOpens(url), Boolean, "the inspector WebSocket of the next process")
    expect(log.match(/\[hamur\] Debugger:/g)?.length).toBe(1)
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : String(error)}\n${log}`)
  } finally {
    if (child) await stopProcess(child)
    await removeDirectory(dir)
  }
}, 60_000)

test("--inspect-brk prints the Debugger: URL while the first process waits for a debugger, before Local:", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-dev-inspect-brk-"))
  let child: Bun.Subprocess<"ignore", "pipe", "pipe"> | undefined
  let debuggerUrl: string | undefined
  let log = ""
  try {
    await cp(join(import.meta.dir, "fixtures/dev-server"), dir, { recursive: true })
    await linkPackages(dir)
    const inspector = freePort()
    child = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", String(freePort()), "--inspect-brk=" + inspector], {
      env: cliEnv(),
      cwd: dir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    const collect = async (stream: ReadableStream<Uint8Array>) => {
      const decoder = new TextDecoder()
      for await (const chunk of stream) log += decoder.decode(chunk)
    }
    void collect(child.stdout)
    void collect(child.stderr)
    const line = await until(
      async () => log.match(/\[hamur\] Debugger: (ws:\/\/\S+)/),
      (match) => match !== null,
      "the Debugger: line",
    )
    expect(line![1]).toBe("ws://127.0.0.1:" + inspector + "/hamur")
    await until(() => socketOpens(line![1]!), Boolean, "the inspector WebSocket of the waiting process")
    debuggerUrl = line![1]!
    expect(log).not.toContain("Local:")
    expect(log).not.toContain("The server is not ready after 10 s")
  } catch (error) {
    throw new Error(`${error instanceof Error ? error.message : String(error)}\n${log}`)
  } finally {
    child?.kill("SIGTERM")
    const code = await child?.exited
    // Windows ends a process on SIGTERM before any handler of it runs.
    if (process.platform !== "win32") {
      expect(code).toBe(0)
      if (debuggerUrl !== undefined) expect(await socketOpens(debuggerUrl)).toBe(false)
    }
    await removeDirectory(dir)
  }
}, 60_000)
