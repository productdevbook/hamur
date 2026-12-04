import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { servePublic, type StaticFile } from "../../packages/hamur/src/shared/static.ts"

let publicDir = ""
const movie = Uint8Array.from({ length: 4096 }, (_, index) => index % 251)

beforeAll(async () => {
  publicDir = await mkdtemp(join(tmpdir(), "hamur-docs-video-"))
  await mkdir(join(publicDir, "media"))
  await Bun.write(join(publicDir, "media/intro.mp4"), movie)
  await Bun.write(join(publicDir, "media/intro.en.vtt"), "WEBVTT\n\n00:00.000 --> 00:02.000\nWelcome to Hamur.\n")
})

afterAll(() => rm(publicDir, { recursive: true, force: true }))

const read = async (path: string): Promise<StaticFile | undefined> => {
  const file = Bun.file(join(publicDir, path))
  if (!(await file.exists())) return undefined
  return {
    size: file.size,
    mtimeMs: file.lastModified,
    open: (range) => (range ? file.slice(range.start, range.end + 1) : file),
  }
}

const get = async (path: string, headers: Record<string, string> = {}) =>
  (await servePublic(new Request(`http://localhost${path}`, { headers }), { read, assetsPath: "_hamur/" }))!

describe("the video recipe's files, served from public/ as the built server serves them", () => {
  test("a Range request for the video answers 206 with the bytes asked for", async () => {
    const response = await get("/media/intro.mp4", { range: "bytes=100-199" })
    expect(response.status).toBe(206)
    expect(response.headers.get("content-type")).toBe("video/mp4")
    expect(response.headers.get("accept-ranges")).toBe("bytes")
    expect(response.headers.get("content-range")).toBe("bytes 100-199/4096")
    expect(response.headers.get("content-length")).toBe("100")
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(movie.slice(100, 200))
  })

  test("an open-ended range reads to the end, and a range past the end is a 416", async () => {
    const tail = await get("/media/intro.mp4", { range: "bytes=4000-" })
    expect([tail.status, tail.headers.get("content-range")]).toEqual([206, "bytes 4000-4095/4096"])
    const past = await get("/media/intro.mp4", { range: "bytes=9000-" })
    expect([past.status, past.headers.get("content-range")]).toEqual([416, "bytes */4096"])
  })

  test("a request without Range gets the whole file and says it takes ranges", async () => {
    const response = await get("/media/intro.mp4")
    expect([response.status, response.headers.get("accept-ranges"), response.headers.get("content-length")]).toEqual([
      200,
      "bytes",
      "4096",
    ])
  })

  test("the captions track is served as WebVTT", async () => {
    const response = await get("/media/intro.en.vtt")
    expect([response.status, response.headers.get("content-type")]).toEqual([200, "text/vtt; charset=utf-8"])
    expect(await response.text()).toStartWith("WEBVTT")
  })
})
