import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { Logger } from "hamur/server"
import { collectionEntries, type IndexContext } from "../build/index.ts"
import type { CollectionDefinition, RemoteSourceOptions } from "../types.ts"
import { archiveRequest, fetchRepository, parseRepository } from "./git.ts"

const TOKEN = "ghp_secret0123456789"
const original = globalThis.fetch
let root: string
let records: string[]
let requests: Array<{ url: string; headers: Headers }>

beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-content-git-"))
  records = []
  requests = []
})
afterEach(async () => {
  globalThis.fetch = original
  await rm(root, { recursive: true, force: true })
})

const record = (...args: unknown[]): void =>
  void records.push(
    args
      .map((arg) =>
        arg instanceof Error ? `${arg.message} ${arg.stack}` : typeof arg === "string" ? arg : JSON.stringify(arg),
      )
      .join(" "),
  )
const logger: Logger = {
  level: "info",
  trace: record,
  debug: record,
  info: record,
  warn: record,
  error: record,
  fatal: record,
  child: () => logger,
  enabled: () => true,
}

const ctx = (): IndexContext => ({
  rootDir: root,
  buildDir: join(root, ".hamur"),
  cacheDir: join(root, "cache"),
  digest: "config-1",
  markdown: {},
  dev: false,
  log: record,
  logger,
})

const tarball = async (files: Record<string, string>): Promise<Uint8Array<ArrayBuffer>> =>
  new Uint8Array(await new Bun.Archive(files, { compress: "gzip" }).bytes())

const REPO = {
  "docs-1a2b3c/README.md": "# Readme\n",
  "docs-1a2b3c/blog/1.hello.md": "---\ntitle: Hello\n---\n\nHi.\n",
  "docs-1a2b3c/blog/2.second.md": "# Second\n",
  "docs-1a2b3c/guide/start.md": "# Start\n",
}

function serve(respond: () => Response | Promise<Response>): void {
  globalThis.fetch = (async (input: Request | string | URL, init?: RequestInit) => {
    requests.push({ url: String(input), headers: new Headers(init?.headers) })
    return respond()
  }) as unknown as typeof fetch
}

function fail(message: string): void {
  globalThis.fetch = (async (input: Request | string | URL, init?: RequestInit) => {
    requests.push({ url: String(input), headers: new Headers(init?.headers) })
    throw new Error(message)
  }) as unknown as typeof fetch
}

const blog = (source: Partial<RemoteSourceOptions> = {}): CollectionDefinition => ({
  type: "page",
  source: { repository: "https://github.com/org/docs", branch: "main", include: "blog/*.md", ...source },
})

test("files under include of the downloaded tarball become entries, through the glob loader", async () => {
  const bytes = await tarball(REPO)
  serve(() => new Response(bytes))
  const entries = await collectionEntries("blog", blog(), ctx())
  expect(requests.map(({ url }) => url)).toEqual(["https://codeload.github.com/org/docs/tar.gz/refs/heads/main"])
  expect(
    entries.map((entry) => [entry.id, (entry as { path: string }).path, (entry as { title?: string }).title]),
  ).toEqual([
    ["blog/1.hello", "/blog/hello", "Hello"],
    ["blog/2.second", "/blog/second", "Second"],
  ])
  expect(await readdir(join(root, "cache", "content"))).toEqual([expect.stringMatching(/^[0-9a-f]{64}$/)])
})

test("a second build whose fetch throws uses the cached copy and says so", async () => {
  const bytes = await tarball(REPO)
  serve(() => new Response(bytes))
  const first = await collectionEntries("blog", blog(), ctx())
  fail("connect ECONNREFUSED")
  const second = await collectionEntries("blog", blog(), ctx())
  expect(second).toEqual(first)
  expect(records).toContain("using the cached copy of https://github.com/org/docs")
})

test("a failed fetch with no cached copy fails the build with the reason", async () => {
  fail("connect ECONNREFUSED")
  await expect(collectionEntries("blog", blog(), ctx())).rejects.toThrow(
    "content: cannot fetch https://github.com/org/docs and no cached copy exists (connect ECONNREFUSED)",
  )
})

test("a 404 fails with the repository and the status, even with a cached copy", async () => {
  serve(() => new Response("Not Found", { status: 404 }))
  await expect(collectionEntries("blog", blog(), ctx())).rejects.toThrow(
    "content: cannot fetch https://github.com/org/docs (404)",
  )
  const bytes = await tarball(REPO)
  serve(() => new Response(bytes))
  await collectionEntries("blog", blog(), ctx())
  serve(() => new Response("Not Found", { status: 404 }))
  await expect(collectionEntries("blog", blog(), ctx())).rejects.toThrow(
    "content: cannot fetch https://github.com/org/docs (404)",
  )
})

test("the token goes in a header only and never reaches a URL, a log, an error or the cache path", async () => {
  const bytes = await tarball(REPO)
  const auth = { token: TOKEN }
  serve(() => new Response(bytes))
  await collectionEntries("blog", blog({ auth }), ctx())
  expect(requests[0]!.url).toBe("https://api.github.com/repos/org/docs/tarball/main")
  expect(requests[0]!.headers.get("authorization")).toBe(`Bearer ${TOKEN}`)

  fail(`request with ${TOKEN} refused`)
  await collectionEntries("blog", blog({ auth }), ctx())
  const errors: string[] = []
  for (const respond of [() => new Response("", { status: 404 }), () => new Response("", { status: 503 })]) {
    serve(respond)
    await collectionEntries("blog", blog({ auth, branch: "gone" }), ctx()).catch(
      (error: Error) => void errors.push(`${error.message} ${error.stack}`),
    )
  }
  fail(`request with ${TOKEN} refused`)
  await collectionEntries("blog", blog({ auth, branch: "other" }), ctx()).catch(
    (error: Error) => void errors.push(`${error.message} ${error.stack}`),
  )
  expect(errors).toHaveLength(3)
  expect(errors[2]).toStartWith(
    "HAMUR_E5366 content: cannot fetch https://github.com/org/docs and no cached copy exists (request with *** refused)",
  )

  expect(records.length).toBeGreaterThan(0)
  for (const text of [...records, ...errors, ...requests.map(({ url }) => url)]) expect(text).not.toContain(TOKEN)
  for (const name of await readdir(join(root, "cache", "content"))) expect(name).not.toContain(TOKEN)
})

test("GitLab: the archive API with the PRIVATE-TOKEN header and the ref as sha", () => {
  expect(
    archiveRequest(parseRepository("https://gitlab.com/group/sub/docs"), { kind: "tag", name: "v1.0" }, TOKEN),
  ).toEqual({
    url: "https://gitlab.com/api/v4/projects/group%2Fsub%2Fdocs/repository/archive.tar.gz?sha=v1.0",
    headers: { "private-token": TOKEN },
  })
  expect(archiveRequest(parseRepository("https://github.com/org/docs.git"), undefined, undefined).url).toBe(
    "https://codeload.github.com/org/docs/tar.gz/HEAD",
  )
  expect(
    archiveRequest(parseRepository("https://github.com/org/docs"), { kind: "tag", name: "v1" }, undefined).url,
  ).toBe("https://codeload.github.com/org/docs/tar.gz/refs/tags/v1")
})

test("only https URLs of github.com and gitlab.com repositories are fetched", async () => {
  for (const repository of [
    "http://github.com/org/docs",
    "https://gitea.example/x",
    "https://github.com/org",
    "https://github.com/org/docs/tree/main",
    "https://github.com:8443/org/docs",
    "file:///etc/docs",
  ]) {
    expect(() => parseRepository(repository)).toThrow(`content: ${repository} is not a GitHub or GitLab repository URL`)
  }
  expect(() => parseRepository(`https://x:${TOKEN}@github.com/org/docs`)).toThrow(
    "content: https://github.com/org/docs is not a GitHub or GitLab repository URL",
  )
  serve(() => new Response(""))
  await expect(collectionEntries("blog", blog({ repository: "https://gitea.example/x" }), ctx())).rejects.toThrow(
    "content: https://gitea.example/x is not a GitHub or GitLab repository URL",
  )
  expect(requests).toEqual([])
})

test("an archive entry with .. or an absolute path is rejected and nothing is cached", async () => {
  for (const name of ["docs-1a2b3c/../../evil.md", "/etc/evil.md"]) {
    const bytes = await tarball({ ...REPO, [name]: "x" })
    serve(() => new Response(bytes))
    await expect(collectionEntries("blog", blog(), ctx())).rejects.toThrow(
      `content: https://github.com/org/docs: archive entry "${name}" leaves the repository`,
    )
  }
  expect(await readdir(join(root, "cache", "content")).catch(() => [])).toEqual([])
})

test("a download larger than the cap fails", async () => {
  const bytes = await tarball(REPO)
  serve(() => new Response(bytes))
  await expect(
    fetchRepository(
      { repository: "https://github.com/org/docs", include: "**" },
      { cacheDir: join(root, "cache"), maxBytes: 16 },
    ),
  ).rejects.toThrow("content: cannot fetch https://github.com/org/docs (the archive is larger than 16 bytes)")
})

test("branch and tag together fail", async () => {
  await expect(
    fetchRepository(
      { repository: "https://github.com/org/docs", branch: "main", tag: "v1", include: "**" },
      { cacheDir: join(root, "cache") },
    ),
  ).rejects.toThrow("content: https://github.com/org/docs: set branch or tag, not both")
})

test("an archive larger than the unpacked cap is refused before anything is written", async () => {
  const bytes = await tarball({ ...REPO, "docs-1a2b3c/big.md": "x".repeat(64 * 1024) })
  expect(bytes.byteLength).toBeLessThan(16 * 1024)
  serve(() => new Response(bytes))
  await expect(
    fetchRepository(
      { repository: "https://github.com/org/docs", include: "**", auth: { token: TOKEN } },
      { cacheDir: join(root, "cache"), maxUnpackedBytes: 32 * 1024 },
    ),
  ).rejects.toThrow(
    "content: cannot read the archive of https://github.com/org/docs (larger than 32768 bytes unpacked)",
  )
  expect(await readdir(join(root, "cache", "content")).catch(() => [])).toEqual([])
})

test("a new fetch adds a copy beside the one another build may be reading, then points at it", async () => {
  const options = { cacheDir: join(root, "cache") }
  const source = { repository: "https://github.com/org/docs", include: "**" }
  const first = await tarball(REPO)
  serve(() => new Response(first))
  const old = await fetchRepository(source, options)
  const changed = await tarball({ ...REPO, "docs-1a2b3c/blog/2.second.md": "# Changed\n" })
  serve(() => new Response(changed))
  const fresh = await fetchRepository(source, options)
  expect(fresh).not.toBe(old)
  expect(await readFile(join(old, "blog/2.second.md"), "utf8")).toBe("# Second\n")
  expect(await readFile(join(fresh, "blog/2.second.md"), "utf8")).toBe("# Changed\n")
  serve(() => new Response(changed))
  expect(await fetchRepository(source, options)).toBe(fresh)
  fail("offline")
  expect(await fetchRepository(source, options)).toBe(fresh)
})
