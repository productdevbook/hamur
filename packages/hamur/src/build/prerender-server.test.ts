import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { answer } from "./prerender-server.ts"

const MIB = 1024 * 1024

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

test("a body that is no text goes to disk as it comes: 300 MB are never held", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-prerender-body-"))
  dirs.push(dir)
  const size = 300
  const onDisk = async () => {
    const [name] = await readdir(dir)
    return name === undefined ? 0 : (await stat(join(dir, name))).size
  }
  let sent = 0
  let ahead = 0
  let peak = 0
  const start = process.memoryUsage().rss
  const body = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        if (sent === size) return controller.close()
        ahead = Math.max(ahead, sent * MIB - (await onDisk()))
        peak = Math.max(peak, process.memoryUsage().rss - start)
        controller.enqueue(new Uint8Array(MIB).fill(sent++ % 251))
      },
    },
    { highWaterMark: 1 },
  )
  const fetch = async () => new Response(body, { headers: { "content-type": "video/mp4" } })
  const { body: held, file } = await answer(fetch, "", { path: "/a.mp4", accept: "text/html", bodyDir: dir })
  expect(held).toBe("")
  expect(await onDisk()).toBe(size * MIB)
  expect(
    await Bun.file(file!)
      .slice(299 * MIB, 299 * MIB + 2)
      .bytes(),
  ).toEqual(new Uint8Array([48, 48]))
  expect(ahead).toBeLessThanOrEqual(8 * MIB)
  expect(peak).toBeLessThan(200 * MIB)
})

test("text is read whole, and so is any body no directory is given for", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-prerender-body-"))
  dirs.push(dir)
  const ask = (type: string, bodyDir?: string) =>
    answer(async () => new Response("abc", { headers: { "content-type": type } }), "", {
      path: "/a",
      accept: "text/html",
      ...(bodyDir === undefined ? {} : { bodyDir }),
    })
  expect((await ask("text/html", dir)).body).toBe("abc")
  expect((await ask("image/png")).body).toEqual(new TextEncoder().encode("abc"))
  expect(await readdir(dir)).toEqual([])
})
