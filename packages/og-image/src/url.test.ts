import { expect, test } from "bun:test"
import {
  decodeParams,
  drawnFile,
  encodeParams,
  fnv1a,
  imageFile,
  imageVersion,
  pageOf,
  parseImageFile,
  signedText,
  type ImageKey,
} from "./url.ts"

const KEY: ImageKey = {
  page: "blog/a",
  template: "Post",
  version: "0a1b2c3d",
  props: { title: "A" },
  width: 1200,
  height: 630,
}

test("fnv1a is FNV-1a 32-bit over UTF-8, as 8 hex digits", () => {
  expect(fnv1a("")).toBe("811c9dc5")
  expect(fnv1a("a")).toBe("e40c292c")
  expect(fnv1a("foobar")).toBe("bf9cf968")
  expect(fnv1a("ü")).toBe(fnv1a("ü"))
  expect(fnv1a("ü")).not.toBe(fnv1a("u"))
})

test("<page> is the path without its slashes, index for the root", () => {
  expect(pageOf("/")).toBe("index")
  expect(pageOf("")).toBe("index")
  expect(pageOf("/blog/a")).toBe("blog/a")
  expect(pageOf("/blog/a/")).toBe("blog/a")
})

test("<v> is stable for equal input and changes with each part of it", () => {
  const v = imageVersion(KEY)
  expect(v).toMatch(/^[0-9a-f]{8}$/)
  expect(imageVersion({ ...KEY, props: { title: "A" } })).toBe(v)
  expect(v).toBe(fnv1a(JSON.stringify(["blog/a", "Post", "0a1b2c3d", { title: "A" }, 1200, 630])))
  for (const changed of [
    { page: "blog/b" },
    { template: "Default" },
    { version: "0a1b2c3e" },
    { props: { title: "B" } },
    { width: 1201 },
    { height: 631 },
  ]) {
    expect(imageVersion({ ...KEY, ...changed })).not.toBe(v)
  }
})

test("<p> round-trips the template, props and size as base64url", () => {
  const p = encodeParams(["Post", { title: "Ä & <b>" }, 1200, 630])
  expect(p).toMatch(/^[A-Za-z0-9_-]+$/)
  expect(decodeParams(p)).toEqual(["Post", { title: "Ä & <b>" }, 1200, 630])
})

test("<p> that is not base64url JSON of [template, props, width, height] decodes to nothing", () => {
  const encode = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url")
  expect(decodeParams("")).toBeUndefined()
  expect(decodeParams("not base64!")).toBeUndefined()
  expect(decodeParams(Buffer.from("{").toString("base64url"))).toBeUndefined()
  expect(decodeParams(encode(["Post", {}, 1200]))).toBeUndefined()
  expect(decodeParams(encode(["Post", [], 1200, 630]))).toBeUndefined()
  expect(decodeParams(encode(["Post", {}, 0, 630]))).toBeUndefined()
  expect(decodeParams(encode(["Post", {}, 1200, 16385]))).toBeUndefined()
  expect(decodeParams(encode([1, {}, 1200, 630]))).toBeUndefined()
})

test("the file name encodes each page segment and parses back", () => {
  expect(imageFile("blog/a b", "0a1b2c3d", "png")).toBe("blog/a%20b.0a1b2c3d.png")
  expect(parseImageFile("blog/a%20b.0a1b2c3d.png")).toEqual({ page: "blog/a b", v: "0a1b2c3d", ext: "png" })
  expect(parseImageFile("index.0a1b2c3d.html")).toEqual({ page: "index", v: "0a1b2c3d", ext: "html" })
  expect(parseImageFile("v1.2.0a1b2c3d.svg")).toEqual({ page: "v1.2", v: "0a1b2c3d", ext: "svg" })
})

test("a path that is no <page>.<v>.<ext> parses to nothing", () => {
  for (const path of [
    "blog/a.png",
    "blog/a.0A1B2C3D.png",
    "blog/a.0a1b2c3d.jpg",
    ".0a1b2c3d.png",
    "a//b.0a1b2c3d.png",
    "../x.0a1b2c3d.png",
    "a/%2e%2e/b.0a1b2c3d.png",
    "a%2Fb.0a1b2c3d.png",
    "%E0%A4%A.0a1b2c3d.png",
  ]) {
    expect(parseImageFile(path)).toBeUndefined()
  }
})

test("a prerendered image is named by 16 hex digits of what it shows, and no page is part of it", async () => {
  const drawn = { html: "<h1>A</h1>", width: 1200, height: 630, fonts: ["Inter:400"], emoji: "noto" as const }
  const file = await drawnFile(drawn)
  const text = '["<h1>A</h1>",1200,630,["Inter:400"],"noto"]'
  expect(file).toBe(`${new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)}.png`)
  expect(await drawnFile({ ...drawn })).toBe(file)
  for (const changed of [
    { html: "<h1>B</h1>" },
    { width: 1201 },
    { height: 631 },
    { fonts: [] },
    { emoji: false as const },
  ])
    expect(await drawnFile({ ...drawn, ...changed })).not.toBe(file)
})

test("the signed text is <page>.<v>.<ext>?p=<p> with the page decoded", () => {
  expect(signedText("blog/a b", "0a1b2c3d", "png", "eyJ9")).toBe("blog/a b.0a1b2c3d.png?p=eyJ9")
})
