import { describe, expect, test } from "bun:test"
import type { HamurEvent } from "hamur/server"
import type { BlobStore } from "../types.ts"

export interface SuiteOptions {
  /** A store on a fresh base. */
  make(): Promise<BlobStore>
  /** The sizes of the parts written since the last call, on drivers that write in parts. */
  parts?(): number[]
}

const MiB = 1024 * 1024

const eventOf = (path: string, headers: Record<string, string> = {}, method = "GET") =>
  ({ request: new Request(`http://x/${path}`, { method, headers }) }) as HamurEvent

function chunked(size: number, chunk = 64 * 1024): ReadableStream<Uint8Array> {
  let sent = 0
  return new ReadableStream({
    pull(controller) {
      if (sent >= size) return controller.close()
      const length = Math.min(chunk, size - sent)
      const bytes = new Uint8Array(length)
      for (let at = 0; at < length; at++) bytes[at] = (sent + at) % 251
      sent += length
      controller.enqueue(bytes)
    },
  })
}

/** Put, get, head, list with `cursor` and `folded`, delete and serve, the same on every driver. */
export function blobSuite(name: string, options: SuiteOptions): void {
  describe(`${name} blob driver`, () => {
    test("put returns the stored object; get and head read it back; a missing pathname is undefined", async () => {
      const blob = await options.make()
      const put = await blob.put("/docs/a.txt", "hello world", { customMetadata: { author: "ada", "x-y-z": "1 2" } })
      expect(put).toMatchObject({
        pathname: "docs/a.txt",
        contentType: "text/plain; charset=utf-8",
        size: 11,
        customMetadata: { author: "ada", "x-y-z": "1 2" },
      })
      expect(put.etag).toMatch(/^"[^"]+"$/)
      expect(put.uploadedAt).toBeInstanceOf(Date)
      expect(Math.abs(put.uploadedAt.getTime() - Date.now())).toBeLessThan(5000)
      const head = await blob.head("docs/a.txt")
      expect(head).toEqual({ ...put, uploadedAt: head!.uploadedAt })
      const got = await blob.get("docs/a.txt")
      expect(got).toBeInstanceOf(Blob)
      expect(await got!.text()).toBe("hello world")
      expect(got!.type).toBe("text/plain; charset=utf-8")
      expect(await blob.head("docs/none.txt")).toBeUndefined()
      expect(await blob.get("docs/none.txt")).toBeUndefined()
    })

    test("every body kind is stored; the type comes from the option, then the Blob, then the extension", async () => {
      const blob = await options.make()
      const bytes = new Uint8Array([1, 2, 3])
      expect((await blob.put("b/raw", bytes)).contentType).toBe("application/octet-stream")
      expect((await blob.put("b/buffer.png", bytes.slice().buffer)).contentType).toBe("image/png")
      expect((await blob.put("b/typed.bin", new Blob(["x"], { type: "image/webp" }))).contentType).toBe("image/webp")
      expect((await blob.put("b/given.png", "x", { contentType: "text/csv" })).contentType).toBe("text/csv")
      expect(await (await blob.get("b/stream.txt"))?.text()).toBeUndefined()
      await blob.put("b/stream.txt", new Blob(["streamed body"]).stream())
      expect(await (await blob.get("b/stream.txt"))!.text()).toBe("streamed body")
      expect(new Uint8Array(await (await blob.get("b/buffer.png"))!.arrayBuffer())).toEqual(bytes)
      await blob.put("b/raw", "replaced")
      expect(await (await blob.get("b/raw"))!.text()).toBe("replaced")
      expect((await blob.head("b/raw"))!.size).toBe(8)
    })

    test("addRandomSuffix puts -<8 base36> before the extension", async () => {
      const blob = await options.make()
      const { pathname } = await blob.put("a/photo.jpg", "x", { addRandomSuffix: true })
      expect(pathname).toMatch(/^a\/photo-[0-9a-z]{8}\.jpg$/)
      expect(await blob.head(pathname)).toBeDefined()
      expect((await blob.put("a/plain", "x", { addRandomSuffix: true })).pathname).toMatch(/^a\/plain-[0-9a-z]{8}$/)
    })

    test("a pathname with an empty segment, . or .., a backslash or NUL is refused", async () => {
      const blob = await options.make()
      for (const pathname of ["a/../b", "a//b", "./a", "a/.", "", "/", "a\\b", "a\0b", "a/"]) {
        await expect(blob.put(pathname, "x")).rejects.toThrow(
          new TypeError(`Invalid blob pathname ${JSON.stringify(pathname)}`),
        )
      }
      await expect(blob.get("../etc/passwd")).rejects.toThrow('Invalid blob pathname "../etc/passwd"')
      await expect(blob.put("x".repeat(1025), "x")).rejects.toThrow(TypeError)
      await expect(blob.put("a/\ud800.txt", "x")).rejects.toThrow(
        new TypeError('Invalid blob pathname "a/\\ud800.txt"'),
      )
    })

    test("customMetadata: a-z, 0-9 and - keys, printable ASCII values without edge spaces, 2048 bytes in all", async () => {
      const blob = await options.make()
      await expect(blob.put("a", "x", { customMetadata: { Author: "x" } })).rejects.toThrow(
        'Invalid customMetadata key "Author": use a-z, 0-9 and "-"',
      )
      for (const value of [" a", "a ", "ü", "a\nb"]) {
        await expect(blob.put("a", "x", { customMetadata: { k: value } })).rejects.toThrow(
          'Invalid customMetadata value for "k": use printable ASCII with no leading or trailing space',
        )
      }
      await expect(
        blob.put("a", "x", { customMetadata: { a: "x".repeat(1024), b: "y".repeat(1023) } }),
      ).rejects.toThrow("customMetadata is 2049 bytes; keys and values together may hold at most 2048 (S3's limit)")
      const stored = await blob.put("a", "x", { customMetadata: { a: "x".repeat(1024), b: "y".repeat(1021), c: "" } })
      expect((await blob.head("a"))!.customMetadata).toEqual(stored.customMetadata)
    })

    test("a content type is one type/subtype with parameters, stored canonical; a list or garbage is refused", async () => {
      const blob = await options.make()
      for (const type of [
        "image/png, text/html",
        "text/html,",
        "image/png;",
        "png",
        "image/png; a",
        "text/html\nx",
        'image/png; a="b,c"',
      ]) {
        await expect(blob.put("t/a", "x", { contentType: type })).rejects.toThrow(
          `HAMUR_E5219 Invalid blob content type ${JSON.stringify(type)}: use one type/subtype with optional ; parameters; see `,
        )
      }
      await expect(blob.put("t/b.png", new Blob(["x"], { type: "image/png, text/html" }))).rejects.toThrow(
        'HAMUR_E5219 Invalid blob content type "image/png, text/html"',
      )
      expect((await blob.put("t/c", "x", { contentType: 'Text/HTML ; Charset=UTF-8; q="a b"' })).contentType).toBe(
        'text/html; charset=UTF-8; q="a b"',
      )
      expect((await blob.head("t/c"))!.contentType).toBe('text/html; charset=UTF-8; q="a b"')
    })

    test("a pathname is stored as written: spaces, %, + and non-ASCII characters, a file beside a folder of its name", async () => {
      const blob = await options.make()
      const names = ["sp ace/ü.txt", "100%/a+b", "a", "a/b"]
      for (const name of names) await blob.put(name, name)
      for (const name of names) expect(await (await blob.get(name))!.text()).toBe(name)
      expect((await blob.list()).blobs.map((item) => item.pathname)).toEqual([...names].sort())
    })

    test("list pages in pathname order with limit and cursor; prefix narrows it; folded gives folders", async () => {
      const blob = await options.make()
      for (const name of ["p/a.txt", "p/b.txt", "p/c/1.txt", "p/c/2.txt", "p/d.txt", "q.txt"])
        await blob.put(name, name)
      const seen: string[] = []
      let cursor: string | undefined
      let pages = 0
      do {
        const page = await blob.list({ prefix: "p/", limit: 2, ...(cursor ? { cursor } : {}) })
        expect(page.blobs.length).toBeLessThanOrEqual(2)
        expect(page.hasMore).toBe(page.cursor !== undefined)
        expect(page.folders).toBeUndefined()
        seen.push(...page.blobs.map((item) => item.pathname))
        cursor = page.cursor
        pages++
      } while (cursor)
      expect(seen).toEqual(["p/a.txt", "p/b.txt", "p/c/1.txt", "p/c/2.txt", "p/d.txt"])
      expect(pages).toBe(3)
      const all = await blob.list()
      expect(all).toMatchObject({ hasMore: false })
      const head = (await blob.head("p/a.txt"))!
      expect(all.blobs[0]).toEqual({ pathname: "p/a.txt", size: 7, etag: head.etag, uploadedAt: head.uploadedAt })
      const folded: { blobs: string[]; folders: string[] } = { blobs: [], folders: [] }
      cursor = undefined
      do {
        const page = await blob.list({ prefix: "p/", folded: true, limit: 2, ...(cursor ? { cursor } : {}) })
        folded.blobs.push(...page.blobs.map((item) => item.pathname))
        folded.folders.push(...page.folders!)
        cursor = page.cursor
      } while (cursor)
      expect(folded).toEqual({ blobs: ["p/a.txt", "p/b.txt", "p/d.txt"], folders: ["p/c/"] })
      expect(await blob.list({ folded: true })).toMatchObject({ folders: ["p/"], hasMore: false })
      expect((await blob.list({ folded: true })).blobs.map((item) => item.pathname)).toEqual(["q.txt"])
      await expect(blob.list({ limit: 0 })).rejects.toThrow("blob list limit must be an integer from 1 to 1000 (got 0)")
    })

    test("delete removes one or several pathnames; a missing one does nothing", async () => {
      const blob = await options.make()
      for (const name of ["d/1", "d/2", "d/3"]) await blob.put(name, name)
      await blob.delete("d/1")
      await blob.delete(["d/2", "d/none"])
      expect(await blob.head("d/1")).toBeUndefined()
      expect(await blob.head("d/2")).toBeUndefined()
      expect((await blob.list({ prefix: "d/" })).blobs.map((item) => item.pathname)).toEqual(["d/3"])
    })

    test("serve answers the bytes with type, length, etag and last-modified; 304, 206, 416 and HEAD; 404 for a missing blob", async () => {
      const blob = await options.make()
      const stored = await blob.put("s/digits.txt", "0123456789abcdefghij")
      const full = await blob.serve(eventOf("s"), "s/digits.txt")
      expect(full.status).toBe(200)
      expect(Object.fromEntries(full.headers)).toMatchObject({
        "content-type": "text/plain; charset=utf-8",
        "content-length": "20",
        etag: stored.etag,
        "last-modified": (await blob.head("s/digits.txt"))!.uploadedAt.toUTCString(),
        "accept-ranges": "bytes",
        "cache-control": "private, no-cache",
        "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        "x-content-type-options": "nosniff",
      })
      expect(await full.text()).toBe("0123456789abcdefghij")

      const cached = await blob.serve(eventOf("s", { "if-none-match": stored.etag }), "s/digits.txt")
      expect(cached.status).toBe(304)
      expect(cached.headers.get("etag")).toBe(stored.etag)
      expect(await cached.text()).toBe("")
      const since = await blob.serve(
        eventOf("s", { "if-modified-since": new Date(Date.now() + 60_000).toUTCString() }),
        "s/digits.txt",
      )
      expect(since.status).toBe(304)
      const stale = await blob.serve(
        eventOf("s", { "if-none-match": '"other"', "if-modified-since": new Date(Date.now() + 60_000).toUTCString() }),
        "s/digits.txt",
      )
      expect(stale.status).toBe(200)
      await stale.body?.cancel()

      const range = await blob.serve(eventOf("s", { range: "bytes=0-9" }), "s/digits.txt")
      expect(range.status).toBe(206)
      expect(range.headers.get("content-range")).toBe("bytes 0-9/20")
      expect(range.headers.get("content-length")).toBe("10")
      const bytes = new Uint8Array(await range.arrayBuffer())
      expect(bytes.length).toBe(10)
      expect(new TextDecoder().decode(bytes)).toBe("0123456789")
      const suffix = await blob.serve(eventOf("s", { range: "bytes=-5" }), "s/digits.txt")
      expect([suffix.status, await suffix.text()]).toEqual([206, "fghij"])
      const several = await blob.serve(eventOf("s", { range: "bytes=0-1,4-5" }), "s/digits.txt")
      expect([several.status, await several.text()]).toEqual([200, "0123456789abcdefghij"])

      const unsatisfiable = await blob.serve(eventOf("s", { range: "bytes=20-" }), "s/digits.txt")
      expect(unsatisfiable.status).toBe(416)
      expect(unsatisfiable.headers.get("content-range")).toBe("bytes */20")

      const head = await blob.serve(eventOf("s", {}, "HEAD"), "s/digits.txt")
      expect([head.status, head.headers.get("content-length"), await head.text()]).toEqual([200, "20", ""])
      for (const range of ["bytes=0-9", "bytes=20-"]) {
        const whole = await blob.serve(eventOf("s", { range }, "HEAD"), "s/digits.txt")
        expect(whole.headers.has("content-range"), range).toBe(false)
        expect([whole.status, whole.headers.get("content-length")], range).toEqual([200, "20"])
      }

      const missing = await blob.serve(eventOf("s"), "s/none.txt").catch((error: unknown) => error)
      expect(missing).toMatchObject({ status: 404, message: "Blob not found" })

      const public_ = await blob.serve(eventOf("s"), "s/digits.txt", { cacheControl: "public, max-age=60" })
      expect(public_.headers.get("cache-control")).toBe("public, max-age=60")
      await public_.body?.cancel()
    })

    test("serve sandboxes every type with a CSP and nosniff: HTML, SVG, +xml, XSL and images alike", async () => {
      const blob = await options.make()
      await blob.put("x/logo.svg", '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>')
      await blob.put("x/page.html", "<script>alert(1)</script>")
      await blob.put("x/feed", "<a/>", { contentType: "application/rss+xml" })
      await blob.put("x/style", "<a/>", { contentType: "text/xsl" })
      await blob.put("x/pic.png", new Uint8Array([137, 80]))
      for (const name of ["x/logo.svg", "x/page.html", "x/feed", "x/style", "x/pic.png"]) {
        const response = await blob.serve(eventOf("x"), name)
        expect(response.headers.get("content-security-policy")).toBe(
          "default-src 'none'; style-src 'unsafe-inline'; sandbox",
        )
        expect(response.headers.get("x-content-type-options")).toBe("nosniff")
        await response.body?.cancel()
      }
    })

    test("concurrent puts to one pathname leave one whole version; a reader during puts gets bytes that match its headers, or a 503", async () => {
      const blob = await options.make()
      const versions = Array.from({ length: 8 }, (_, at) => String(at).repeat(1000 * (at + 1)))
      await blob.put("race.txt", versions[0]!)
      let reading = true
      const reads = (async () => {
        let count = 0
        while (reading || count < 5) {
          const response = await blob.serve(eventOf("r"), "race.txt").catch((error: { status?: number }) => {
            if (error.status !== 503) throw error
          })
          count++
          if (!response) continue
          const text = await response.text()
          expect(text.length).toBe(Number(response.headers.get("content-length")))
          expect(versions).toContain(text)
        }
        return count
      })()
      await Promise.all(versions.map((version) => blob.put("race.txt", version)))
      reading = false
      expect(await reads).toBeGreaterThanOrEqual(5)
      const head = (await blob.head("race.txt"))!
      const text = await (await blob.get("race.txt"))!.text()
      expect(versions).toContain(text)
      expect(head.size).toBe(text.length)
      const again = await blob.serve(eventOf("r", { "if-none-match": head.etag }), "race.txt")
      expect(again.status).toBe(304)
    })

    test("a 25 MB stream of unknown length is stored whole and read back in ranges", async () => {
      const blob = await options.make()
      options.parts?.()
      const size = 25 * MiB
      const stored = await blob.put("big/file.bin", chunked(size))
      expect(stored.size).toBe(size)
      if (options.parts) expect(options.parts()).toEqual([10 * MiB, 10 * MiB, 5 * MiB])
      const tail = await blob.serve(eventOf("big", { range: `bytes=${size - 4}-` }), "big/file.bin")
      expect(tail.status).toBe(206)
      expect([...new Uint8Array(await tail.arrayBuffer())]).toEqual([0, 1, 2, 3].map((at) => (size - 4 + at) % 251))
      const whole = await blob.serve(eventOf("big"), "big/file.bin")
      let read = 0
      for await (const chunk of whole.body!) read += chunk.length
      expect(read).toBe(size)
    }, 60_000)
  })
}
