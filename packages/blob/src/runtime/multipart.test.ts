import { afterAll, describe, expect, setSystemTime, test } from "bun:test"
import { diagnostic } from "hamur/server/internal"
import { mkdtemp, readdir, rm, utimes, mkdir } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createError, isHamurError } from "hamur/server"
import { createEvent } from "../../../hamur/src/server/event.ts"
import { fakeS3 } from "../../../../tests/utils/fake-s3.ts"
import { useMultipartUpload } from "../client/index.ts"
import { openFsDriver } from "../drivers/fs.ts"
import { openS3Driver } from "../drivers/s3.ts"
import type { BlobDriver } from "../types.ts"
import { createMultipartUpload, type MultipartUploadOptions } from "./multipart.ts"
import { createBlobStore } from "./store.ts"

const MiB = 1024 * 1024
const s3 = fakeS3({ pageSize: 1000 })
const dirs: string[] = []
const servers: { stop(force?: boolean): unknown }[] = []
afterAll(async () => {
  s3.stop()
  for (const server of servers) server.stop(true)
  await Promise.all(dirs.map((dir) => rm(dir, { recursive: true, force: true })))
})

let mount = 0
const s3Driver = (): BlobDriver =>
  openS3Driver(
    {
      driver: "s3",
      bucket: "test",
      endpoint: s3.endpoint,
      accessKeyId: "k",
      secretAccessKey: "s",
      base: `m${++mount}/`,
    },
    (_, value) => value as string | undefined,
  )

async function fsDriver(): Promise<{ driver: BlobDriver; base: string }> {
  const base = await mkdtemp(join(tmpdir(), "hamur-blob-multipart-"))
  dirs.push(base)
  return { driver: openFsDriver({ driver: "fs", base }, () => undefined), base }
}

const SECRET = "s".repeat(32)
const secret = SECRET
const eventOf = (request: Request) => createEvent(request, { runtimeConfig: { public: {} } })

/** A server answering `/upload/:action` with `handleMultipartUpload`, errors as Hamur's `{ status, message }` body; `steps` lists each request. */
function serve(
  driver: BlobDriver,
  options: Omit<MultipartUploadOptions, "action" | "secret"> & { secret?: MultipartUploadOptions["secret"] },
  preset: string | null = "bun",
  bodyLimit = 128 * MiB,
  value?: string,
) {
  const handle = createMultipartUpload(async () => driver, { preset, bodyLimit })
  const steps: string[] = []
  const server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(request) {
      const action = new URL(request.url).pathname.split("/")[2]!
      steps.push(`${request.method} ${action}`)
      const event = eventOf(request)
      try {
        return await handle(event, { secret: value ?? secret, ...options, action })
      } catch (error) {
        const status = isHamurError(error) ? error.status : 500
        return Response.json({ status, message: (error as Error).message }, { status, headers: event.response.headers })
      }
    },
  })
  servers.push(server)
  return { url: `http://127.0.0.1:${server.port}/upload`, steps, store: createBlobStore(async () => driver) }
}

function fileOf(size: number, name = "big.bin", type = "application/octet-stream"): File {
  const bytes = new Uint8Array(size)
  for (let at = 0; at < size; at += 4096) bytes[at] = (at / 4096) % 251
  return new File([bytes], name, { type })
}

const sameBytes = async (a: Blob, b: Blob) =>
  Buffer.from(await a.arrayBuffer()).equals(Buffer.from(await b.arrayBuffer()))

const put = (url: string, query: Record<string, string>, body: BodyInit) =>
  fetch(`${url}/upload?${new URLSearchParams(query)}`, { method: "PUT", body })
const answer = async (response: Response) => [response.status, (await response.json()).message]

const invalid = (status = 400) =>
  createError({ status, message: status === 400 ? "Invalid upload request" : "Not yours" })

const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })

describe("through the function", () => {
  for (const name of ["s3", "fs"] as const) {
    test(`${name}: a 25 MB file uploads in 3 parts, onProgress after each, and head shows its size`, async () => {
      const driver = name === "s3" ? s3Driver() : (await fsDriver()).driver
      const app = serve(driver, { pathname: (file) => `uploads/u1/${file}` })
      const file = fileOf(25_000_000)
      const progress: [number, number][] = []
      s3.parts.splice(0)
      const upload = useMultipartUpload(app.url)(file, { onProgress: (sent, total) => progress.push([sent, total]) })
      const object = await upload.completed
      expect(object).toMatchObject({
        pathname: "uploads/u1/big.bin",
        size: 25_000_000,
        contentType: "application/octet-stream",
      })
      expect(object.uploadedAt).toBeInstanceOf(Date)
      expect(progress).toEqual([
        [10 * MiB, 25_000_000],
        [20 * MiB, 25_000_000],
        [25_000_000, 25_000_000],
      ])
      expect(app.steps).toEqual(["POST create", "PUT upload", "PUT upload", "PUT upload", "POST complete"])
      if (name === "s3") expect(s3.parts.splice(0)).toEqual([10 * MiB, 10 * MiB, 25_000_000 - 20 * MiB])
      expect((await app.store.head("uploads/u1/big.bin"))!.size).toBe(25_000_000)
      expect(await sameBytes((await app.store.get("uploads/u1/big.bin"))!, file)).toBe(true)
    })
  }

  test("fs keeps parts in <base>/multipart/<uploadId>/<n> until complete, and drops a folder older than 24 h at the next create", async () => {
    const { driver, base } = await fsDriver()
    const app = serve(driver, {})
    const stale = join(base, "multipart", "0".repeat(32))
    await mkdir(stale, { recursive: true })
    const old = new Date(Date.now() - 25 * 60 * 60 * 1000)
    await utimes(stale, old, old)
    const created = await (await post(`${app.url}/create`, { pathname: "a.txt", size: 3 })).json()
    const [uploadId] = await readdir(join(base, "multipart"))
    expect(uploadId).toMatch(/^[0-9a-f]{32}$/)
    const { etag } = await (
      await put(app.url, { pathname: "a.txt", uploadId: created.uploadId, partNumber: "1" }, "abc")
    ).json()
    expect((await readdir(join(base, "multipart", uploadId!))).sort()).toEqual(["1", "upload.json"])
    const object = await (
      await post(`${app.url}/complete`, {
        pathname: "a.txt",
        uploadId: created.uploadId,
        parts: [{ partNumber: 1, etag }],
      })
    ).json()
    expect(object).toMatchObject({ pathname: "a.txt", size: 3, contentType: "text/plain; charset=utf-8" })
    expect(await readdir(join(base, "multipart"))).toEqual([])
  })
})

test("direct on s3: every part goes to the fake's presigned UploadPart URL and none through the handler", async () => {
  const app = serve(s3Driver(), { direct: true, expiresIn: 120 })
  const file = fileOf(25_000_000, "direct.bin")
  s3.parts.splice(0)
  const from = s3.seen.length
  const object = await useMultipartUpload(app.url, { concurrency: 2 })(file).completed
  expect(object.size).toBe(25_000_000)
  expect(app.steps).toEqual(["POST create", "POST upload", "POST upload", "POST upload", "POST complete"])
  const presigned = s3.seen.slice(from).filter((line) => line.startsWith("PUT ") && line.includes("X-Amz-Signature="))
  expect(presigned).toHaveLength(3)
  for (const line of presigned) expect(line).toMatch(/[?&]partNumber=[123]&/)
  expect(
    presigned.every(
      (line) => line.includes("X-Amz-Expires=120&") && line.includes("X-Amz-SignedHeaders=content-length%3Bhost"),
    ),
  ).toBe(true)
  expect(s3.parts.splice(0).sort()).toEqual([25_000_000 - 20 * MiB, 10 * MiB, 10 * MiB].sort())
  expect(await sameBytes((await app.store.get("direct.bin"))!, file)).toBe(true)
})

test("a direct part URL signs the part's size: storage refuses a part of another size", async () => {
  const app = serve(s3Driver(), { direct: true })
  const created = await (await post(`${app.url}/create`, { pathname: "p.bin", size: 10 })).json()
  expect(created).toMatchObject({ pathname: "p.bin", direct: true, partSize: 10 * MiB })
  const { url } = await (
    await post(`${app.url}/upload`, { pathname: "p.bin", uploadId: created.uploadId, partNumber: 1, size: 10 })
  ).json()
  expect((await fetch(url, { method: "PUT", body: new Uint8Array(11) })).status).toBe(403)
  const sent = await fetch(url, { method: "PUT", body: new Uint8Array(10) })
  expect([sent.status, sent.headers.get("etag")]).toEqual([200, expect.stringMatching(/^"[0-9a-f]{32}"$/)])
  expect(
    await answer(
      await post(`${app.url}/upload`, { pathname: "p.bin", uploadId: created.uploadId, partNumber: 1, size: 11 }),
    ),
  ).toEqual([400, "Invalid upload request"])
  expect(
    await answer(
      await post(`${app.url}/upload`, { pathname: "p.bin", uploadId: created.uploadId, partNumber: 2, size: 10 }),
    ),
  ).toEqual([400, "Invalid upload request"])
})

describe("a refused upload never takes the pathname", () => {
  for (const name of ["s3", "fs"] as const) {
    test(`${name}: the object already there survives every refused step, and the refused bytes are never stored or served`, async () => {
      const driver = name === "s3" ? s3Driver() : (await fsDriver()).driver
      const app = serve(driver, { pathname: () => "avatars/u1", ensure: { maxSize: 8 } })
      const before = await app.store.put("avatars/u1", "avatar!", { contentType: "image/png" })
      const created = await (
        await post(`${app.url}/create`, { pathname: "me.png", contentType: "image/png", size: 1 })
      ).json()
      const target = { pathname: "me.png", uploadId: created.uploadId }
      expect((await put(app.url, { ...target, partNumber: "1" }, "too big for the declared size")).status).toBe(413)
      expect(await answer(await put(app.url, { ...target, partNumber: "2" }, "x"))).toEqual([
        400,
        "Invalid upload request",
      ])
      const [payload, signature] = created.uploadId.split(".")
      const forged = JSON.parse(atob(payload.replace(/-/g, "+").replace(/_/g, "/")))
      forged[1] = 22020096
      const forgedId = `${btoa(JSON.stringify(forged)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}.${signature}`
      expect(
        await answer(await put(app.url, { pathname: "me.png", uploadId: forgedId, partNumber: "1" }, "x")),
      ).toEqual([404, "Upload not found"])
      const { etag } = await (await put(app.url, { ...target, partNumber: "1" }, "y")).json()
      expect(
        await answer(await post(`${app.url}/complete`, { ...target, parts: [{ partNumber: 1, etag: '"0"' }] })),
      ).toEqual([400, "Invalid upload request"])
      expect(
        await answer(
          await post(`${app.url}/complete`, {
            ...target,
            parts: [
              { partNumber: 1, etag },
              { partNumber: 2, etag },
            ],
          }),
        ),
      ).toEqual([400, "Invalid upload request"])
      expect(await app.store.head("avatars/u1")).toMatchObject({ size: 7, etag: before.etag })
      expect(await (await app.store.get("avatars/u1"))!.text()).toBe("avatar!")
      expect(await (await app.store.serve({ request: new Request("http://x/") } as never, "avatars/u1")).text()).toBe(
        "avatar!",
      )
      const done = await (await post(`${app.url}/complete`, { ...target, parts: [{ partNumber: 1, etag }] })).json()
      expect(done).toMatchObject({ pathname: "avatars/u1", size: 1, contentType: "image/png" })
    })
  }
})

describe("abort", () => {
  for (const name of ["s3", "fs"] as const) {
    test(`${name}: abort after the first part leaves no object and no stored parts; completed rejects with an AbortError`, async () => {
      const { driver, base } = name === "s3" ? { driver: s3Driver(), base: "" } : await fsDriver()
      const app = serve(driver, {})
      let aborted: Promise<void> | undefined
      const upload = useMultipartUpload(app.url)(fileOf(25_000_000, "gone.bin"), {
        onProgress: () => {
          aborted ??= upload.abort()
        },
      })
      await expect(upload.completed).rejects.toMatchObject({ name: "AbortError" })
      await aborted
      expect(app.steps).toContain("DELETE abort")
      expect(app.steps).not.toContain("POST complete")
      expect(await app.store.head("gone.bin")).toBeUndefined()
      if (name === "s3") expect([...s3.uploads.values()].filter((entry) => entry.key.endsWith("gone.bin"))).toEqual([])
      else expect(await readdir(join(base, "multipart"))).toEqual([])
    })
  }

  test("abort once complete is sent does not stop it: completed resolves with the object and abort resolves after it, with no abort step", async () => {
    const driver = s3Driver()
    let release!: () => void
    const held = new Promise<void>((resolve) => (release = resolve))
    const slow: BlobDriver = {
      ...driver,
      multipart: { ...driver.multipart, complete: async (...args) => (await held, driver.multipart.complete(...args)) },
    }
    const app = serve(slow, {})
    const upload = useMultipartUpload(app.url)(fileOf(10, "late.bin"))
    while (!app.steps.includes("POST complete")) await Bun.sleep(5)
    let aborted = false
    const abort = upload.abort().then(() => void (aborted = true))
    await Bun.sleep(20)
    expect(aborted).toBe(false)
    release()
    expect((await upload.completed).pathname).toBe("late.bin")
    await abort
    expect(app.steps).not.toContain("DELETE abort")
    expect(await app.store.head("late.bin")).toMatchObject({ size: 10 })
  })

  test("a part that fails twice with a 5xx rejects completed and aborts the upload; a 4xx is not sent again", async () => {
    const driver = s3Driver()
    let calls = 0
    const failing: BlobDriver = {
      ...driver,
      multipart: { ...driver.multipart, uploadPart: async () => (calls++, Promise.reject(new Error("disk full"))) },
    }
    const app = serve(failing, {})
    await expect(useMultipartUpload(app.url)(fileOf(10)).completed).rejects.toMatchObject({ status: 500 })
    expect(calls).toBe(2)
    expect(app.steps).toEqual(["POST create", "PUT upload", "PUT upload", "DELETE abort"])
    const other = serve(
      { ...driver, multipart: { ...driver.multipart, uploadPart: () => Promise.reject(invalid()) } },
      {},
    )
    await expect(useMultipartUpload(other.url)(fileOf(10)).completed).rejects.toMatchObject({
      status: 400,
      message: "Invalid upload request",
    })
    expect(other.steps).toEqual(["POST create", "PUT upload", "DELETE abort"])
  })

  test("abort() resolves when the abort step fails", async () => {
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      async fetch(request): Promise<Response> {
        const path = new URL(request.url).pathname
        if (path === "/upload/create") return Response.json({ pathname: "a", uploadId: "t", partSize: 10 * MiB })
        if (path === "/upload/upload") return new Promise(() => {})
        return new Response("down", { status: 500 })
      },
    })
    servers.push(server)
    const upload = useMultipartUpload(`http://127.0.0.1:${server.port}/upload`)(fileOf(1, "a"))
    await Bun.sleep(50)
    expect(await upload.abort()).toBeUndefined()
    await expect(upload.completed).rejects.toMatchObject({ name: "AbortError" })
  })
})

describe("refusals", () => {
  test("ensure is checked at create from size and the type: a 2 MB file over maxSize 1MB is a 400 and no part is sent", async () => {
    const app = serve(s3Driver(), { ensure: { maxSize: "1MB", types: ["image"] } })
    s3.parts.splice(0)
    await expect(useMultipartUpload(app.url)(fileOf(2 * MiB, "big.png", "image/png")).completed).rejects.toMatchObject({
      status: 400,
      message: "File size 2.0MB is over 1MB",
    })
    await expect(useMultipartUpload(app.url)(fileOf(10, "a.txt", "text/plain")).completed).rejects.toMatchObject({
      status: 400,
      message: "File type text/plain is not allowed (allowed: image)",
    })
    expect(
      await answer(
        await post(`${app.url}/create`, { pathname: "x.png", contentType: "image/png, text/html", size: 1 }),
      ),
    ).toEqual([400, "File type image/png, text/html is not allowed (allowed: image)"])
    expect(app.steps).toEqual(["POST create", "POST create", "POST create"])
    expect(s3.parts).toEqual([])
  })

  test("the total is bounded before complete: each part holds exactly its share of the declared size, and no part past the last", async () => {
    const app = serve(s3Driver(), {})
    const size = 5 * MiB + 3
    const created = await (await post(`${app.url}/create`, { pathname: "two.bin", size, partSize: 5 * MiB })).json()
    const target = { pathname: "two.bin", uploadId: created.uploadId }
    expect(await answer(await put(app.url, { ...target, partNumber: "1" }, new Uint8Array(5 * MiB - 1)))).toEqual([
      400,
      "Invalid upload request",
    ])
    expect((await put(app.url, { ...target, partNumber: "2" }, new Uint8Array(4))).status).toBe(413)
    expect(await answer(await put(app.url, { ...target, partNumber: "2" }, new Uint8Array(2)))).toEqual([
      400,
      "Invalid upload request",
    ])
    expect(await answer(await put(app.url, { ...target, partNumber: "3" }, new Uint8Array(0)))).toEqual([
      400,
      "Invalid upload request",
    ])
    const first = await (await put(app.url, { ...target, partNumber: "1" }, new Uint8Array(5 * MiB))).json()
    const second = await (await put(app.url, { ...target, partNumber: "2" }, new Uint8Array(3))).json()
    expect(await answer(await post(`${app.url}/complete`, { ...target, parts: [first] }))).toEqual([
      400,
      "Invalid upload request",
    ])
    expect(await (await post(`${app.url}/complete`, { ...target, parts: [first, second] })).json()).toMatchObject({
      size,
    })
    expect(await answer(await post(`${app.url}/create`, { pathname: "a", size: 1, partSize: MiB }))).toEqual([
      400,
      "create partSize must be a whole number of bytes from 5 MiB to 5 GiB (got 1048576)",
    ])
    expect(
      await answer(await post(`${app.url}/create`, { pathname: "a", size: 10_001 * 5 * MiB, partSize: 5 * MiB })),
    ).toEqual([400, `A file of ${10_001 * 5 * MiB} bytes needs more than 10000 parts of ${5 * MiB} bytes`])
  })

  test("another pathname's upload, or an uploadId that is not a token, is 404", async () => {
    const app = serve(s3Driver(), {})
    const created = await (await post(`${app.url}/create`, { pathname: "a.bin", size: 4 })).json()
    expect(
      await answer(await put(app.url, { pathname: "b.bin", uploadId: created.uploadId, partNumber: "1" }, "1234")),
    ).toEqual([404, "Upload not found"])
    expect(await answer(await put(app.url, { pathname: "a.bin", uploadId: "1.x", partNumber: "1" }, "1234"))).toEqual([
      404,
      "Upload not found",
    ])
    expect(
      (await put(app.url, { pathname: "a.bin", uploadId: created.uploadId, partNumber: "1" }, "1234")).status,
    ).toBe(200)
  })

  test("another step is 404, a wrong method 405 with allow, a malformed body 400, create without size 400, a bad pathname 400", async () => {
    const { driver } = await fsDriver()
    const app = serve(driver, { pathname: (name) => `uploads/${name}` })
    expect(await answer(await post(`${app.url}/list`, {}))).toEqual([404, 'Unknown upload step "list"'])
    expect(await answer(await post(`${app.url}/constructor`, {}))).toEqual([404, 'Unknown upload step "constructor"'])
    const wrong = await fetch(`${app.url}/create`)
    expect(wrong.headers.get("allow")).toBe("POST")
    expect(await answer(wrong)).toEqual([405, 'The upload step "create" takes POST'])
    expect(await answer(await fetch(`${app.url}/create`, { method: "POST", body: "{" }))).toEqual([
      400,
      "Invalid upload request",
    ])
    expect(await answer(await post(`${app.url}/create`, { pathname: 1, size: 1 }))).toEqual([
      400,
      "Invalid upload request",
    ])
    expect(await answer(await post(`${app.url}/create`, { pathname: "a" }))).toEqual([
      400,
      "create needs size (the file's bytes)",
    ])
    expect(await answer(await post(`${app.url}/create`, { pathname: "a", size: -1 }))).toEqual([
      400,
      "create needs size (the file's bytes)",
    ])
    expect(await answer(await post(`${app.url}/create`, { pathname: "../etc/passwd", size: 1 }))).toEqual([
      400,
      'Invalid blob pathname "../etc/passwd"',
    ])
    const created = await (await post(`${app.url}/create`, { pathname: "a", size: 1 })).json()
    expect(
      await answer(await post(`${app.url}/complete`, { pathname: "a", uploadId: created.uploadId, parts: [] })),
    ).toEqual([400, "Invalid upload request"])
    expect(
      await answer(await put(app.url, { pathname: "a", uploadId: created.uploadId, partNumber: "0" }, "x")),
    ).toEqual([400, "Invalid upload request"])
    expect(
      (
        await fetch(`${app.url}/abort?${new URLSearchParams({ pathname: "a", uploadId: created.uploadId })}`, {
          method: "DELETE",
        })
      ).status,
    ).toBe(204)
    expect(
      (
        await fetch(`${app.url}/abort?${new URLSearchParams({ pathname: "a", uploadId: created.uploadId })}`, {
          method: "DELETE",
        })
      ).status,
    ).toBe(204)
  })

  test("the app's pathname mapper failing is a 500 that does not show its message; an HTTP error from it passes", async () => {
    const { driver } = await fsDriver()
    const broken = serve(driver, { pathname: () => (undefined as unknown as { id: string }).id })
    const [status, message] = await answer(await post(`${broken.url}/create`, { pathname: "a", size: 1 }))
    expect(status).toBe(500)
    expect(message).not.toContain("undefined")
    const guarded = serve(driver, {
      pathname: () => {
        throw invalid(403)
      },
    })
    expect((await post(`${guarded.url}/create`, { pathname: "a", size: 1 })).status).toBe(403)
  })

  test("addRandomSuffix is chosen at create and the client's name carries it to every step", async () => {
    const { driver } = await fsDriver()
    const app = serve(driver, {
      pathname: (name) => `u/${name}`,
      put: { addRandomSuffix: true, customMetadata: { by: "u" } },
    })
    const object = await useMultipartUpload(app.url)(fileOf(10, "photo.jpg", "image/jpeg")).completed
    expect(object).toMatchObject({ contentType: "image/jpeg", customMetadata: { by: "u" } })
    expect(object.pathname).toMatch(/^u\/photo-[0-9a-z]{8}\.jpg$/)
  })

  test("on vercel and netlify a call without direct throws; direct needs the s3 driver", async () => {
    const { driver } = await fsDriver()
    const event = () => eventOf(new Request("http://x/upload/create", { method: "POST", body: "{}" }))
    const target = (preset: string) => ({ preset, bodyLimit: 4_500_000 })
    await expect(
      createMultipartUpload(async () => driver, target("vercel"))(event(), { action: "create", secret }),
    ).rejects.toThrow(
      diagnostic(
        {
          code: "HAMUR_E5210",
          message:
            "handleMultipartUpload on the vercel preset needs direct: true: a part of at least 5 MiB is over the function's 4.5 MB request body",
        },
        {},
      ),
    )
    await expect(
      createMultipartUpload(async () => driver, target("netlify"))(event(), { action: "create", secret }),
    ).rejects.toThrow(
      diagnostic(
        {
          code: "HAMUR_E5210",
          message:
            "handleMultipartUpload on the netlify preset needs direct: true: a part of at least 5 MiB is within 1 MB of the function's 6 MB request body",
        },
        {},
      ),
    )
    await expect(
      createMultipartUpload(async () => driver, target("vercel"))(event(), { action: "create", direct: true, secret }),
    ).rejects.toThrow(
      diagnostic(
        {
          code: "HAMUR_E5211",
          message: 'handleMultipartUpload direct: true needs the s3 driver (blob.driver is "fs")',
        },
        {},
      ),
    )
    const created = await createMultipartUpload(async () => s3Driver(), target("vercel"))(
      eventOf(new Request("http://x/upload/create", { method: "POST", body: '{"pathname":"v.bin","size":1}' })),
      {
        action: "create",
        direct: true,
        secret,
      },
    )
    expect(created.status).toBe(200)
  })

  test("proxied, create refuses a partSize over the request body limit; direct takes it", async () => {
    const proxied = serve(s3Driver(), {}, "cloudflare", 100_000_000)
    expect(await answer(await post(`${proxied.url}/create`, { pathname: "a", size: 1, partSize: 200 * MiB }))).toEqual([
      400,
      `create partSize ${200 * MiB} is over the request body limit of 100000000 bytes on the cloudflare preset; send smaller parts, or use direct: true`,
    ])
    expect((await post(`${proxied.url}/create`, { pathname: "a", size: 1, partSize: 90 * MiB })).status).toBe(200)
    const direct = serve(s3Driver(), { direct: true }, "cloudflare", 100_000_000)
    expect((await post(`${direct.url}/create`, { pathname: "a", size: 1, partSize: 200 * MiB })).status).toBe(200)
  })
})

describe("the token", () => {
  test('the secret is a string or env("NAME"): another value is refused, an unset or short value answers 503', async () => {
    const { driver } = await fsDriver()
    const removed = serve(driver, { secret: { runtimeConfig: "uploadSecret" } as never })
    expect(await answer(await post(`${removed.url}/create`, { pathname: "a", size: 1 }))).toEqual([
      500,
      diagnostic({ code: "HAMUR_E5215", message: 'handleMultipartUpload secret must be a string or env("NAME")' }, {}),
    ])
    const short = serve(driver, {}, "bun", 128 * MiB, "short")
    expect(await answer(await post(`${short.url}/create`, { pathname: "a", size: 1 }))).toEqual([
      503,
      "Upload endpoint is not configured",
    ])
    const unset = serve(driver, { secret: { "~env": "MISSING" } })
    expect(await answer(await post(`${unset.url}/create`, { pathname: "a", size: 1 }))).toEqual([
      503,
      "Upload endpoint is not configured",
    ])
  })

  test("a token signed with another secret, one past 24 h, or one in a non-canonical encoding is not found", async () => {
    const driver = s3Driver()
    const app = serve(driver, {})
    const other = serve(driver, {}, "bun", 128 * MiB, "t".repeat(32))
    const created = await (await post(`${app.url}/create`, { pathname: "a.bin", size: 1 })).json()
    const step = (url: string, uploadId: string) => put(url, { pathname: "a.bin", uploadId, partNumber: "1" }, "x")
    expect(await answer(await step(other.url, created.uploadId))).toEqual([404, "Upload not found"])
    expect(await answer(await step(app.url, `${created.uploadId}=`))).toEqual([404, "Upload not found"])
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    const sameBytes = `${created.uploadId.slice(0, -1)}${alphabet[alphabet.indexOf(created.uploadId.at(-1)!) ^ 1]}`
    expect(await answer(await step(app.url, sameBytes))).toEqual([404, "Upload not found"])
    setSystemTime(new Date(Date.now() + 24 * 60 * 60 * 1000 + 1000))
    try {
      expect(await answer(await step(app.url, created.uploadId))).toEqual([404, "Upload not found"])
    } finally {
      setSystemTime()
    }
    expect((await step(app.url, created.uploadId)).status).toBe(200)
  })
})

describe("a 0-byte file", () => {
  for (const name of ["s3", "fs"] as const) {
    test(`${name}: uploads as one empty part`, async () => {
      const driver = name === "s3" ? s3Driver() : (await fsDriver()).driver
      const app = serve(driver, {})
      const progress: number[] = []
      const object = await useMultipartUpload(app.url)(fileOf(0, "empty.png", "image/png"), {
        onProgress: (sent) => progress.push(sent),
      }).completed
      expect(object).toMatchObject({ pathname: "empty.png", size: 0, contentType: "image/png" })
      expect(progress).toEqual([0])
      expect(app.steps).toEqual(["POST create", "PUT upload", "POST complete"])
      expect(await (await app.store.get("empty.png"))!.text()).toBe("")
    })
  }
})

describe("the client", () => {
  test("partSize is 5 MiB to 5 GiB and concurrency at least 1; a file over 10000 parts is refused before any request", async () => {
    expect(() => useMultipartUpload("/upload", { partSize: MiB })).toThrow(
      new RangeError("useMultipartUpload partSize must be a whole number of bytes from 5 MiB to 5 GiB (got 1048576)"),
    )
    expect(() => useMultipartUpload("/upload", { partSize: 6 * 1024 * MiB })).toThrow(RangeError)
    expect(() => useMultipartUpload("/upload", { concurrency: 0 })).toThrow(
      new RangeError("useMultipartUpload concurrency must be a whole number from 1 (got 0)"),
    )
    const { driver } = await fsDriver()
    const app = serve(driver, {})
    const huge = { name: "huge.bin", type: "", size: 10_001 * 5 * MiB, slice: () => new Blob() } as unknown as File
    await expect(useMultipartUpload(app.url, { partSize: 5 * MiB })(huge).completed).rejects.toThrow(
      new RangeError(
        `A file of ${10_001 * 5 * MiB} bytes needs more than 10000 parts of ${5 * MiB} bytes; raise partSize`,
      ),
    )
    expect(app.steps).toEqual([])
  })

  test("a storage answer without a readable ETag rejects completed with the CORS hint and aborts", async () => {
    const steps: string[] = []
    const server = Bun.serve({
      port: 0,
      hostname: "127.0.0.1",
      async fetch(request): Promise<Response> {
        const path = new URL(request.url).pathname
        steps.push(`${request.method} ${path}`)
        if (path === "/upload/create")
          return Response.json({ pathname: "a", uploadId: "t", partSize: 10 * MiB, direct: true })
        if (path === "/upload/upload")
          return Response.json({ partNumber: 1, url: new URL("/storage", request.url).href })
        if (path === "/storage") return new Response(null, { status: 200 })
        return new Response(null, { status: 204 })
      },
    })
    servers.push(server)
    await expect(
      useMultipartUpload(`http://127.0.0.1:${server.port}/upload/`)(fileOf(1, "a")).completed,
    ).rejects.toThrow("Storage answered part 1 without a readable ETag; expose ETag in the bucket's CORS rules")
    expect(steps).toEqual([
      "POST /upload/create",
      "POST /upload/upload",
      "PUT /storage",
      "POST /upload/upload",
      "PUT /storage",
      "DELETE /upload/abort",
    ])
  })
})
