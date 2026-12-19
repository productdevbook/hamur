import { afterAll, expect, test } from "bun:test"
import { mkdtemp, readdir, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createHostFetch } from "../../../hamur/src/presets/host-fetch.ts"
import { png } from "../../../../tests/utils/png.ts"
import { download, type Send } from "./download.ts"

const dir = await mkdtemp(join(tmpdir(), "cms-download-"))
afterAll(() => rm(dir, { recursive: true, force: true }))
const file = join(dir, "file")
const PICTURE = png(8, 4)

const ADDRESSES: Record<string, string> = {
  "old.example.com": "93.184.215.14",
  "cdn.example.com": "93.184.215.15",
  "inside.example.com": "10.0.0.5",
  "127.0.0.1": "127.0.0.1",
}
const asked: string[] = []
/** The fetch of an import, with names of its own and `answers` in place of the network. */
const through = (answers: Record<string, () => Response>): Send =>
  createHostFetch(
    async (host) => {
      const address = ADDRESSES[host]
      return address === undefined ? [] : [{ address, family: 4 }]
    },
    async (url, _init, { address }) => {
      asked.push(`${address} ${url.href}`)
      return answers[url.href]!()
    },
  )
const to = (location: string) => () => new Response(null, { status: 302, headers: { location } })

test("a file is kept under the type its bytes have, also past a redirect to another host", async () => {
  asked.length = 0
  const send = through({
    "http://old.example.com/a.jpg": to("https://cdn.example.com/a.jpg#x"),
    "https://cdn.example.com/a.jpg": () => new Response(PICTURE, { headers: { "content-type": "text/html" } }),
  })
  expect(await download("http://old.example.com/a.jpg", file, send)).toEqual({
    file,
    bytes: PICTURE.length,
    type: "image/png",
  })
  expect(await Bun.file(file).bytes()).toEqual(PICTURE)
  expect(asked).toEqual(["93.184.215.14 http://old.example.com/a.jpg", "93.184.215.15 https://cdn.example.com/a.jpg"])
})

test("an address of this machine or its network is asked nothing, at first or after a redirect", async () => {
  const send = through({
    "https://old.example.com/in": to("http://inside.example.com/admin"),
    "https://old.example.com/own": to("http://127.0.0.1:8080/"),
    "https://old.example.com/file": to("file:///etc/passwd"),
  })
  const private_ = (address: string) => ({
    problem: `resolves to ${address}, a private, loopback or link-local address`,
  })
  for (const [url, problem] of [
    ["http://inside.example.com/a.png", private_("10.0.0.5")],
    ["http://127.0.0.1/a.png", private_("127.0.0.1")],
    ["https://old.example.com/in", private_("10.0.0.5")],
    ["https://old.example.com/own", private_("127.0.0.1")],
    ["https://old.example.com/file", { problem: "is no http or https address" }],
    ["file:///etc/passwd", { problem: "is no http or https address" }],
    ["https://ada:secret@old.example.com/a.png", { problem: "has a password in its address" }],
    ["https://gone.example.com/a.png", { problem: "resolves to no address" }],
  ] as const) {
    asked.length = 0
    expect([url, await download(url, file, send)]).toEqual([url, problem])
    expect(asked.filter((line) => !line.startsWith("93."))).toEqual([])
  }
})

test("a busy answer and a broken line are tried again, a refusal is not", async () => {
  const url = "https://old.example.com/a.png"
  const answers: Array<() => Response> = [
    () => new Response("", { status: 429, headers: { "retry-after": "7" } }),
    () => {
      throw new Error("the line is down")
    },
    () => new Response(PICTURE),
  ]
  const waits: number[] = []
  const wait = async (ms: number) => void waits.push(ms)
  expect(await download(url, file, through({ [url]: () => answers.shift()!() }), { wait })).toMatchObject({
    type: "image/png",
  })
  expect(waits).toEqual([7000, 1000])
  expect(await download(url, file, through({ [url]: () => new Response("", { status: 503 }) }), { wait })).toEqual({
    problem: "answered 503",
  })
  expect(waits).toHaveLength(5)
  await download("http://inside.example.com/a.png", file, through({}), { wait })
  expect(waits).toHaveLength(5)
  await rm(file, { force: true })
})

test("no wait between two tries is longer than the time a file has left", async () => {
  const url = "https://old.example.com/a.png"
  const busy = () => new Response("", { status: 429, headers: { "retry-after": "60" } })
  const waits: number[] = []
  const wait = async (ms: number) => void waits.push(ms)
  await download(url, file, through({ [url]: busy }), { wait, timeMax: 30_000 })
  expect(waits).toHaveLength(3)
  expect(Math.max(...waits)).toBeLessThanOrEqual(30_000)
})

test("a file that is too large, too slow, not there or no media leaves nothing behind", async () => {
  const endless = () =>
    new Response(new ReadableStream({ pull: (controller) => controller.enqueue(new Uint8Array(1000)) }))
  const url = "https://old.example.com/a"
  const get = (answer: () => Response, limits = {}) => download(url, file, through({ [url]: answer }), limits)
  expect(await get(endless, { bytesMax: 2_000_000 })).toEqual({ problem: "is larger than 2 MB" })
  expect(
    await get(() => new Response("x", { headers: { "content-length": "3000000" } }), { bytesMax: 2_000_000 }),
  ).toEqual({ problem: "is larger than 2 MB" })
  expect(await get(to("/a"))).toEqual({ problem: "redirects more than 5 times" })
  expect(await get(() => new Response("", { status: 404 }))).toEqual({ problem: "answered 404" })
  expect(await get(() => new Response("<!doctype html><script>x</script>"))).toEqual({
    problem: "is no picture, video, audio or PDF by its content",
  })
  const silent: Send = (_url, init) =>
    new Promise((_resolve, reject) => init.signal!.addEventListener("abort", () => reject(init.signal!.reason)))
  expect(await download(url, file, silent, { timeMax: 1 })).toEqual({
    problem: `took longer than ${1 / 60_000} minutes`,
  })
  expect(await readdir(dir)).toEqual([])
})
