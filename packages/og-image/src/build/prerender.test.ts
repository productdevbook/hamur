import { afterAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { decodePrerenderImage, encodePrerenderImage } from "../raster/job.ts"
import { servePublic } from "./prerender.ts"

const root = await mkdtemp(join(tmpdir(), "hamur-og-public-"))
await mkdir(join(root, "public/img"), { recursive: true })
await writeFile(join(root, "public/img/logo é.png"), "logo")
await writeFile(join(root, "secret.txt"), "secret")
afterAll(() => rm(root, { recursive: true, force: true }))

test("the build answers an image's request from .output/public below baseURL, and nothing outside it", async () => {
  const serve = servePublic(join(root, "public"), "/docs/")
  expect(await (await serve("/docs/img/logo%20%C3%A9.png"))!.text()).toBe("logo")
  for (const path of [
    "/docs/img/missing.png",
    "/img/logo%20%C3%A9.png",
    "/docs/../secret.txt",
    "/docs/%2E%2E/secret.txt",
    "/docs/img/..%2F..%2Fsecret.txt",
    "/docs/%E0%A4%A",
    "/docs/",
    "/docs/img//logo.png",
  ]) {
    expect(await serve(path)).toBeUndefined()
  }
})

test("the prerender header carries the image job and nothing else decodes as one", () => {
  const image = { file: "blog/a.0123abcd.png", html: "<h1>A</h1>", width: 1200, height: 630, template: "Post" }
  expect(decodePrerenderImage(encodePrerenderImage(image))).toEqual(image)
  expect(decodePrerenderImage("not base64url!")).toBeUndefined()
  expect(decodePrerenderImage(encodePrerenderImage({ ...image, width: 0 }))).toBeUndefined()
})
