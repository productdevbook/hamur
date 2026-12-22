import { afterAll, afterEach, beforeAll, describe, expect, spyOn, test } from "bun:test"
import { chmod, lstat, mkdir, mkdtemp, readdir, readFile, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { run } from "../packages/hamur/src/cli/index.ts"
import pkg from "../packages/hamur/package.json" with { type: "json" }
import { linkPackages } from "./utils/app.ts"
import { track } from "./utils/processes.ts"
import type { DiagnosticCode } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { failureText } from "../packages/hamur/src/cli/output.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const bin = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const libraries = ["react", "vue", "preact", "svelte", "solid", "html", "angular", "qwik"]
const versions = pkg.hamur.templateVersions
const typescript6 = new Set(["vue", "svelte", "angular"])
const checkerDevDependencies: Record<string, Record<string, string>> = {
  vue: { "vue-tsc": versions["vue-tsc"] },
  svelte: { "svelte-check": versions["svelte-check"] },
}
let parent: string

async function hamurWith(env: Record<string, string | undefined>, cwd: string, ...args: string[]) {
  const proc = Bun.spawn([process.execPath, bin, ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1", ...env },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout, stderr, code }
}

const hamur = (cwd: string, ...args: string[]) => hamurWith({}, cwd, ...args)

beforeAll(async () => {
  parent = await mkdtemp(join(tmpdir(), "hamur-init-"))
})
afterAll(() => rm(parent, { recursive: true, force: true }))

describe("hamur init", () => {
  for (const library of libraries) {
    test(`${library}: writes the template, builds and serves / and the API route`, async () => {
      const dir = join(parent, `${library}-app`)
      const init = await hamur(parent, "init", dir, "--framework", library)
      expect(init.stderr).toBe("")
      expect(init.code).toBe(0)
      expect(init.stdout).toContain("bun install && bun run dev")

      const manifest = JSON.parse(await readFile(join(dir, "package.json"), "utf8"))
      expect(manifest.name).toBe(`${library}-app`)
      expect(manifest.imports).toEqual({ "#app/*": "./app/*", "#shared/*": "./shared/*" })
      expect(manifest.scripts).toEqual({
        dev: "hamur dev",
        build: "hamur build",
        preview: "hamur preview",
        typecheck: "hamur typecheck",
        test: "bun test",
        postinstall: "hamur typegen",
      })
      const typescript = typescript6.has(library) ? versions.typescript6 : versions.typescript
      expect(manifest.devDependencies).toEqual({
        "@hamur/devtools": versions["@hamur/devtools"],
        "@types/bun": versions["@types/bun"],
        ...(library === "react"
          ? { "@types/react": versions["@types/react"], "@types/react-dom": versions["@types/react-dom"] }
          : {}),
        ...checkerDevDependencies[library],
        typescript,
      })
      expect(Object.keys(manifest.devDependencies)).toEqual(Object.keys(manifest.devDependencies).sort())
      expect((await readFile(join(dir, ".gitignore"), "utf8")).trimEnd().split("\n").slice(-4)).toEqual([
        ".env",
        ".env.*",
        "!.env.example",
        ".data/",
      ])
      expect(Object.keys(manifest.scripts)).toEqual(["dev", "build", "preview", "typecheck", "test", "postinstall"])
      expect(manifest.dependencies.hamur).toBe(pkg.hamur.templateVersions.hamur)
      expect(manifest.dependencies[`@hamur/adapter-${library}`]).toBeDefined()
      expect(await Bun.file(join(dir, ".gitignore")).exists()).toBe(true)
      expect(await Bun.file(join(dir, "server/post.ts")).exists()).toBe(true)
      expect([...new Bun.Glob("app/**/*.load.ts").scanSync(dir)]).toEqual([])
      const [postPage] = [...new Bun.Glob("app/pages/blog/*").scanSync(dir)]
      const postSource = await readFile(join(dir, postPage!), "utf8")
      expect(postSource).toContain('export const reads = { post: read(getPost, { slug: param("slug") }) }')
      expect(postSource).toContain(`${library === "angular" ? "injectData" : "useData"}(reads)`)
      expect(await Bun.file(join(dir, "app/icon.svg")).exists()).toBe(true)

      await linkPackages(dir)
      const context = await createContext({ rootDir: dir })
      await build(context)
      const mod = await import(join(dir, ".output/server/index.mjs"))
      const get = (path: string) =>
        mod.default.fetch(new Request(new URL(path, "http://localhost"))) as Promise<Response>

      const home = await get("/")
      expect(home.status).toBe(200)
      const html = await home.text()
      expect(html).toMatch(new RegExp(`<h1[^>]*>${library}-app</h1>`))
      const icon = /<link[^>]*href="([^"]+\.svg)"/.exec(html)
      expect(icon).not.toBeNull()
      const iconResponse = await get(icon![1]!)
      expect(iconResponse.status).toBe(200)
      expect(iconResponse.headers.get("content-type")).toContain("image/svg+xml")

      const post = await get("/blog/hello")
      expect(post.status).toBe(200)
      expect(await post.text()).toContain("Post hello")

      const marked = await get(`/blog/${encodeURIComponent("<img src=x onerror=alert(1)>")}`)
      expect((await marked.text()).replace(/<script\b.*?<\/script>/gs, "")).not.toContain("<img src=x")

      const about = await get("/about")
      expect(about.status).toBe(200)

      const api = await get("/api/hello")
      expect(api.status).toBe(200)
      expect(await api.json()).toEqual({ message: `Hello from ${library}-app` })
    }, 60_000)
  }

  test("the modules that need options or a file get them, so the new app builds and answers", async () => {
    const dir = join(parent, "modules-app")
    const init = await hamur(parent, "init", dir, "--framework", "react", "--modules", "content,i18n,mail")
    expect([init.code, init.stderr]).toEqual([0, ""])
    expect(await Bun.file(join(dir, "content/notes/hello.md")).exists()).toBe(true)
    await linkPackages(dir)
    await build(await createContext({ rootDir: dir }))
    const mod = await import(join(dir, ".output/server/index.mjs"))
    const home = (await mod.default.fetch(new Request("http://localhost/"))) as Response
    expect(home.status).toBe(200)
  }, 60_000)

  test("refuses a non-empty directory without --force and overwrites with it", async () => {
    const dir = join(parent, "occupied")
    await mkdir(dir)
    await writeFile(join(dir, "keep.txt"), "keep")
    const refused = await hamur(parent, "init", dir, "--framework", "html")
    expect(refused.code).toBe(1)
    expect(refused.stderr).toContain("--force")
    expect(await Bun.file(join(dir, "hamur.config.ts")).exists()).toBe(false)

    const forced = await hamur(parent, "init", dir, "--framework", "html", "--force")
    expect(forced.code).toBe(0)
    expect(await readFile(join(dir, "keep.txt"), "utf8")).toBe("keep")
    expect(await Bun.file(join(dir, "hamur.config.ts")).exists()).toBe(true)
  })

  const extension: Record<string, string[]> = {
    vue: ["Vue.volar"],
    svelte: ["svelte.svelte-vscode"],
    angular: ["Angular.ng-template"],
  }
  for (const library of libraries) {
    test(`${library}: writes AGENTS.md with the block and the two .vscode files`, async () => {
      const dir = join(parent, `${library}-agents`)
      const init = await hamur(parent, "init", dir, "--framework", library, "--package-manager", "pnpm")
      expect(init.code, init.stderr).toBe(0)
      expect(init.stdout).toContain("Wrote AGENTS.md\n")
      const agents = await readFile(join(dir, "AGENTS.md"), "utf8")
      expect(agents).toStartWith(`# ${library}-agents\n\n<!-- hamur:begin -->\n\n## Hamur\n`)
      expect(agents).toContain(`(\`@hamur/adapter-${library}\`)`)
      expect(agents).toContain("`pnpm run typecheck`")
      expect(agents).toContain(
        '- Before you add a package, read the section "Use a first-party module before you add a package" of `node_modules/hamur/docs/agents/hamur.md`.',
      )
      expect(agents).toEndWith("<!-- hamur:end -->\n")
      expect(JSON.parse(await readFile(join(dir, ".vscode/settings.json"), "utf8"))).toEqual({
        "explorer.fileNesting.enabled": true,
      })
      expect(JSON.parse(await readFile(join(dir, ".vscode/extensions.json"), "utf8"))).toEqual({
        recommendations: extension[library] ?? [],
      })
    })
  }

  test("--force keeps the text of AGENTS.md outside the block and an existing .vscode file", async () => {
    const dir = join(parent, "forced-agents")
    await mkdir(join(dir, ".vscode"), { recursive: true })
    await writeFile(join(dir, "AGENTS.md"), "# Mine\n\nhand written\n")
    await writeFile(join(dir, ".vscode/settings.json"), '{ "editor.tabSize": 4 }\n')
    const forced = await hamur(parent, "init", dir, "--framework", "react", "--force")
    expect(forced.code, forced.stderr).toBe(0)
    expect(forced.stdout).toContain("Kept .vscode/settings.json\n")
    expect(forced.stdout).not.toContain("Kept .vscode/extensions.json")
    expect(await readFile(join(dir, "AGENTS.md"), "utf8")).toStartWith(
      "# Mine\n\nhand written\n\n<!-- hamur:begin -->\n",
    )
    expect(await readFile(join(dir, ".vscode/settings.json"), "utf8")).toBe('{ "editor.tabSize": 4 }\n')
    expect(await Bun.file(join(dir, ".vscode/extensions.json")).exists()).toBe(true)
  })

  test("--force replaces {{name}} only in the files the template wrote", async () => {
    const dir = join(parent, "forced-app")
    const own = {
      "node_modules/pkg/x.txt": "tpl {{name}}",
      "mine/notes.md": "tpl {{name}}",
      "server/own.ts": "// {{name}}",
    }
    for (const [path, text] of Object.entries(own)) {
      await mkdir(join(dir, path, ".."), { recursive: true })
      await writeFile(join(dir, path), text)
    }
    const forced = await hamur(parent, "init", dir, "--framework", "react", "--force")
    expect(forced.code).toBe(0)
    for (const [path, text] of Object.entries(own)) expect(await readFile(join(dir, path), "utf8")).toBe(text)
    expect(await readFile(join(dir, "server/hello.ts"), "utf8")).toContain("forced-app")
    expect(JSON.parse(await readFile(join(dir, "package.json"), "utf8")).name).toBe("forced-app")
    for await (const path of new Bun.Glob("**/*").scan({
      cwd: join(import.meta.dir, "../packages/hamur/templates/react"),
      dot: true,
    })) {
      expect(await readFile(join(dir, path === "_gitignore" ? ".gitignore" : path), "utf8")).not.toContain("{{name}}")
    }
  })

  test("--force refuses a symbolic link among the paths it writes and writes nothing outside the app", async () => {
    for (const [link, target] of [
      ["hamur.config.ts", "outside-file"],
      ["server", "outside-dir"],
      ["package.json", "outside-pkg"],
      [".gitignore", "outside-ignore"],
    ] as const) {
      const dir = join(parent, `linked-${target}`)
      const outside = join(parent, `${target}-target`)
      await mkdir(join(dir, link, ".."), { recursive: true })
      if (target === "outside-dir") await mkdir(outside, { recursive: true })
      else await writeFile(outside, "outside")
      await symlink(outside, join(dir, link))
      if (process.platform === "win32")
        console.log(
          `init link ${link}: isSymbolicLink ${(await lstat(join(dir, link))).isSymbolicLink()}, realpath ${await realpath(join(dir, link))}`,
        )
      const forced = await hamur(parent, "init", dir, "--framework", "react", "--force")
      expect(forced.code).toBe(1)
      expect(forced.stderr).toContain("symbolic link")
      if (target === "outside-dir") expect(await readdir(outside)).toEqual([])
      else expect(await readFile(outside, "utf8")).toBe("outside")
      expect(await Bun.file(join(dir, "app/pages/index.tsx")).exists()).toBe(false)
    }
  })

  test("rejects a missing or unknown framework", async () => {
    const missing = await hamur(parent, "init", join(parent, "none"))
    expect(missing.code).toBe(2)
    expect(missing.stderr).toContain("--framework")
    const unknown = await hamur(parent, "init", join(parent, "none"), "--framework", "ember")
    expect(unknown.code).toBe(2)
    expect(unknown.stderr).toContain("ember")
  })
})

describe("the sample test of a template", () => {
  for (const library of libraries) {
    test(`${library}: bun test passes in a fresh app`, async () => {
      const dir = join(parent, `${library}-sample-test`)
      const init = await hamur(parent, "init", dir, "--framework", library)
      expect(init.code).toBe(0)
      expect(await Bun.file(join(dir, "test/app.test.ts")).exists()).toBe(true)
      await linkPackages(dir)

      const env: Record<string, string | undefined> = { ...process.env, NO_COLOR: "1" }
      for (const key of ["VITEST", "HAMUR_TEST_ROOT", "HAMUR_TEST_TARGET"]) delete env[key]
      const child = track(Bun.spawn([process.execPath, "test"], { cwd: dir, env, stdout: "pipe", stderr: "pipe" }))
      const timer = setTimeout(() => child.kill("SIGKILL"), 150_000)
      try {
        const [stdout, stderr, code] = await Promise.all([
          new Response(child.stdout).text(),
          new Response(child.stderr).text(),
          child.exited,
        ])
        expect({ code, output: stdout + "\n" + stderr }).toMatchObject({ code: 0 })
      } finally {
        clearTimeout(timer)
      }
    }, 180_000)
  }
})

const encoder = new TextEncoder()

/** A ustar header block; `type` "0" is a file, "1" a hard link, "2" a symbolic link. */
function tarHeader(path: string, size: number, type: string, link: string): Uint8Array {
  const block = new Uint8Array(512)
  const put = (text: string, at: number, length: number) => block.set(encoder.encode(text).subarray(0, length), at)
  put(path, 0, 100)
  put("0000644\0", 100, 8)
  put("0000000\0", 108, 8)
  put("0000000\0", 116, 8)
  put(size.toString(8).padStart(11, "0") + "\0", 124, 12)
  put("00000000000\0", 136, 12)
  put("        ", 148, 8)
  put(type, 156, 1)
  put(link, 157, 100)
  put("ustar\0", 257, 6)
  put("00", 263, 2)
  let sum = 0
  for (const byte of block) sum += byte
  put(sum.toString(8).padStart(6, "0") + "\0 ", 148, 8)
  return block
}

/** A gzip tarball written by hand, so it can hold links and paths a packer would refuse. */
function tarball(
  entries: Array<{ path: string; body?: string; type?: string; link?: string }>,
): Uint8Array<ArrayBuffer> {
  const parts: Uint8Array[] = []
  for (const entry of entries) {
    const body = encoder.encode(entry.body ?? "")
    parts.push(
      tarHeader(entry.path, body.length, entry.type ?? "0", entry.link ?? ""),
      body,
      new Uint8Array((512 - (body.length % 512)) % 512),
    )
  }
  parts.push(new Uint8Array(1024))
  return new Uint8Array(Bun.gzipSync(Buffer.concat(parts)))
}

const SITE = [
  { path: "site-1a2b3c/package.json", body: JSON.stringify({ name: "{{name}}", private: true }) },
  {
    path: "site-1a2b3c/hamur.config.ts",
    body:
      "import { defineConfig } from " +
      DEFINE_CONFIG +
      '\nexport default defineConfig(() => ({ framework: "html" }));\n',
  },
  { path: "site-1a2b3c/_gitignore", body: "node_modules\n" },
  { path: "site-1a2b3c/app/pages/index.ts", body: "export default () => `<h1>{{name}}</h1>`;\n" },
]

describe("hamur init --template", () => {
  const realFetch = globalThis.fetch
  let seen: Array<{ url: string; authorization: string | null }> = []

  afterEach(() => {
    globalThis.fetch = realFetch
    seen = []
    delete process.env.HAMUR_LAYER_AUTH
  })

  /** Answers every request in process with `body`, recording its URL and Authorization header. */
  /** `redirects` maps a URL to the location it answers 302 with. */
  function answer(body: Uint8Array<ArrayBuffer>, redirects: Record<string, string> = {}): void {
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input instanceof Request ? input.url : input)
      seen.push({ url, authorization: new Headers(init?.headers).get("authorization") })
      const location = redirects[url]
      return location ? new Response(null, { status: 302, headers: { location } }) : new Response(body)
    }) as unknown as typeof fetch
  }

  async function init(...args: string[]) {
    const out: string[] = []
    const err: string[] = []
    const code = await run(["init", ...args], { out: (line) => out.push(line), err: (line) => err.push(line) })
    return { code, out, err }
  }

  /** A registry serving one tarball of @hamur/starters at the core's version; it records every path asked for. */
  async function registry(files: Record<string, string>) {
    const tgz = new Uint8Array(
      await new Bun.Archive(
        Object.fromEntries(Object.entries(files).map(([path, text]) => ["package/" + path, text])),
        { compress: "gzip" },
      ).bytes(),
    )
    const paths: string[] = []
    const server = Bun.serve({
      port: 0,
      fetch(request) {
        const { pathname } = new URL(request.url)
        paths.push(pathname)
        return pathname === "/@hamur/starters/-/starters-" + pkg.version + ".tgz"
          ? new Response(tgz)
          : new Response("missing", { status: 404, statusText: "Not Found" })
      },
    })
    return { url: server.url.href, paths, stop: () => server.stop(true) }
  }

  test("--template blog fetches @hamur/starters of the core's version and writes its folder for the library, {{name}} replaced", async () => {
    const served = await registry({
      "blog/starter.json": JSON.stringify({ description: "A blog", libraries: ["react"] }),
      "blog/react/package.json": JSON.stringify({ name: "{{name}}", private: true }),
      "blog/react/_gitignore": "node_modules\n",
      "blog/react/app/pages/index.tsx": "export default function Home() { return <h1>{{name}}</h1>; }\n",
      "docs/react/package.json": JSON.stringify({ name: "docs" }),
    })
    try {
      const dir = join(parent, "blog-app")
      const result = await hamurWith(
        { npm_config_registry: served.url },
        parent,
        "init",
        dir,
        "--template",
        "blog",
        "--framework",
        "react",
      )
      expect(result.stderr).toBe("")
      expect(result.code).toBe(0)
      expect(served.paths).toEqual(["/@hamur/starters/-/starters-" + pkg.version + ".tgz"])
      expect(result.stdout).toContain("Created blog-app (blog, react)")
      expect(JSON.parse(await readFile(join(dir, "package.json"), "utf8")).name).toBe("blog-app")
      expect(await readFile(join(dir, "app/pages/index.tsx"), "utf8")).toContain("<h1>blog-app</h1>")
      expect(await readFile(join(dir, ".gitignore"), "utf8")).toBe("node_modules\n")
      expect((await readdir(dir)).sort()).toEqual([".gitignore", ".vscode", "AGENTS.md", "app", "package.json"])
    } finally {
      served.stop()
    }
  })

  test("a starter is checked against hamur.starters before any request, and a version the registry lacks is a 404", async () => {
    const served = await registry({})
    try {
      const env = { npm_config_registry: served.url }
      const vue = await hamurWith(
        env,
        parent,
        "init",
        join(parent, "blog-vue"),
        "--template",
        "blog",
        "--framework",
        "vue",
      )
      expect([vue.code, vue.stderr.trim()]).toEqual([
        2,
        `${failureText("HAMUR_E0170", 'Starter "blog" has no vue version; it supports react, html')}`,
      ])
      const unknown = await hamurWith(
        env,
        parent,
        "init",
        join(parent, "nope"),
        "--template",
        "nope",
        "--framework",
        "react",
      )
      expect([unknown.code, unknown.stderr.trim()]).toEqual([
        2,
        `${failureText("HAMUR_E0164", 'Unknown starter "nope"; use one of: basic, blog, docs, api, graphql, i18n, realtime, saas, cms')}`,
      ])
      expect(served.paths).toEqual([])
      const missing = await hamurWith(
        { npm_config_registry: served.url + "empty" },
        parent,
        "init",
        join(parent, "blog-404"),
        "--template",
        "blog",
        "--framework",
        "react",
      )
      expect([missing.code, missing.stderr.trim()]).toEqual([
        1,
        failureText("HAMUR_E0145", "Cannot download @hamur/starters " + pkg.version + ": 404 Not Found"),
      ])
      expect(await readdir(join(parent, "blog-404")).catch(() => undefined)).toBeUndefined()
    } finally {
      served.stop()
    }
  })

  test("--template list prints hamur.starters and makes no request", async () => {
    const spy = spyOn(globalThis, "fetch")
    try {
      const result = await init(join(parent, "listed"), "--template", "list")
      expect(result.code).toBe(0)
      expect(result.out).toEqual(
        pkg.hamur.starters.map(
          (starter) => starter.name + "  " + starter.description + "  (" + starter.libraries.join(", ") + ")",
        ),
      )
      expect(result.out[0]).toBe(
        "basic  Pages, a layout, a page with data and an API route  (react, vue, preact, svelte, solid, html, angular, qwik)",
      )
      expect(spy).not.toHaveBeenCalled()
      expect(await readdir(join(parent, "listed")).catch(() => undefined)).toBeUndefined()
    } finally {
      spy.mockRestore()
    }
  })

  test("gh:owner/repo#ref downloads the codeload archive with HAMUR_LAYER_AUTH and writes the top folder's files", async () => {
    answer(tarball(SITE))
    process.env.HAMUR_LAYER_AUTH = "ghp_template0123456789"
    const dir = join(parent, "site-app")
    const result = await init(dir, "--template", "gh:acme/site#v2")
    expect(result.err).toEqual([])
    expect(result.code).toBe(0)
    expect(seen).toEqual([
      { url: "https://codeload.github.com/acme/site/tar.gz/v2", authorization: "Bearer ghp_template0123456789" },
    ])
    expect(result.out[0]).toBe("Downloading https://codeload.github.com/acme/site/tar.gz/v2")
    expect(result.out.join("\n")).not.toContain("ghp_template")
    expect(await readFile(join(dir, "app/pages/index.ts"), "utf8")).toContain("<h1>site-app</h1>")
    expect(JSON.parse(await readFile(join(dir, "package.json"), "utf8")).name).toBe("site-app")
    expect(await Bun.file(join(dir, ".gitignore")).exists()).toBe(true)
  })

  test("an https: template gets no HAMUR_LAYER_AUTH, and an archive without package.json or a config fails", async () => {
    answer(tarball([{ path: "README.md", body: "# x\n" }]))
    process.env.HAMUR_LAYER_AUTH = "ghp_template0123456789"
    const result = await init(join(parent, "bare-app"), "--template", "https://example.com/t.tar.gz?sig=abc")
    expect(seen).toEqual([{ url: "https://example.com/t.tar.gz?sig=abc", authorization: null }])
    expect([result.code, result.err]).toEqual([
      1,
      [
        `${failureText("HAMUR_E0157", 'Template archive "https://example.com/t.tar.gz" has no package.json or hamur.config.ts at its root')}`,
      ],
    ])
  })

  test("an unsafe path, an absolute path, a symbolic link and a hard link fail the template and write nothing", async () => {
    const cases: Array<[{ path: string; type?: string; link?: string }, DiagnosticCode, string]> = [
      [{ path: "../x" }, "HAMUR_E0149", 'has an unsafe path "../x"'],
      [{ path: "/etc/x" }, "HAMUR_E0149", 'has an unsafe path "/etc/x"'],
      [{ path: "site-1a2b3c/c:x" }, "HAMUR_E0149", 'has an unsafe path "site-1a2b3c/c:x"'],
      [
        { path: "site-1a2b3c/link", type: "2", link: "/etc/passwd" },
        "HAMUR_E0150",
        'has a symbolic or hard link "site-1a2b3c/link"',
      ],
      [
        { path: "site-1a2b3c/hard", type: "1", link: "site-1a2b3c/package.json" },
        "HAMUR_E0150",
        'has a symbolic or hard link "site-1a2b3c/hard"',
      ],
    ]
    for (const [index, [entry, code, message]] of cases.entries()) {
      answer(tarball([...SITE, entry]))
      const dir = join(parent, "unsafe-" + index)
      const result = await init(dir, "--template", "gh:acme/site#v2")
      expect([result.code, result.err]).toEqual([
        1,
        [failureText(code, 'Template archive "gh:acme/site#v2" ' + message)],
      ])
      expect(await readdir(dir).catch(() => undefined)).toBeUndefined()
    }
  })

  test("a redirect to another origin gets no token", async () => {
    answer(tarball(SITE), {
      "https://codeload.github.com/acme/site/tar.gz/v2": "https://objects.example.net/site.tar.gz",
    })
    process.env.HAMUR_LAYER_AUTH = "ghp_template0123456789"
    const result = await init(join(parent, "redirected-app"), "--template", "gh:acme/site#v2")
    expect(result.code).toBe(0)
    expect(seen).toEqual([
      { url: "https://codeload.github.com/acme/site/tar.gz/v2", authorization: "Bearer ghp_template0123456789" },
      { url: "https://objects.example.net/site.tar.gz", authorization: null },
    ])
  })

  test("a file inside another file of the template, or a file on a folder of the target, fails before anything is written", async () => {
    answer(tarball([...SITE, { path: "site-1a2b3c/lib", body: "x" }, { path: "site-1a2b3c/lib/a.ts", body: "y" }]))
    const clash = join(parent, "clash-app")
    const result = await init(clash, "--template", "gh:acme/site#v2")
    expect([result.code, result.err]).toEqual([
      1,
      [`${failureText("HAMUR_E0158", 'The template has a file "lib" and a file inside it, "lib/a.ts"')}`],
    ])
    expect(await readdir(clash).catch(() => undefined)).toBeUndefined()

    answer(tarball(SITE))
    const occupied = join(parent, "occupied-app")
    await mkdir(join(occupied, "hamur.config.ts"), { recursive: true })
    await writeFile(join(occupied, "app"), "a file")
    const forced = await init(occupied, "--template", "gh:acme/site#v2", "--force")
    expect(forced.code).toBe(1)
    expect(forced.err[0]).toMatch(
      /^error: (HAMUR_E0160 app in .* is a file; hamur init would write app\/pages\/index\.ts inside it|HAMUR_E0161 hamur\.config\.ts in .* is a folder; hamur init would write a file there)\n {2}fix: .+\n {2}see: \S+\/errors\/HAMUR_E016[01]$/,
    )
    expect((await readdir(occupied)).sort()).toEqual(["app", "hamur.config.ts"])
  })

  test("a template whose package.json is not JSON fails before anything is written", async () => {
    answer(
      tarball([
        { path: "site-1a2b3c/package.json", body: "" },
        { path: "site-1a2b3c/app/pages/index.ts", body: "export default () => '';\n" },
      ]),
    )
    const dir = join(parent, "empty-manifest-app")
    const result = await init(dir, "--template", "gh:acme/site#v2")
    expect(result.code).toBe(1)
    expect(result.err[0]).toStartWith(
      'error: HAMUR_E0155 Template archive "gh:acme/site#v2" has a package.json that is not valid JSON (',
    )
    expect(await readdir(dir).catch(() => undefined)).toBeUndefined()
  })

  test("a template spec that does not parse fails before any request", async () => {
    answer(tarball(SITE))
    const result = await init(join(parent, "bad-spec"), "--template", "github:x")
    expect([result.code, result.err]).toEqual([
      2,
      [`${failureText("HAMUR_E0152", 'Template "github:x" must be github:<owner>/<repo>[/<path>][#<ref>]')}`],
    ])
    expect(seen).toEqual([])
  })

  test("--package-manager names the install command, npm_config_user_agent picks the default, and a wrong name fails", async () => {
    const pnpm = await hamur(
      parent,
      "init",
      join(parent, "pnpm-app"),
      "--framework",
      "html",
      "--package-manager",
      "pnpm",
    )
    expect(pnpm.code).toBe(0)
    expect(pnpm.stdout).toContain("cd pnpm-app && pnpm install && pnpm run dev")
    const npm = await hamurWith(
      { npm_config_user_agent: "npm/10.9.0 node/v26.0.0 linux x64" },
      parent,
      "init",
      join(parent, "npm-app"),
      "--framework",
      "html",
    )
    expect(npm.stdout).toContain("npm install && npm run dev")
    const pip = await hamur(parent, "init", join(parent, "pip-app"), "--framework", "html", "--package-manager", "pip")
    expect([pip.code, pip.stderr.trim()]).toEqual([
      2,
      `${failureText("HAMUR_E0167", '--package-manager must be one of "bun", "npm", "pnpm", "yarn" (got "pip")')}`,
    ])
  })

  test("--git-init without --install leaves .git/ and no node_modules/, ignores GIT_DIR, and inside a work tree prints the skip line", async () => {
    const git = Bun.which("git")
    const dir = join(parent, "git-app")
    const elsewhere = join(parent, "elsewhere.git")
    const result = await hamurWith(
      { GIT_DIR: elsewhere, GIT_WORK_TREE: parent, GIT_INDEX_FILE: join(parent, "elsewhere.index") },
      parent,
      "init",
      dir,
      "--framework",
      "html",
      "--git-init",
    )
    expect(result.code).toBe(0)
    expect(await readdir(dir)).not.toContain("node_modules")
    expect(await readdir(elsewhere).catch(() => undefined)).toBeUndefined()
    if (!git) {
      expect(result.stdout).toContain("git not found; skipped git init")
      return
    }
    const probe = Bun.spawn([git, "rev-parse", "--is-inside-work-tree"], {
      cwd: parent,
      stdout: "pipe",
      stderr: "ignore",
    })
    const [inside] = await Promise.all([new Response(probe.stdout).text(), probe.exited])
    if (inside.trim() === "true") {
      expect(result.stdout).toContain("Already inside a git repository; skipped git init")
      return
    }
    expect((await readdir(join(dir, ".git"))).length).toBeGreaterThan(0)

    const nested = join(dir, "packages/inner")
    const skipped = await hamur(parent, "init", nested, "--framework", "html", "--git-init")
    expect(skipped.code).toBe(0)
    expect(skipped.stdout).toContain("Already inside a git repository; skipped git init")
    expect(await readdir(nested)).not.toContain(".git")
  })
})

describe("create-hamur", () => {
  const createBin = join(import.meta.dir, "../packages/create-hamur/bin/create-hamur.mjs")
  const runtime = Bun.which("node") ?? process.execPath
  let shims: string

  beforeAll(async () => {
    shims = join(parent, "shims")
    await mkdir(shims, { recursive: true })
  })

  async function createWith(path: string, ...args: string[]) {
    const proc = Bun.spawn([runtime, createBin, ...args], {
      cwd: parent,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, PATH: path, NO_COLOR: "1" },
    })
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    return { stdout, stderr, code }
  }

  async function shim(name: string, body: string): Promise<string> {
    const dir = join(shims, name)
    await mkdir(dir, { recursive: true })
    await writeFile(join(dir, "bunx"), "#!/bin/sh\n" + body, "utf8")
    await chmod(join(dir, "bunx"), 0o755)
    return dir + ":" + (process.env.PATH ?? "")
  }

  test.skipIf(process.platform === "win32")(
    "runs bunx hamur@<its version> init with its arguments and the core writes the react starter (skipped on Windows: the bunx shim is a sh script on a : PATH)",
    async () => {
      const record = join(parent, "bunx-argv.txt")
      const path = await shim(
        "linked",
        'printf "%s\\n" "$@" > "' + record + '"\nshift\nexec "' + process.execPath + '" "' + bin + '" "$@"\n',
      )
      const dir = join(parent, "created-react")
      const result = await createWith(path, dir, "--framework", "react")
      expect({ code: result.code, stderr: result.stderr }).toEqual({ code: 0, stderr: "" })

      const own = JSON.parse(await readFile(join(import.meta.dir, "../packages/create-hamur/package.json"), "utf8"))
      expect(own.version).toBe(pkg.version)
      expect((await readFile(record, "utf8")).trimEnd().split("\n")).toEqual([
        "hamur@" + own.version,
        "init",
        dir,
        "--framework",
        "react",
      ])
      expect(await Bun.file(join(dir, "app/pages/index.tsx")).exists()).toBe(true)
      expect(
        JSON.parse(await readFile(join(dir, "package.json"), "utf8")).dependencies["@hamur/adapter-react"],
      ).toBeDefined()
    },
  )

  test.skipIf(process.platform === "win32")(
    "passes the exit code of hamur init through (skipped on Windows: the bunx shim is a sh script on a : PATH)",
    async () => {
      const path = await shim("failing", 'shift\nexec "' + process.execPath + '" "' + bin + '" "$@"\n')
      const result = await createWith(path, join(parent, "created-bad"), "--framework", "ember")
      expect(result.code).toBe(2)
      expect(result.stderr).toContain("ember")
    },
  )

  test.skipIf(process.platform === "win32")(
    "a child ended by a signal is 128 plus the signal number (skipped on Windows: the bunx shim is a sh script and a signal exit code)",
    async () => {
      const path = await shim("signalled", "kill -TERM $$\n")
      expect((await createWith(path, "x")).code).toBe(143)
    },
  )

  test("without bunx on PATH it prints the Bun message and exits 1", async () => {
    const empty = join(shims, "empty")
    await mkdir(empty, { recursive: true })
    const result = await createWith(empty, join(parent, "created-none"), "--framework", "react")
    expect([result.code, result.stderr.trim()]).toEqual([1, "create-hamur needs Bun; install it from https://bun.sh"])
    expect(await readdir(parent)).not.toContain("created-none")
  })
})
