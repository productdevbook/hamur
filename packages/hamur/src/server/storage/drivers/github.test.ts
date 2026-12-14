import { DiagnosticError } from "../../../shared/diagnostics/index.ts"
import { afterAll, afterEach, beforeEach, describe, expect, setSystemTime, test } from "bun:test"
import { FAKE_GITHUB_TOKEN, fakeGithub } from "../../../../../../tests/utils/fake-github.ts"
import { createStorage, mountStorage, unmountStorage } from "../index.ts"
import { githubDriver, type GithubDriverOptions } from "./github.ts"

const github = fakeGithub()
afterAll(() => github.stop())
afterEach(() => setSystemTime())

const BINARY = new Uint8Array([0, 159, 146, 150, 255, 10])

const seed = (repo = "acme/site", branch = "main") => {
  for (const [path, content] of Object.entries({
    "content/user/1.json": JSON.stringify({ name: "Ada" }),
    "content/user/2/x": "x",
    "content/users/1": "users-1",
    "content/post/1": "post",
    "content/a.b": "dot",
    "content/ç/ı": "unicode",
    "content/with space/%2e": "encoded",
    "content/top": "top",
    "content/top/below": "below",
    "other/ignored": "no",
    "readme.md": "# hi",
  })) {
    github.set(repo, branch, path, content)
  }
}
const make = (options: Partial<GithubDriverOptions> = {}) =>
  createStorage(githubDriver({ repo: "acme/site", dir: "content", ...options }, { api: github.url }))

beforeEach(() => {
  github.clear()
  seed()
})

describe("github driver reads", () => {
  test("files are read by the rule of 05 6.10: .json parsed, text as a string, anything else as bytes", async () => {
    github.set("acme/site", "main", "content/readme.md", "# hi")
    github.set("acme/site", "main", "content/note.txt", "42")
    github.set("acme/site", "main", "content/tags.json", '["$S","a"]')
    github.set("acme/site", "main", "content/date.json", '["$D",0]')
    github.set("acme/site", "main", "content/ref.json", '["$R",9]')
    github.set("acme/site", "main", "content/logo.bin", BINARY)
    const kv = make()
    expect(await kv.getItem("readme.md")).toBe("# hi")
    expect(await kv.getItem("note.txt")).toBe("42")
    expect(await kv.getItem("user:1.json")).toEqual({ name: "Ada" })
    expect(await kv.getItem("tags.json")).toEqual(["$S", "a"])
    expect(await kv.getItem("date.json")).toEqual(["$D", 0])
    expect(await kv.getItem("ref.json")).toEqual(["$R", 9])
    expect(await kv.getItem("logo.bin")).toEqual(BINARY)
    expect(await kv.getItem("user:3")).toBeUndefined()
    expect(await kv.getItemRaw("readme.md")).toEqual(new TextEncoder().encode("# hi"))
  })

  test("a mount reads files the same way", async () => {
    const kv = mountStorage("gh", githubDriver({ repo: "acme/site", dir: "content" }, { api: github.url }))
    try {
      expect(await kv.getItem("user:1.json")).toEqual({ name: "Ada" })
      expect(await kv.getItem("users:1")).toBeInstanceOf(Uint8Array)
    } finally {
      await unmountStorage("gh")
    }
  })

  test("getItems gives the values in the given order, undefined for a missing key", async () => {
    const kv = make()
    expect(await kv.getItems([])).toEqual([])
    expect(await kv.getItems(["user:1.json", "missing", "a.b", "user/1.json"])).toEqual([
      { key: "user:1.json", value: { name: "Ada" } },
      { key: "missing", value: undefined },
      { key: "a.b", value: await kv.getItem("a.b") },
      { key: "user/1.json", value: { name: "Ada" } },
    ])
  })

  test("getItems agrees with getItem for every key", async () => {
    const kv = make()
    const keys = await kv.getKeys()
    const batch = await kv.getItems(keys)
    for (const [i, key] of keys.entries()) expect(batch[i]!.value).toEqual(await kv.getItem(key))
  })

  test("hasItem, and keys are :-separated with / and \\ as separators too", async () => {
    const kv = make()
    expect(await kv.hasItem("post:1")).toBe(true)
    expect(await kv.hasItem("post:2")).toBe(false)
    expect(await kv.hasItem("post")).toBe(false)
    expect(await kv.getItemRaw("user/2\\x")).toEqual(new TextEncoder().encode("x"))
  })

  test("getKeys takes a prefix by whole segments and stays under dir", async () => {
    const kv = make()
    expect((await kv.getKeys("top")).sort()).toEqual(["top", "top:below"])
    expect(await kv.getKeys("user")).toEqual(["user:1.json", "user:2:x"])
    expect(await kv.getKeys("nothing")).toEqual([])
    expect(await kv.getKeys()).toEqual(
      ["a.b", "post:1", "top", "top:below", "user:1.json", "user:2:x", "users:1", "with space:%2e", "ç:ı"].sort(),
    )
    expect(await make({ dir: "" }).getKeys("other")).toEqual(["other:ignored"])
  })

  test("getKeys with maxDepth", async () => {
    const kv = make()
    expect((await kv.getKeys("user", { maxDepth: 1 })).sort()).toEqual(["user:1.json"])
    await expect(kv.getKeys("user", { maxDepth: -1 })).rejects.toThrow(
      "HAMUR_E2216 getKeys maxDepth must be a non-negative integer (got -1)",
    )
  })

  test("a top-level file and the files below it live side by side", async () => {
    const kv = make()
    expect(await kv.getItemRaw("top")).toEqual(new TextEncoder().encode("top"))
    expect(await kv.getItemRaw("top:below")).toEqual(new TextEncoder().encode("below"))
  })

  test("dots, percent signs, spaces and unicode in a path round-trip", async () => {
    const kv = make()
    for (const [key, value] of [
      ["a.b", "dot"],
      ["ç:ı", "unicode"],
      ["with space:%2e", "encoded"],
    ] as const) {
      expect(await kv.getItemRaw(key)).toEqual(new TextEncoder().encode(value))
    }
  })

  test("keys that would walk out of the mount are refused", async () => {
    const kv = make()
    for (const key of ["..", "a:..:b", "../etc/passwd", "a/./b", "a\0b", "", ":"])
      await expect(kv.getItem(key)).rejects.toThrow(DiagnosticError)
    await expect(kv.getKeys("..")).rejects.toThrow(DiagnosticError)
  })

  test("a key ending in $ is refused by every read", async () => {
    const kv = make()
    const message = 'HAMUR_E2210 Storage key "a:b$" ends in "$", which marks metadata'
    await expect(kv.getItem("a:b$")).rejects.toThrow(message)
    await expect(kv.hasItem("a:b$")).rejects.toThrow(message)
    await expect(kv.getItemRaw("a:b$")).rejects.toThrow(message)
    await expect(kv.getMeta("a:b$")).rejects.toThrow(message)
    await expect(kv.getItems(["a:b$"])).rejects.toThrow(message)
    await expect(kv.clear("a$$")).rejects.toThrow('Storage prefix "a$$" ends in "$", which marks metadata')
  })

  test("a file whose name ends in $ has no key and is never the metadata of its sibling", async () => {
    github.set("acme/site", "main", "content/price", "9")
    github.set("acme/site", "main", "content/price$", "not a record")
    github.set("acme/site", "main", "content/dir$/inner.txt", "kept")
    const kv = make()
    expect(await kv.getKeys()).toContain("price")
    expect(await kv.getKeys()).not.toContain("price$")
    expect(await kv.getKeys()).toContain("dir$:inner.txt")
    expect(await kv.getMeta("price")).toEqual({ size: 1 })
    expect(await kv.getItem("dir$:inner.txt")).toBe("kept")
  })

  test("a symlink and a submodule have no key", async () => {
    github.symlink("acme/site", "main", "content/link", "top")
    github.submodule("acme/site", "main", "content/vendor")
    const kv = make()
    const keys = await kv.getKeys()
    expect(keys).not.toContain("link")
    expect(keys).not.toContain("vendor")
    expect(await kv.hasItem("link")).toBe(false)
    expect(await kv.getItemRaw("link")).toBeUndefined()
    expect(keys).toContain("top")
  })

  test("getMeta gives the size from the tree and no mtime", async () => {
    const kv = make()
    expect(await kv.getMeta("post:1")).toEqual({ size: 4 })
    expect(await kv.getMeta("missing")).toEqual({})
  })
})

describe("github driver tree and contents", () => {
  test("the tree of branch:dir is the only tree fetched, and a file is read by its blob sha", async () => {
    const kv = make({ branch: "dev" })
    github.set("acme/site", "dev", "content/sub/f", "F")
    github.set("acme/site", "dev", "outside", "O")
    expect(await kv.getKeys()).toEqual(["sub:f"])
    expect(github.requests[0]!.path).toBe("/repos/acme/site/git/trees/dev%3Acontent?recursive=1")
    await kv.getItemRaw("sub:f")
    expect(github.requests[1]!.path).toMatch(/^\/repos\/acme\/site\/git\/blobs\/[0-9a-f]{40}$/)
    await make({ dir: "" }).getKeys()
    expect(github.requests[2]!.path).toBe("/repos/acme/site/git/trees/main?recursive=1")
  })

  test("the contents are those of the commit the tree came from, even after the branch moved", async () => {
    const kv = make()
    await kv.getKeys()
    github.set("acme/site", "main", "content/top", "moved on")
    github.remove("acme/site", "main", "content/post/1")
    expect(await kv.getItemRaw("top")).toEqual(new TextEncoder().encode("top"))
    expect(await kv.getItemRaw("post:1")).toEqual(new TextEncoder().encode("post"))
    expect(await kv.hasItem("post:1")).toBe(true)
  })

  test("two reads within ttl fetch the tree once, a read after it fetches again", async () => {
    setSystemTime(new Date(1_000_000))
    const kv = make({ ttl: 60 })
    await kv.getKeys()
    await kv.getItemRaw("post:1")
    await kv.hasItem("top")
    await kv.getMeta("top")
    expect(github.counts).toEqual({ trees: 1, blobs: 1 })
    setSystemTime(new Date(1_059_000))
    await kv.getKeys()
    expect(github.counts.trees).toBe(1)
    github.set("acme/site", "main", "content/new", "n")
    setSystemTime(new Date(1_060_000))
    expect(await kv.hasItem("new")).toBe(true)
    expect(github.counts.trees).toBe(2)
  })

  test("calls at once share one tree request, and a missing key costs no file request", async () => {
    const kv = make()
    await Promise.all([kv.getKeys(), kv.hasItem("top"), kv.getItem("nope"), kv.getItemRaw("post:1")])
    expect(github.counts).toEqual({ trees: 1, blobs: 1 })
  })

  test("a failed tree request is not cached", async () => {
    const kv = make()
    github.fail(1, () => new Response("bad gateway", { status: 502, statusText: "Bad Gateway" }))
    await expect(kv.getKeys()).rejects.toThrow("github GET tree of acme/site@main:content failed: 502 Bad Gateway")
    expect(await kv.hasItem("top")).toBe(true)
  })
})

describe("github driver requests", () => {
  test("requests carry User-Agent, Accept, X-GitHub-Api-Version and the token", async () => {
    const guarded = fakeGithub({ token: FAKE_GITHUB_TOKEN })
    try {
      guarded.set("acme/site", "dev/x", "content/a", "A")
      const kv = createStorage(
        githubDriver(
          { repo: "acme/site", branch: "dev/x", dir: "content", token: FAKE_GITHUB_TOKEN },
          { api: guarded.url },
        ),
      )
      expect(await kv.getItem("a")).toBeInstanceOf(Uint8Array)
      const [tree, blob] = guarded.requests
      expect(tree!.path).toBe("/repos/acme/site/git/trees/dev%2Fx%3Acontent?recursive=1")
      expect(tree!.headers).toMatchObject({
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "hamur-storage-github",
        authorization: `Bearer ${FAKE_GITHUB_TOKEN}`,
      })
      expect(blob!.headers).toMatchObject({
        accept: "application/vnd.github.raw+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "hamur-storage-github",
        authorization: `Bearer ${FAKE_GITHUB_TOKEN}`,
      })
      await make().getKeys()
      expect(github.requests[0]!.headers).not.toHaveProperty("authorization")
    } finally {
      guarded.stop()
    }
  })

  test("the branch defaults to main", async () => {
    await make({ dir: "" }).getKeys()
    expect(github.requests[0]!.path).toBe("/repos/acme/site/git/trees/main?recursive=1")
  })
})

describe("github driver errors", () => {
  test("a missing repository, branch or directory", async () => {
    const hint = ' (a private repository needs a "token")'
    await expect(make({ repo: "acme/none" }).getKeys()).rejects.toThrow(
      `HAMUR_E2183 github repository "acme/none", branch "main" or directory "content" not found${hint}`,
    )
    await expect(make({ branch: "nope", dir: "" }).getItem("a")).rejects.toThrow(
      `github repository "acme/site" or branch "nope" not found${hint}`,
    )
    await expect(make({ dir: "missing" }).getKeys()).rejects.toThrow(
      `github repository "acme/site", branch "main" or directory "missing" not found${hint}`,
    )
    const guarded = fakeGithub({ token: FAKE_GITHUB_TOKEN })
    try {
      await expect(
        createStorage(githubDriver({ repo: "acme/site", token: FAKE_GITHUB_TOKEN }, { api: guarded.url })).getKeys(),
      ).rejects.toThrow('github repository "acme/site" or branch "main" not found')
      await expect(
        createStorage(githubDriver({ repo: "acme/site", token: "wrong" }, { api: guarded.url })).getKeys(),
      ).rejects.toThrow('github rejected the token for "acme/site" (401 Unauthorized)')
    } finally {
      guarded.stop()
    }
  })

  test("a truncated tree asks for a smaller dir", async () => {
    const truncated = fakeGithub({ truncate: true })
    try {
      truncated.set("acme/site", "main", "docs/a", "A")
      const make = (dir?: string) =>
        createStorage(githubDriver({ repo: "acme/site", dir }, { api: truncated.url })).getKeys()
      await expect(make()).rejects.toThrow(
        'HAMUR_E2184 github tree of "acme/site" at "main" is truncated by the API (over 100000 entries or 7 MB); set "dir" to a smaller directory of the repository',
      )
      await expect(make("docs")).rejects.toThrow(
        'HAMUR_E2184 github tree of "acme/site" at "main:docs" is truncated by the API (over 100000 entries or 7 MB); set "dir" to a smaller directory',
      )
    } finally {
      truncated.stop()
    }
  })

  test("a rate limit, primary or secondary, names when to try again and never the token", async () => {
    const limited =
      (headers: Record<string, string>, status = 403, message = "API rate limit exceeded") =>
      () =>
        new Response(JSON.stringify({ message }), { status, headers })
    const reset = String(Math.floor(Date.UTC(2026, 10, 3, 12) / 1000))
    github.fail(1, limited({ "x-ratelimit-remaining": "0", "x-ratelimit-reset": reset }))
    await expect(make().getKeys()).rejects.toThrow(
      'github rate limit exceeded: resets at 2026-11-03T12:00:00.000Z; set "token" for a higher limit',
    )
    github.fail(1, limited({ "retry-after": "30" }, 429))
    await expect(make({ token: "secret-token" }).getKeys()).rejects.toThrow(
      new Error("github rate limit exceeded: retry after 30 s"),
    )
    github.fail(1, limited({}, 429))
    await expect(make().getKeys()).rejects.toThrow(
      new Error('github rate limit exceeded; set "token" for a higher limit'),
    )
    github.fail(
      1,
      limited(
        { "x-ratelimit-remaining": "4999" },
        403,
        "You have exceeded a secondary rate limit. Please wait a few minutes.",
      ),
    )
    await expect(make().getKeys()).rejects.toThrow(
      new Error('github rate limit exceeded; set "token" for a higher limit'),
    )
    github.fail(1, limited({ "x-ratelimit-remaining": "4999" }, 403, "Resource not accessible"))
    await expect(make().getKeys()).rejects.toThrow("github GET tree of acme/site@main:content failed: 403")
  })

  test("a blob request that is rate limited fails the read", async () => {
    const kv = make()
    await kv.getKeys()
    github.fail(1, () => new Response("{}", { status: 403, headers: { "x-ratelimit-remaining": "0" } }))
    await expect(kv.getItem("top")).rejects.toThrow("github rate limit exceeded")
  })

  test("options are checked", () => {
    for (const repo of [undefined, "", "acme", "a/b/c", "a b/c"])
      expect(() => githubDriver({ repo } as never)).toThrow('The github storage driver needs "repo" as "owner/name"')
    expect(() => githubDriver({} as never)).toThrow(DiagnosticError)
    expect(() => githubDriver({ repo: "a/b", ttl: -1 })).toThrow('"ttl" must be a number of seconds')
    expect(() => githubDriver({ repo: "a/b", ttl: "5" as never })).toThrow(DiagnosticError)
    expect(() => githubDriver({ repo: "a/b", branch: "" })).toThrow('"branch" must be a non-empty string')
  })
})

describe("github driver writes", () => {
  test("every write throws TypeError: github driver is read-only, and reads still work", async () => {
    const kv = make()
    const refused = new TypeError("github driver is read-only")
    await expect(kv.setItem("b", 2)).rejects.toThrow(refused)
    await expect(kv.setItem("b", 2, { ttl: 5 })).rejects.toThrow(refused)
    await expect(kv.setItemRaw("b", new Uint8Array(1))).rejects.toThrow(refused)
    await expect(kv.setItems([{ key: "b", value: 2 }])).rejects.toThrow(refused)
    await expect(kv.removeItem("top")).rejects.toThrow(refused)
    await expect(kv.clear()).rejects.toThrow(refused)
    await expect(kv.clear("top")).rejects.toThrow(refused)
    await expect(kv.increment("n")).rejects.toThrow(refused)
    await expect(kv.setMeta("top", { a: 1 })).rejects.toThrow(refused)
    expect(await kv.hasItem("top")).toBe(true)
    expect(await kv.hasItem("b")).toBe(false)
  })
})
