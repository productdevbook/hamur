import { afterEach, describe, expect, test } from "bun:test"
import { createHmac } from "node:crypto"
import { createSocket } from "node:dgram"
import { mkdtemp, rename, rm } from "node:fs/promises"
import { homedir } from "node:os"
import { dirname, join, parse, resolve } from "node:path"
import { createSourceMapper } from "../packages/hamur/src/shared/sourcemap.ts"
import { bunPage, hotModules, tempFiles } from "./utils/bun-page.ts"

const cleanups: Array<() => unknown> = []
afterEach(async () => {
  for (const cleanup of cleanups.splice(0).reverse()) await cleanup()
})

async function folder(files: Record<string, string>): Promise<string> {
  const { root, remove } = await tempFiles(files)
  cleanups.push(remove)
  return root
}

async function run(cwd: string, ...args: string[]): Promise<{ code: number; text: string }> {
  const child = Bun.spawn([process.execPath, ...args], { cwd, stdin: "ignore", stdout: "pipe", stderr: "pipe" })
  const [out, err, code] = await Promise.all([child.stdout.text(), child.stderr.text(), child.exited])
  return { code, text: out + err }
}

async function tls(): Promise<{ key: string; cert: string }> {
  const root = await folder({})
  const made = Bun.spawnSync(
    [
      ...["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/CN=localhost", "-days", "2"],
      ...["-keyout", "key.pem", "-out", "cert.pem"],
    ],
    { cwd: root, stderr: "pipe" },
  )
  expect(made.exitCode, made.stderr.toString()).toBe(0)
  return { key: await Bun.file(join(root, "key.pem")).text(), cert: await Bun.file(join(root, "cert.pem")).text() }
}

// oven-sh/bun#50064
test("a keyed CryptoHasher after a refused EC key gives its digest", async () => {
  const point = new Uint8Array(65).fill(1)
  point[0] = 4
  const refused = crypto.subtle.importKey("raw", point, { name: "ECDH", namedCurve: "P-256" }, false, [])
  expect(await refused.then(() => "imported").catch((error: Error) => error.name)).toBe("DataError")
  expect(new Bun.CryptoHasher("sha256", "key").update("text").digest("hex")).toBe(
    createHmac("sha256", "key").update("text").digest("hex"),
  )
})

// oven-sh/bun#47325
test("development.allowedHosts lets the dev server answer a name, and no other", async () => {
  const page = await bunPage(
    { "entry.ts": "export {}\n" },
    { development: { allowedHosts: ["my-box.local", ".tunnel.example"] } },
  )
  cleanups.push(page.stop)
  const status = async (host: string) => (await fetch(page.origin, { headers: { host } })).status
  expect({
    named: await status("my-box.local"),
    subdomain: await status("app.tunnel.example"),
    other: await status("other.example"),
  }).toEqual({ named: 200, subdomain: 200, other: 403 })
}, 60_000)

// oven-sh/bun#50146
test("an onResolve with a namespace runs for every import of a module in it and for none of a file", async () => {
  const root = await folder({ "file.ts": 'import "./beside.ts"\n', "beside.ts": 'console.log("beside ran")\n' })
  const asked: string[] = []
  const result = await Bun.build({
    entrypoints: ["virtual:entry"],
    throw: false,
    plugins: [
      {
        name: "virtual",
        setup(build) {
          build.onResolve({ filter: /^virtual:entry$/ }, () => ({ path: "entry", namespace: "virtual" }))
          build.onResolve({ filter: /.*/, namespace: "virtual" }, ({ path, namespace }) => {
            asked.push(`${namespace} ${path}`)
            return path === "virtual:dep" ? { path: "dep", namespace: "virtual" } : { path: join(root, "file.ts") }
          })
          build.onLoad({ filter: /^entry$/, namespace: "virtual" }, () => ({
            contents: 'import "virtual:dep"; import "./anything.ts"',
            loader: "js",
          }))
          build.onLoad({ filter: /^dep$/, namespace: "virtual" }, () => ({
            contents: 'console.log("dep ran")',
            loader: "js",
          }))
        },
      },
    ],
  })
  expect(result.logs.map(String)).toEqual([])
  expect([...new Set(asked)].sort()).toEqual(["virtual ./anything.ts", "virtual virtual:dep"])
  const text = await result.outputs[0]!.text()
  expect(text).toContain("dep ran")
  expect(text).toContain("beside ran")
})

const ATTRIBUTES = {
  "entry.ts": [
    'import a from "./a.data" with { type: "text" }',
    'import b from "./b.txt"',
    'export { default as c } from "./c.data" with { type: "text" }',
    'const load = () => import("./d.data", { with: { type: "text" } })',
    "console.log(a, b, load)",
    "",
  ].join("\n"),
  "a.data": "text a\n",
  "b.txt": "text b\n",
  "c.data": "text c\n",
  "d.data": "text d\n",
}
const TYPES = { "./a.data": "text", "./b.txt": null, "./c.data": "text", "./d.data": "text" }

test("an onResolve gets the attributes of each import in a build", async () => {
  const root = await folder(ATTRIBUTES)
  const types: Record<string, string | null> = {}
  const result = await Bun.build({
    entrypoints: [join(root, "entry.ts")],
    throw: false,
    plugins: [
      {
        name: "attributes",
        setup(build) {
          build.onResolve({ filter: /\.(?:data|txt)$/ }, (args) => {
            types[args.path] = args.with?.type ?? null
            return undefined
          })
        },
      },
    ],
  })
  expect(result.logs.map(String)).toEqual([])
  expect(types).toEqual(TYPES)
})

test("an onResolve gets the attributes of each import in the dev bundler", async () => {
  const server = await bunPage(ATTRIBUTES, {
    plugin: `import { appendFileSync } from "node:fs"
export default {
  name: "attributes",
  setup(build: Bun.PluginBuilder) {
    build.onResolve({ filter: /\\.(?:data|txt)$/ }, (args) => {
      appendFileSync(import.meta.dir + "/types.log", JSON.stringify([args.path, args.with?.type ?? null]) + "\\n")
      return undefined
    })
  },
}
`,
  })
  cleanups.push(server.stop)
  expect((await fetch(server.origin)).status).toBe(200)
  const lines = (await Bun.file(join(server.root, "types.log")).text()).trim().split("\n")
  expect(Object.fromEntries(lines.map((line) => JSON.parse(line) as [string, string | null]))).toEqual(TYPES)
})

test("a build loads one file as text and as a URL", async () => {
  const root = await folder({
    "entry.ts": 'import raw from "./a.svg" with { type: "text" }\nimport url from "./a.svg"\nconsole.log(raw, url)\n',
    "a.svg": "<svg>marked</svg>\n",
  })
  const result = await Bun.build({ entrypoints: [join(root, "entry.ts")], throw: false })
  expect(result.logs.map(String)).toEqual([])
  const text = await result.outputs.find(({ kind }) => kind === "entry-point")!.text()
  expect(text).toContain("<svg>marked</svg>")
  expect(text).toMatch(/a-[a-z0-9]+\.svg/)
})

// oven-sh/bun#50662
test("a stylesheet a plugin resolved is on the page again once it is fixed, when the page was asked for while it failed to build", async () => {
  const style = '@import "./base.css";\nbody { color: red; }\n'
  const server = await bunPage(
    {
      "entry.ts": 'import "#app/style.css"\n',
      "app/style.css": style,
      "app/base.css": "html { margin: 0; }\n",
    },
    {
      plugin: `export default {
  name: "app-imports",
  setup(build: Bun.PluginBuilder) {
    build.onResolve({ filter: /^#app\\// }, ({ path }) => ({ path: import.meta.dir + "/" + path.slice(1) }))
  },
}
`,
    },
  )
  cleanups.push(server.stop)
  const answered = async (what: string, done: (status: number, html: string) => boolean) => {
    let last = ""
    for (const end = Date.now() + 15_000; Date.now() < end; await Bun.sleep(50)) {
      const answer = await fetch(server.origin)
      const html = await answer.text()
      if (done(answer.status, html)) return
      last = `${answer.status} ${html.slice(0, 500)}`
    }
    throw new Error(`${what} did not come: ${last}`)
  }
  const styled = (status: number, html: string) => status === 200 && /<link\b[^>]*rel="stylesheet"/.test(html)
  await answered("the page with its stylesheet", styled)
  await Bun.write(join(server.root, "app/style.css"), 'body { color: red; }\n@import "./base.css";\n')
  await answered("the failed build", (status) => status === 500)
  await Bun.write(join(server.root, "app/style.css"), style)
  await answered("the page with its stylesheet after the fix", styled)
}, 60_000)

// oven-sh/bun#8994
test("a relative import of a virtual module resolves from the resolveDir its onLoad returns", async () => {
  const root = await folder({ "sub/a.ts": 'export const a = "from resolveDir"\n' })
  const result = await Bun.build({
    entrypoints: ["virtual:entry"],
    throw: false,
    plugins: [
      {
        name: "virtual",
        setup(build) {
          build.onResolve({ filter: /^virtual:entry$/ }, () => ({ path: "entry", namespace: "virtual" }))
          build.onLoad({ filter: /./, namespace: "virtual" }, () => ({
            contents: 'import { a } from "./sub/a.ts"; console.log(a)',
            loader: "ts",
            resolveDir: root,
          }))
        },
      },
    ],
  })
  expect(result.logs.map(String)).toEqual([])
  expect(await result.outputs[0]!.text()).toContain("from resolveDir")
})

// oven-sh/bun#50069
test("two equal @supports blocks nested in one rule are both built", async () => {
  const condition = "@supports (color: color-mix(in lab, red, red))"
  const root = await folder({
    "a.css": `.b {
  background-color: rgb(0 0 0 / 0.5);
  ${condition} { background-color: color-mix(in oklab, black 50%, transparent); }
  border-color: rgb(0 0 0 / 0.5);
  ${condition} { border-color: color-mix(in oklab, black 50%, transparent); }
}
`,
  })
  const text = await (await Bun.build({ entrypoints: [join(root, "a.css")] })).outputs[0]!.text()
  const supported = text.slice(text.indexOf("@supports"))
  expect(supported).toStartWith("@supports")
  expect(supported).toContain("background-color:")
  expect(supported).toContain("border-color:")
})

// oven-sh/bun#50077
test("a taken UDP port fails the start of an HTTP/3 server with EADDRINUSE", async () => {
  const pair = await tls()
  const udp = createSocket("udp4")
  cleanups.push(() => udp.close())
  await new Promise<void>((resolve) => udp.bind(0, "127.0.0.1", resolve))
  let error: NodeJS.ErrnoException | undefined
  try {
    const server = Bun.serve({
      port: udp.address().port,
      hostname: "127.0.0.1",
      tls: pair,
      http3: true,
      fetch: () => new Response(),
    })
    cleanups.push(() => server.stop(true))
  } catch (caught) {
    error = caught as NodeJS.ErrnoException
  }
  expect(error?.code).toBe("EADDRINUSE")
  expect(error?.syscall).toBeString()
})

// oven-sh/bun#50633
test.skipIf(parse(homedir()).root === parse(process.cwd()).root)(
  "the metafile names an entry on another drive by a path that leads to it",
  async () => {
    const root = await mkdtemp(join(homedir(), "hamur-bun-upstream-"))
    cleanups.push(() => rm(root, { recursive: true, force: true }))
    await Bun.write(join(root, "entry.ts"), "console.log(1)\n")
    const { metafile } = await Bun.build({ entrypoints: [join(root, "entry.ts")], metafile: true })
    const paths = [
      ...Object.keys(metafile!.inputs),
      ...Object.values(metafile!.outputs).flatMap(({ entryPoint }) => entryPoint ?? []),
    ]
    expect(paths).toHaveLength(2)
    for (const path of paths) expect(path).not.toMatch(/\/[A-Za-z]:/)
  },
)

// oven-sh/bun#46383
test("bun check --runExternalCode checks a .vue file through a content mapper, and refuses it without the flag", async () => {
  const root = await folder({
    "tsconfig.json": JSON.stringify({
      compilerOptions: { strict: true, noEmit: true, module: "esnext", moduleResolution: "bundler", types: [] },
      contentMappers: [{ package: "vue-mapper", extensions: [".vue"] }],
      include: ["src/**/*.ts", "src/**/*.vue"],
    }),
    "src/App.vue": `<script lang="ts">
export const count: number = "one"
</script>
<template><p>{{ count }}</p></template>
`,
    "node_modules/vue-mapper/package.json": JSON.stringify({
      name: "vue-mapper",
      version: "1.0.0",
      type: "module",
      typescript: { contentMapper: { exec: [process.execPath, "./mapper.ts"] } },
    }),
    "node_modules/vue-mapper/mapper.ts": `const OPEN = '<script lang="ts">'
const results: Record<string, (params: { content: string }) => unknown> = {
  initialize: () => ({ positionEncoding: "utf-16", diagnosticSource: "vue-mapper" }),
  openProject: () => ({}),
  transform: ({ content }) => {
    const start = content.indexOf(OPEN) + OPEN.length
    const text = content.slice(start, content.indexOf("</script>"))
    return { text, extension: ".ts", mappings: [[0, text.length, start, text.length, 0]] }
  },
  closeProject: () => ({}),
}
let buffer = Buffer.alloc(0)
for await (const chunk of Bun.stdin.stream()) {
  buffer = Buffer.concat([buffer, chunk])
  for (;;) {
    const head = buffer.indexOf("\\r\\n\\r\\n")
    if (head < 0) break
    const length = Number(/Content-Length: *(\\d+)/i.exec(buffer.toString("latin1", 0, head))![1])
    if (buffer.length < head + 4 + length) break
    const { id, method, params } = JSON.parse(buffer.toString("utf8", head + 4, head + 4 + length))
    buffer = buffer.subarray(head + 4 + length)
    if (id === undefined) continue
    const body = JSON.stringify({ jsonrpc: "2.0", id, result: results[method]!(params) })
    process.stdout.write("Content-Length: " + Buffer.byteLength(body) + "\\r\\n\\r\\n" + body)
  }
}
`,
  })
  const allowed = await run(root, "check", "--runExternalCode")
  expect(allowed.text).toMatch(/App\.vue.2[,:]14\b/)
  expect(allowed.text).toContain("TS2322")
  expect(allowed.code).not.toBe(0)
  const refused = await run(root, "check")
  expect(refused.text).toContain("TS18068")
  expect(refused.code).not.toBe(0)
}, 60_000)

// oven-sh/bun#6173
test.each([
  { minify: false, splitting: false },
  { minify: true, splitting: false },
  { minify: false, splitting: true },
  { minify: true, splitting: true },
])("inputSourcemaps follows the data: map a plugin's onLoad returns, with %j", async (options) => {
  const original = 'export function hello() {\n  throw new Error("boom");\n}\n'
  const root = await folder({
    "a.ts": 'import { hello } from "./lib/src.ts"\nhello()\n',
    "b.ts": 'import { hello } from "./lib/src.ts"\nconsole.log(hello)\n',
    "lib/src.ts": original,
  })
  const map = {
    version: 3,
    sources: ["src.ts"],
    sourcesContent: [original],
    names: [],
    mappings: ";;;AAAA;AACA;AACA",
  }
  const { outputs } = await Bun.build({
    entrypoints: [join(root, "a.ts"), join(root, "b.ts")],
    outdir: join(root, "out"),
    sourcemap: "external",
    inputSourcemaps: true,
    ...options,
    plugins: [
      {
        name: "three-lines-on-top",
        setup(build) {
          build.onLoad({ filter: /src\.ts$/ }, () => ({
            contents: `// added 1\n// added 2\n// added 3\n${original}//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(map))}\n`,
            loader: "ts",
          }))
        },
      },
    ],
  })
  let found = 0
  for (const output of outputs) {
    if (output.kind === "sourcemap") continue
    const code = await output.text()
    const at = code.indexOf("boom")
    if (at === -1) continue
    found++
    const before = code.slice(0, at).split("\n")
    const position = createSourceMapper(await output.sourcemap!.json())(before.length, before.at(-1)!.length + 1)
    expect(position).toMatchObject({ line: 2, content: original })
    expect(resolve(dirname(output.path), position!.source)).toBe(join(root, "lib/src.ts"))
  }
  expect(found).toBe(options.splitting ? 1 : 2)
})

describe("what Bun still does wrong: when one fails, Bun has fixed it and our workaround or note goes", () => {
  // oven-sh/bun#51234
  test("the dev server loads a file imported with two types once, where a build loads it twice", async () => {
    const server = await bunPage({
      "entry.ts":
        'import raw from "./settings.data" with { type: "text" }\nimport parsed from "./settings.data" with { type: "toml" }\nconsole.log(raw, parsed)\n',
      "settings.data": 'name = "marked"\n',
    })
    cleanups.push(server.stop)
    const built = await Bun.build({ entrypoints: [join(server.root, "entry.ts")], throw: false })
    expect(built.logs.map(String)).toEqual([])
    expect((await built.outputs[0]!.text()).match(/marked/g)).toHaveLength(2)
    const script = /<script[^>]*\bsrc="([^"]+)"/.exec(await (await fetch(server.origin)).text())?.[1]
    expect(script).toBeString()
    const text = await (await fetch(new URL(script!, server.origin))).text()
    expect(text.match(/marked/g)).toHaveLength(1)
  })

  const THROWS = `export default {
  name: "throws",
  setup(build: Bun.PluginBuilder) {
    build.onLoad({ filter: /page\\.ts$/ }, async ({ path }) => {
      const contents = await Bun.file(path).text()
      if (contents.includes("broken")) throw new Error("a broken file")
      return { contents, loader: "ts" }
    })
  },
}
`
  /** Every text has one length, so a save in place never shows a mix of two. */
  const text = (version: "one" | "two", note = "works!") =>
    `// ${note}\nexport const version = "${version}"\nimport.meta.hot.accept()\n`

  /** A page of Bun's dev server with the modules `entry.ts`, `a.ts`, `b.ts` and `page.ts`, and what an open page is sent. */
  async function watchedPage(name: string, plugin?: string) {
    const page = await bunPage(
      {
        "entry.ts": 'import "./a.ts"\nimport "./b.ts"\nimport "./page.ts"\n',
        "a.ts": "export const a = 1\n",
        "b.ts": "export const b = 1\n",
        "page.ts": text("one"),
      },
      plugin ? { plugin } : {},
    )
    cleanups.push(page.stop)
    const updates: string[][] = []
    let errors = 0
    const until = async (what: string, done: () => boolean) => {
      for (const end = Date.now() + 15_000; !done(); await Bun.sleep(20))
        if (Date.now() > end) throw new Error(`${name}: ${what} did not come, updates: ${JSON.stringify(updates)}`)
    }
    const ask = async () => (await fetch(page.origin)).status
    expect(await ask()).toBe(200)

    const socket = new WebSocket(`${page.origin.replace("http", "ws")}/_bun/hmr`)
    cleanups.push(() => socket.close())
    socket.binaryType = "arraybuffer"
    socket.onmessage = ({ data }) => {
      const message = new TextDecoder().decode(data)
      if (message[0] === "e") errors++
      const modules = hotModules(message)
      if (modules) updates.push(modules)
    }
    await until("the socket", () => socket.readyState === WebSocket.OPEN)
    socket.send("she")
    await Bun.sleep(300)
    return {
      updates,
      ask,
      until,
      async save(contents: string, how: "by rename" | "in place" = "by rename") {
        if (how === "in place") return void (await Bun.write(join(page.root, "page.ts"), contents))
        await Bun.write(join(page.root, "page.next"), contents)
        await rename(join(page.root, "page.next"), join(page.root, "page.ts"))
      },
      async failed() {
        await until("the failed build", () => errors > 0)
        await Bun.sleep(300)
      },
      edited: () => updates.some((modules) => modules.includes("page.ts")),
    }
  }

  // oven-sh/bun#51235
  describe("a request for a page whose build failed sends the open pages every module that did not fail", () => {
    async function updatesOf(
      name: string,
      { plugin, broken, asked }: { plugin?: string; broken?: string; asked?: boolean } = {},
    ): Promise<{ failed: string[]; edited: string[] }> {
      const page = await watchedPage(name, plugin)
      if (broken !== undefined) {
        await page.save(broken)
        await page.failed()
        if (asked) {
          expect(await page.ask()).toBe(500)
          await Bun.sleep(300)
        }
      }
      const failed = page.updates.splice(0)
      await page.save(text("two"))
      await page.until("the edit", page.edited)
      console.log(`${name}: ${JSON.stringify({ whileItFailed: failed, afterTheEdit: page.updates })}`)
      return { failed: [...new Set(failed.flat())].sort(), edited: [...new Set(page.updates.flat())].sort() }
    }

    const ways = [
      ["a syntax error", { broken: "export const version = ;\n" }, true],
      // Elsewhere the fix is not built: the next describe.
      ["an onLoad that throws", { plugin: THROWS, broken: text("one", "broken") }, process.platform === "linux"],
    ] as const

    test("an edit with no failure before it sends the edited module alone", async () => {
      expect(await updatesOf("no failure")).toEqual({ failed: [], edited: ["page.ts"] })
    }, 60_000)

    for (const [way, options, built] of ways) {
      test.skipIf(!built)(
        `${way}, then the fix, sends the fixed module alone when nobody asks for the page`,
        async () => {
          expect(await updatesOf(`${way}, not asked`, options)).toEqual({ failed: [], edited: ["page.ts"] })
        },
        60_000,
      )

      test.skipIf(!built)(
        `${way} and a request for the page send the modules nobody changed`,
        async () => {
          const { failed } = await updatesOf(`${way}, asked`, { ...options, asked: true })
          expect(failed).toEqual(expect.arrayContaining(["a.ts", "b.ts", "entry.ts"]))
        },
        60_000,
      )
    }
  })

  // oven-sh/bun#51238
  // A file replaced by a rename leaves Bun's watch list, and only a load that succeeds puts it back. On Linux the watch of its directory names it too.
  describe("a file whose onLoad threw after a rename replaced it is watched no more on macOS and Windows", () => {
    for (const broken of ["by rename", "in place"] as const)
      for (const fix of ["by rename", "in place"] as const) {
        const built = process.platform === "linux" || broken === "in place"
        test(`the error saved ${broken}, the fix ${fix}: ${built ? "the fix is sent" : "the fix waits for a request"}`, async () => {
          const name = `an onLoad that throws, the error saved ${broken}, the fix ${fix}`
          const page = await watchedPage(name, THROWS)
          await page.save(text("one", "broken"), broken)
          await page.failed()
          page.updates.splice(0)
          await page.save(text("two"), fix)
          for (const end = Date.now() + 5_000; !page.edited() && Date.now() < end;) await Bun.sleep(20)
          const sent = page.edited()
          const status = await page.ask()
          console.log(`${name}: ${JSON.stringify({ sent, updates: page.updates, status })}`)
          expect({ sent, status }).toEqual({ sent: built, status: 200 })
        }, 60_000)
      }
  })

  // oven-sh/bun#50076
  describe("a new HTTP/3 connection while the server drains gets no answer, and no refusal", () => {
    const CLIENT = `const [url, ms] = process.argv.slice(2)
try {
  const answer = await fetch(url!, {
    protocol: "http3",
    tls: { rejectUnauthorized: false },
    signal: AbortSignal.timeout(Number(ms)),
  })
  console.log(answer.status)
} catch (error) {
  const { name, message } = error as Error
  console.log(name + ": " + message)
}
process.exit(0)
`
    async function whileDraining(
      reusePort: boolean,
    ): Promise<Record<"before" | "reached" | "during" | "slow", string>> {
      const root = await folder({ "client.ts": CLIENT })
      const started = Promise.withResolvers<string>()
      const release = Promise.withResolvers<void>()
      const server = Bun.serve({
        port: 0,
        hostname: "127.0.0.1",
        tls: await tls(),
        http3: true,
        reusePort,
        idleTimeout: 60,
        async fetch(request) {
          if (new URL(request.url).pathname === "/slow") {
            started.resolve("yes")
            await release.promise
          }
          return new Response("ok")
        },
      })
      cleanups.push(() => Promise.race([server.stop(true), Bun.sleep(2_000)]))
      // A process each: a fetch of the same one takes the open connection.
      const ask = async (path: string, ms: number) => {
        const client = Bun.spawn(
          [process.execPath, "client.ts", `https://127.0.0.1:${server.port}${path}`, String(ms)],
          {
            cwd: root,
            stdin: "ignore",
            stdout: "pipe",
            stderr: "pipe",
            timeout: ms + 2_000,
            killSignal: "SIGKILL",
          },
        )
        const [out, err] = await Promise.all([client.stdout.text(), client.stderr.text(), client.exited])
        const text = (out + err).trim()
        return client.signalCode ? `no end after ${ms + 2_000} ms, killed: ${text}` : text
      }
      const before = await ask("/", 8_000)
      const slow = ask("/slow", 20_000)
      const reached = await Promise.race([started.promise, Bun.sleep(8_000).then(() => "no")])
      // Not awaited: it waits for the connections of the clients that left, too.
      void server.stop()
      const during = await ask("/", 4_000)
      release.resolve()
      return { before, reached, during, slow: await slow }
    }

    for (const reusePort of [false, true])
      test.skipIf(reusePort && process.platform !== "linux")(
        `with reusePort: ${reusePort}`,
        async () => {
          expect(await whileDraining(reusePort)).toEqual({
            before: "200",
            reached: "yes",
            during: expect.stringMatching(/^TimeoutError/),
            slow: "200",
          })
        },
        60_000,
      )
  })

  // oven-sh/bun#6173
  test("the source map a plugin's onLoad returns is ignored without inputSourcemaps", async () => {
    const original = 'export function hello() {\n  throw new Error("boom");\n}\nhello();\n'
    const root = await folder({ "src.ts": original })
    const map = {
      version: 3,
      sources: ["src.ts"],
      sourcesContent: [original],
      names: [],
      mappings: ";;;AAAA;AACA;AACA;AACA",
    }
    const result = await Bun.build({
      entrypoints: [join(root, "src.ts")],
      outdir: join(root, "out"),
      sourcemap: "external",
      plugins: [
        {
          name: "three-lines-on-top",
          setup(build) {
            build.onLoad({ filter: /src\.ts$/ }, () => ({
              contents: `// added 1\n// added 2\n// added 3\n${original}//# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(map))}\n`,
              loader: "ts",
            }))
          },
        },
      ],
    })
    const { sourcesContent } = await result.outputs.find(({ kind }) => kind === "entry-point")!.sourcemap!.json()
    expect(sourcesContent[0]).toStartWith("// added 1\n")
  })

  // oven-sh/bun#50632
  test("the source map a plugin's onLoad returns with CSS is ignored", async () => {
    const original = "$c: blue;\n.fancy { color: $c; }\n"
    const compiled = ".fancy {\n  color: blue;\n}\n"
    const root = await folder({ "entry.ts": 'import "./a.scss"\nconsole.log(1)\n', "a.scss": original })
    const map = {
      version: 3,
      sources: [join(root, "a.scss")],
      sourcesContent: [original],
      names: [],
      mappings: "AACA;EACE",
    }
    const { outputs } = await Bun.build({
      entrypoints: [join(root, "entry.ts")],
      outdir: join(root, "out"),
      sourcemap: "linked",
      plugins: [
        {
          name: "compiled-scss",
          setup(build) {
            build.onLoad({ filter: /\.scss$/ }, () => ({
              contents: `${compiled}/*# sourceMappingURL=data:application/json;base64,${btoa(JSON.stringify(map))} */\n`,
              loader: "css",
            }))
          },
        },
      ],
    })
    const css = outputs.find(({ path }) => path.endsWith(".css"))!
    expect(await css.text()).toContain("color:")
    const { sourcesContent } = (await css.sourcemap!.json()) as { sourcesContent: string[] }
    // The text of a.scss here means that the map is used.
    expect(sourcesContent).toEqual([expect.stringMatching(/^\.fancy \{\n/)])
  })

  // oven-sh/bun#44659
  test("an import without an extension misses the file of its exact name for one that differs in case", async () => {
    const root = await folder({
      "entry.ts": 'import * as found from "./mapping"\nconsole.log(found)\n',
      "Mapping.tsx": 'export const name = "upper"\n',
      "mapping.ts": 'export const name = "lower"\n',
    })
    // Bun reads Mapping.tsx, or fails because no mapping.tsx exists, by which import it resolves first.
    const { outputs } = await Bun.build({ entrypoints: [join(root, "entry.ts")], throw: false })
    expect((await outputs[0]?.text()) ?? "").not.toContain('"lower"')
  })

  // oven-sh/bun#50697
  test("a tab inside a fenced code block becomes four spaces", () => {
    const source = "```text\na\n\tb\n```\n"
    let seen = ""
    Bun.markdown.render(source, { code: (text) => (seen = text) })
    expect(seen).toBe("a\n    b\n")
    expect(Bun.markdown.html(source)).toContain("a\n    b\n")
  })

  // oven-sh/bun#43980
  test("react() drops what follows an emphasis that a bare URL at its end keeps open", () => {
    const tree = Bun.markdown.react("**https://a.dev/x** b\n\nAfter.\n", {}, { autolinks: true })
    expect(JSON.stringify(tree)).not.toContain("After.")
  })

  // oven-sh/bun#50698
  test("minify.syntax with splitting assigns to a binding another chunk exports", async () => {
    const react = '"use strict";\nexports.version = "1.0.0";\n'
    const root = await folder({
      "node_modules/react/package.json": '{ "name": "react", "version": "1.0.0", "main": "index.js" }',
      "node_modules/react/index.js": `"use strict";
if (process.env.NODE_ENV === "production") {
  module.exports = require("./prod.js");
} else {
  module.exports = require("./dev.js");
}
`,
      "node_modules/react/prod.js": react,
      "node_modules/react/dev.js": react,
      "node_modules/user/package.json": '{ "name": "user", "version": "1.0.0", "main": "index.cjs" }',
      "node_modules/user/index.cjs":
        'let l = require("react");\nl = Object.assign({}, l);\nexports.version = () => l.version;\n',
      "entry.js":
        'import { version as v } from "react";\nconst { run } = await import("./page.js");\nconsole.log(v, run());\n',
      "page.js": 'import { version } from "user";\nexport const run = () => version();\n',
    })
    const built = async (syntax: boolean) => {
      const outdir = join(root, syntax ? "syntax" : "plain")
      await Bun.build({
        entrypoints: [join(root, "entry.js")],
        outdir,
        target: "node",
        format: "esm",
        splitting: true,
        minify: { syntax },
        define: { "process.env.NODE_ENV": '"production"' },
      })
      return (await run(root, join(outdir, "entry.js"))).text
    }
    expect(await built(false)).toBe("1.0.0 1.0.0\n")
    expect(await built(true)).toContain("TypeError: Attempted to assign to readonly property")
  })
})
