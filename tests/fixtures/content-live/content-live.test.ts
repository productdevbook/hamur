import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { buildFixture, linkPackages, type Fixture } from "../../utils/app.ts"
import { cliEnv } from "../../utils/cli-env.ts"
import { stopProcess } from "../../utils/processes.ts"

const CLI = join(import.meta.dir, "../../../packages/hamur/bin/hamur.ts")

const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
})

interface LiveAnswer {
  entries?: Array<{ id: string; data: { title: string; published: string }; cacheHint?: { lastModified?: string } }>
  error?: string
  cacheHint: { tags?: string[]; maxAge?: number; lastModified?: string }
}

interface EntryAnswer {
  entry: { id: string; data: { title: string; published: string }; body?: unknown } | null
  error: string | null
  cacheHint: { lastModified?: string }
}

async function serverFiles(root: string): Promise<string> {
  const dir = join(root, ".output/server")
  const names = (await readdir(dir, { recursive: true })).filter((name) => /\.m?js$/.test(name))
  return (await Promise.all(names.map((name) => readFile(join(dir, name), "utf8")))).join("\n")
}

const titles = (answer: LiveAnswer) => answer.entries?.map((entry) => entry.data.title)

for (const runtime of ["bun", "node"] as const) {
  describe(`content-live on ${runtime}`, () => {
    let fixture: Fixture
    beforeAll(async () => {
      fixture = await buildFixture("content-live", { preset: runtime, serve: runtime })
    }, 120_000)
    afterAll(() => fixture.close())

    test("getLiveCollection runs the live loader against the fixture's CMS route at request time and returns the schema's entries with their cache hint", async () => {
      expect(await fixture.json<LiveAnswer>("/api/live/posts")).toEqual({
        entries: [
          {
            id: "hello",
            data: { title: "Hello", published: "2026-11-01T00:00:00.000Z" },
            cacheHint: { lastModified: "2026-11-02T10:00:00.000Z" },
          },
          {
            id: "world",
            data: { title: "World", published: "2026-11-03T00:00:00.000Z" },
            cacheHint: { lastModified: "2026-11-04T10:00:00.000Z" },
          },
        ],
        cacheHint: { tags: ["posts"], maxAge: 3600, lastModified: "2026-11-04T10:00:00.000Z" },
      })
      expect(titles(await fixture.json<LiveAnswer>("/api/live/posts?tag=intro"))).toEqual(["Hello"])
    })

    test("getLiveEntry gives an invalid entry's schema issue, a failing loader's message and a missing entry as values, never a throw", async () => {
      expect(await fixture.json<EntryAnswer>("/api/live/posts/broken")).toEqual({
        entry: null,
        error: 'getLiveEntry("posts"): entry "broken": title: Expected string',
        cacheHint: {},
      })
      const down = await fixture.json<EntryAnswer>("/api/live/posts/down")
      expect(down.entry).toBeNull()
      expect(down.error).toStartWith('getLiveEntry("posts"): loader "cms" failed: ')
      expect(await fixture.json<EntryAnswer>("/api/live/posts/nope")).toEqual({
        entry: null,
        error: null,
        cacheHint: {},
      })
    })

    test(
      runtime === "bun"
        ? "a Markdown body is parsed into the Markdown AST on the bun preset"
        : "a Markdown body is the entry's error off the bun preset",
      async () => {
        const hello = await fixture.json<EntryAnswer>("/api/live/posts/hello")
        if (runtime === "bun") {
          expect(hello.error).toBeNull()
          expect(hello.entry?.data).toEqual({ title: "Hello", published: "2026-11-01T00:00:00.000Z" })
          expect((hello.entry!.body as unknown[])[0]).toBe("root")
          expect(JSON.stringify(hello.entry?.body)).toContain("The first post.")
        } else {
          expect(hello).toEqual({
            entry: null,
            error:
              'getLiveEntry("posts"): entry "hello" has a Markdown body, which only the bun preset parses at run time; return a Markdown AST',
            cacheHint: {},
          })
        }
      },
    )

    test("a result is reused for its maxAge; refreshContent from a webhook handler drops it and the loader runs again", async () => {
      expect(titles(await fixture.json<LiveAnswer>("/api/live/posts"))).toEqual(["Hello", "World"])
      expect((await fixture.fetch("/api/cms/title", json({ title: "Changed" }))).status).toBe(200)
      expect(titles(await fixture.json<LiveAnswer>("/api/live/posts"))).toEqual(["Hello", "World"])
      expect((await fixture.fetch("/api/webhooks/cms", { method: "POST" })).status).toBe(204)
      expect(titles(await fixture.json<LiveAnswer>("/api/live/posts"))).toEqual(["Changed", "World"])
    })

    test("a production build has no refresh route", async () => {
      expect((await fixture.fetch("/_hamur/content/refresh", { method: "POST" })).status).not.toBe(204)
      expect(await serverFiles(fixture.root)).not.toContain("/_hamur/content/refresh")
    })
  })
}

describe("content-live on cloudflare", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = await buildFixture("content-live", { preset: "cloudflare" })
  }, 120_000)
  afterAll(() => fixture.close())

  test("content.config.ts in the worker brings no Node module, though it uses glob()", async () => {
    expect(await serverFiles(fixture.root)).not.toMatch(/node:fs|node:path|node:url/)
  })
})

describe("content-live in hamur dev", () => {
  let dir: string
  let proc: Bun.Subprocess<"ignore", "pipe", "pipe">
  let origin = ""
  let output = ""

  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-fixture-content-live-dev-"))
    await cp(import.meta.dir, dir, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
    })
    await linkPackages(dir)
    proc = Bun.spawn([process.execPath, CLI, "dev", dir, "--port", "0"], {
      env: cliEnv(),
      cwd: dir,
      stdin: "ignore",
      stdout: "pipe",
      stderr: "pipe",
    })
    const decoder = new TextDecoder()
    for (const stream of [proc.stdout, proc.stderr]) {
      void (async () => {
        for await (const chunk of stream) output += decoder.decode(chunk)
      })()
    }
    const end = Date.now() + 30_000
    while (!origin && Date.now() < end) {
      origin = output.match(/Local: (\S+)\/\n/)?.[1] ?? ""
      if (!origin) await Bun.sleep(100)
    }
    if (!origin) throw new Error(`the dev server did not start:\n${output}`)
  }, 40_000)

  afterAll(async () => {
    if (proc) await stopProcess(proc)
    await rm(dir, { recursive: true, force: true })
  })

  const live = async () => titles((await (await fetch(`${origin}/api/live/posts`)).json()) as LiveAnswer)

  test("POST /_hamur/content/refresh makes a changed CMS fixture visible without a restart", async () => {
    expect(await live()).toEqual(["Hello", "World"])
    expect((await fetch(`${origin}/api/cms/title`, json({ title: "Edited" }))).status).toBe(200)
    expect(await live()).toEqual(["Hello", "World"])
    expect((await fetch(`${origin}/_hamur/content/refresh`, json({ collections: ["posts"] }))).status).toBe(204)
    expect(await live()).toEqual(["Edited", "World"])
    expect((await fetch(`${origin}/api/cms/title`, json({ title: "Again" }))).status).toBe(200)
    expect((await fetch(`${origin}/_hamur/content/refresh`, { method: "POST" })).status).toBe(204)
    expect(await live()).toEqual(["Again", "World"])
  })

  test("the dev refresh route answers 400 for an unknown collection or a body that is not { collections }", async () => {
    const unknown = await fetch(`${origin}/_hamur/content/refresh`, json({ collections: ["nope"] }))
    expect(unknown.status).toBe(400)
    expect(await unknown.text()).toContain("is not a collection of content.config.ts")
    expect((await fetch(`${origin}/_hamur/content/refresh`, json({ collections: "posts" }))).status).toBe(400)
  })
})
