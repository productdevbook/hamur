import { afterEach, expect, test } from "bun:test"
import { mkdtemp, readdir, rm, stat } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { answer, loadServer } from "./prerender-server.ts"

const MIB = 1024 * 1024

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

test("a body that is no text goes to disk as it comes: of 300 MB, at most a few chunks are read before they are written", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-prerender-body-"))
  dirs.push(dir)
  const size = 300
  const onDisk = async () => {
    const [name] = await readdir(dir)
    return name === undefined ? 0 : (await stat(join(dir, name))).size
  }
  let sent = 0
  let ahead = 0
  const body = new ReadableStream<Uint8Array>(
    {
      async pull(controller) {
        if (sent === size) return controller.close()
        ahead = Math.max(ahead, sent * MIB - (await onDisk()))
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

test("two servers loaded at once each answer with their own app", async () => {
  const root = await mkdtemp(join(tmpdir(), "hamur-prerender-load-"))
  dirs.push(root)
  const load = async (name: string, wait: number) => {
    const entry = join(root, name, "index.mjs")
    await Bun.write(
      entry,
      `import { prerenderEntry } from ${JSON.stringify(join(import.meta.dir, "../shared/prerender.ts"))};
prerenderEntry({ fetch: async () => new Response(${JSON.stringify(name)}) });
await Bun.sleep(${wait});
`,
    )
    const fetch = await loadServer({ entry, base: "", sharedData: false })
    return (await fetch(new Request("http://localhost/"))).text()
  }
  expect(await Promise.all([load("first", 50), load("second", 0)])).toEqual(["first", "second"])
})
