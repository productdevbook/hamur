import { afterAll, expect, test } from "bun:test"
import { link, mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { deflateSync } from "node:zlib"
import type { DevPublicAsset } from "hamur/kit"
import { assetsAnswer, assetType, MAX_UPLOAD_BYTES, nameProblem, uploadAsset, type AssetRow } from "./assets.ts"

const roots: string[] = []
afterAll(async () => {
  for (const root of roots) await rm(root, { recursive: true, force: true })
})

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff
  for (const byte of bytes) c = CRC_TABLE[(c ^ byte) & 0xff]! ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const body = new Uint8Array([...new TextEncoder().encode(type), ...data])
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  out.set(body, 4)
  view.setUint32(8 + data.length, crc32(body))
  return out
}

/** A valid RGB PNG of `width` × `height` black pixels. */
function png(width: number, height: number): Uint8Array<ArrayBuffer> {
  const header = new Uint8Array(13)
  const view = new DataView(header.buffer)
  view.setUint32(0, width)
  view.setUint32(4, height)
  header.set([8, 2, 0, 0, 0], 8)
  const raw = new Uint8Array(height * (1 + width * 3))
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", new Uint8Array(deflateSync(raw))),
    chunk("IEND", new Uint8Array()),
  ]
  return new Uint8Array(parts.flatMap((part) => [...part]))
}

async function app(): Promise<{ root: string; publicDir: string }> {
  const root = await mkdtemp(join(tmpdir(), "hamur-devtools-assets-"))
  roots.push(root)
  const publicDir = join(root, "public")
  await mkdir(join(publicDir, "fonts"), { recursive: true })
  await writeFile(join(publicDir, "logo.png"), png(3, 2))
  await writeFile(join(publicDir, "fonts/a.woff2"), new Uint8Array([1, 2, 3]))
  await writeFile(join(publicDir, "notes.txt"), "hello")
  await mkdir(join(root, "extra"))
  await writeFile(join(root, "extra/data.bin"), new Uint8Array(10))
  return { root, publicDir }
}

const listing = (root: string): DevPublicAsset[] => [
  { path: "/_static/data.bin", source: "dir", file: join(root, "extra/data.bin"), module: "@acme/files" },
  { path: "/emitted.png", source: "emitted", bytes: png(5, 4) },
  { path: "/fonts/a.woff2", source: "public", file: join(root, "public/fonts/a.woff2") },
  { path: "/logo.png", source: "public", file: join(root, "public/logo.png") },
  { path: "/notes.txt", source: "public", file: join(root, "public/notes.txt") },
]

test("the listing gives each public file its URL below the base, root-relative file, size, type, and image dimensions read with Bun.Image", async () => {
  const { root } = await app()
  expect(await assetsAnswer(root, "/base/", listing(root))).toEqual([
    { url: "/base/_static/data.bin", file: "extra/data.bin", bytes: 10, type: "other", module: "@acme/files" },
    {
      url: "/base/emitted.png",
      bytes: png(5, 4).length,
      type: "image",
      width: 5,
      height: 4,
      module: "emitPublicAsset",
    },
    { url: "/base/fonts/a.woff2", file: "public/fonts/a.woff2", bytes: 3, type: "font" },
    { url: "/base/logo.png", file: "public/logo.png", bytes: png(3, 2).length, type: "image", width: 3, height: 2 },
    { url: "/base/notes.txt", file: "public/notes.txt", bytes: 5, type: "text" },
  ])
})

test("an image that does not decode is listed without dimensions, and a file gone since the listing is left out", async () => {
  const { root, publicDir } = await app()
  await writeFile(join(publicDir, "broken.png"), "not a png")
  const rows = await assetsAnswer(root, "/", [
    { path: "/broken.png", source: "public", file: join(publicDir, "broken.png") },
    { path: "/gone.png", source: "public", file: join(publicDir, "gone.png") },
  ])
  expect(rows).toEqual([{ url: "/broken.png", file: "public/broken.png", bytes: 9, type: "image" }])
  expect(assetType("/a.SVG")).toBe("image")
  expect(assetType("/a.otf")).toBe("font")
  expect(assetType("/a.webmanifest")).toBe("text")
  expect(assetType("/a")).toBe("other")
})

const options = (root: string, publicDir: string) => ({
  rootDir: root,
  publicDir,
  baseURL: "/",
  rows: async (): Promise<AssetRow[]> => assetsAnswer(root, "/", listing(root)),
})

function post(name: string, bytes: BlobPart, query = "", headers: Record<string, string> = {}): Request {
  const form = new FormData()
  form.append("file", new File([bytes], name))
  return new Request(`http://localhost:3000/_hamur/devtools/api/assets${query}`, {
    method: "POST",
    body: form,
    headers,
  })
}

test("an upload writes public/<name> and answers its row; the same name again is 409 until overwrite=1", async () => {
  const { root, publicDir } = await app()
  const first = await uploadAsset(post("a.png", png(7, 6)), options(root, publicDir))
  expect(first.status).toBe(201)
  expect(await first.json()).toEqual({
    url: "/a.png",
    file: "public/a.png",
    bytes: png(7, 6).length,
    type: "image",
    width: 7,
    height: 6,
  })
  expect(new Uint8Array(await readFile(join(publicDir, "a.png")))).toEqual(png(7, 6))

  const again = await uploadAsset(post("a.png", "other"), options(root, publicDir))
  expect(again.status).toBe(409)
  expect(await again.json()).toEqual({ error: "public/a.png exists; send overwrite=1 to replace it" })
  expect(new Uint8Array(await readFile(join(publicDir, "a.png")))).toEqual(png(7, 6))

  const replaced = await uploadAsset(post("a.png", "other", "?overwrite=1"), options(root, publicDir))
  expect(replaced.status).toBe(200)
  expect(await readFile(join(publicDir, "a.png"), "utf8")).toBe("other")
})

test("a missing public/ is made, and a URL a module asset holds is 409", async () => {
  const { root, publicDir } = await app()
  await rm(publicDir, { recursive: true })
  expect((await uploadAsset(post("new.txt", "x"), options(root, publicDir))).status).toBe(201)
  const held = await uploadAsset(post("emitted.png", "x"), options(root, publicDir))
  expect(held.status).toBe(409)
  expect(await held.json()).toEqual({ error: "/emitted.png comes from emitPublicAsset; module assets are read-only" })
})

test("a symlink in public/ is not written through", async () => {
  const { root, publicDir } = await app()
  await writeFile(join(root, "secret.txt"), "keep")
  await symlink(join(root, "secret.txt"), join(publicDir, "link.txt"))
  const answer = await uploadAsset(post("link.txt", "overwritten", "?overwrite=1"), options(root, publicDir))
  expect(answer.status).toBe(409)
  expect(await answer.json()).toEqual({ error: "public/link.txt is not a regular file" })
  expect(await readFile(join(root, "secret.txt"), "utf8")).toBe("keep")
})

test("a name with .. or a slash is 400, and so are a backslash, NUL, a leading dot and an empty name", async () => {
  const { root, publicDir } = await app()
  const answer = await uploadAsset(post("..png", "x"), options(root, publicDir))
  expect(answer.status).toBe(400)
  expect(await answer.json()).toEqual({ error: "A file name may not hold .. or a slash" })
  for (const name of ["../a.png", "a/b.png", "a\\b.png", "x..y"])
    expect(nameProblem(name)).toBe("A file name may not hold .. or a slash")
  expect(nameProblem("a\u0000.png")).toBe("A file name may not hold a control character")
  expect(nameProblem(".env")).toBe("A file name may not start with a dot")
  expect(nameProblem("")).toBe("The file part has no name")
  expect(nameProblem("a.png")).toBeUndefined()
})

test("a body that is not multipart with one file part is 400", async () => {
  const { root, publicDir } = await app()
  const plain = await uploadAsset(
    new Request("http://localhost/x", { method: "POST", body: "x", headers: { "content-type": "text/plain" } }),
    options(root, publicDir),
  )
  expect(plain.status).toBe(400)
  expect(await plain.json()).toEqual({ error: "The body must be multipart/form-data with one file part" })
  const form = new FormData()
  form.append("file", "not a file")
  expect(
    (await uploadAsset(new Request("http://localhost/x", { method: "POST", body: form }), options(root, publicDir)))
      .status,
  ).toBe(400)
})

test("a Content-Length over 50 MB is 413 before the body is read", async () => {
  const { root, publicDir } = await app()
  let cancelled = false
  const body = new ReadableStream<Uint8Array>({
    pull: (controller) => controller.enqueue(new Uint8Array(1024)),
    cancel: () => void (cancelled = true),
  })
  const headers: Record<string, string> = {
    "content-type": "multipart/form-data; boundary=x",
    "content-length": String(MAX_UPLOAD_BYTES + 1024 * 1024),
  }
  const answer = await uploadAsset(
    new Request("http://localhost/x", { method: "POST", body, headers }),
    options(root, publicDir),
  )
  expect(answer.status).toBe(413)
  expect(await answer.json()).toEqual({ error: "File is over 50 MB" })
  expect(cancelled).toBe(false)
})

test("a body over 50 MB with no Content-Length is cut off while it streams, answers 413 and writes nothing", async () => {
  const { root, publicDir } = await app()
  const megabyte = new Uint8Array(1024 * 1024)
  let sent = 0
  let cancelled = false
  const head = new TextEncoder().encode(
    '--x\r\ncontent-disposition: form-data; name="file"; filename="big.bin"\r\ncontent-type: application/octet-stream\r\n\r\n',
  )
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (sent === 0) controller.enqueue(head)
      if (sent++ < 80) controller.enqueue(megabyte)
      else controller.close()
    },
    cancel: () => void (cancelled = true),
  })
  const answer = await uploadAsset(
    new Request("http://localhost/x", {
      method: "POST",
      body,
      headers: { "content-type": "multipart/form-data; boundary=x" },
    }),
    options(root, publicDir),
  )
  expect(answer.status).toBe(413)
  expect(await answer.json()).toEqual({ error: "File is over 50 MB" })
  expect(cancelled).toBe(true)
  expect(sent).toBeLessThan(80)
  expect(await Bun.file(join(publicDir, "big.bin")).exists()).toBe(false)
  expect((await readdir(publicDir)).filter((name) => name.startsWith(".hamur-upload-"))).toEqual([])
})

const leftovers = async (publicDir: string): Promise<string[]> =>
  (await readdir(publicDir)).filter((name) => name.startsWith(".hamur-upload-"))

test("an overwrite replaces the file whole instead of writing through it, and leaves no temp file", async () => {
  const { root, publicDir } = await app()
  await writeFile(join(publicDir, "a.txt"), "original")
  await link(join(publicDir, "a.txt"), join(root, "hard.txt"))
  const replaced = await uploadAsset(post("a.txt", "new", "?overwrite=1"), options(root, publicDir))
  expect(replaced.status).toBe(200)
  expect(await readFile(join(publicDir, "a.txt"), "utf8")).toBe("new")
  expect(await readFile(join(root, "hard.txt"), "utf8")).toBe("original")
  expect(await leftovers(publicDir)).toEqual([])
})

test("no temp file stays behind after a 409 or a 413", async () => {
  const { root, publicDir } = await app()
  expect((await uploadAsset(post("notes.txt", "x"), options(root, publicDir))).status).toBe(409)
  const megabyte = new Uint8Array(1024 * 1024)
  let sent = 0
  const head = new TextEncoder().encode(
    '--x\r\ncontent-disposition: form-data; name="file"; filename="big.bin"\r\n\r\n',
  )
  const body = new ReadableStream<Uint8Array>({
    pull: (controller) =>
      sent++ === 0 ? controller.enqueue(head) : sent < 80 ? controller.enqueue(megabyte) : controller.close(),
  })
  const huge = await uploadAsset(
    new Request("http://localhost/x", {
      method: "POST",
      body,
      headers: { "content-type": "multipart/form-data; boundary=x" },
    }),
    options(root, publicDir),
  )
  expect(huge.status).toBe(413)
  expect(await leftovers(publicDir)).toEqual([])
  expect(await readFile(join(publicDir, "notes.txt"), "utf8")).toBe("hello")
})

test("a name that differs from a module asset's only in case or Unicode form is 409", async () => {
  const { root, publicDir } = await app()
  const upper = await uploadAsset(post("Emitted.PNG", "x"), options(root, publicDir))
  expect(upper.status).toBe(409)
  expect(await upper.json()).toEqual({ error: "/Emitted.PNG comes from emitPublicAsset; module assets are read-only" })
  const rows = async (): Promise<AssetRow[]> => [
    { url: "/caf\u00e9.txt", bytes: 1, type: "text", module: "@acme/files" },
  ]
  const decomposed = await uploadAsset(post("cafe\u0301.txt", "x"), { rootDir: root, publicDir, baseURL: "/", rows })
  expect(decomposed.status).toBe(409)
  expect(await Bun.file(join(publicDir, "Emitted.PNG")).exists()).toBe(false)
  expect(await leftovers(publicDir)).toEqual([])
})
