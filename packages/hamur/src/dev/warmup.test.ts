import { expect, test } from "bun:test"
import { warmup, type WarmupOptions } from "./warmup.ts"

const SHELL =
  '<!doctype html><html><head><script type="module" crossorigin src="/_bun/client/index-00aa11.js" data-bun-dev-server-script></script></head><body></body></html>'

function recorder(answer: (path: string) => Response | Promise<Response>, extra: Partial<WarmupOptions> = {}) {
  const sent: { path: string; headers: Record<string, string>; redirect: string | undefined }[] = []
  const lines: string[] = []
  const controller = new AbortController()
  const options: WarmupOptions = {
    origin: new URL("http://localhost:3000/"),
    shell: "/_hamur/shell",
    baseURL: "/",
    paths: [],
    signal: controller.signal,
    debug: (line) => void lines.push(line),
    fetch: async (url, init) => {
      sent.push({
        path: url.pathname + url.search,
        headers: init.headers as Record<string, string>,
        redirect: init.redirect,
      })
      return answer(url.pathname)
    },
    ...extra,
  }
  return { sent, lines, controller, options }
}

test("the shell, the client entry it names and each listed path are requested in order, with the warmup header", async () => {
  const { sent, lines, options } = recorder((path) => new Response(path === "/_hamur/shell" ? SHELL : "ok"), {
    baseURL: "/app/",
    paths: ["/", "/about?tab=1"],
  })
  await warmup(options)
  expect(sent.map((entry) => entry.path)).toEqual([
    "/_hamur/shell",
    "/_bun/client/index-00aa11.js",
    "/app/",
    "/app/about?tab=1",
  ])
  for (const entry of sent)
    expect(entry).toMatchObject({ headers: { accept: "text/html", "x-hamur-warmup": "1" }, redirect: "manual" })
  expect(lines).toEqual([])
})

test("a failing request logs one debug line and the next one goes on", async () => {
  const { sent, lines, options } = recorder(
    (path) => {
      if (path === "/missing") return new Response("no", { status: 404 })
      if (path === "/boom") throw new Error("socket closed")
      return new Response(path === "/_hamur/shell" ? SHELL : "ok")
    },
    { paths: ["/missing", "/boom", "/about"] },
  )
  await warmup(options)
  expect(sent.map((entry) => entry.path).slice(2)).toEqual(["/missing", "/boom", "/about"])
  expect(lines).toEqual(["Warmup /missing failed: status 404", "Warmup /boom failed: socket closed"])
})

test("a shell without a client script skips the entry, and a redirect is not a failure", async () => {
  const { sent, lines, options } = recorder(
    (path) =>
      path === "/_hamur/shell"
        ? new Response("<html></html>")
        : new Response(null, { status: 302, headers: { location: "/login" } }),
    { paths: ["/account"] },
  )
  await warmup(options)
  expect(sent.map((entry) => entry.path)).toEqual(["/_hamur/shell", "/account"])
  expect(lines).toEqual([])
})

test("an abort mid-warmup stops the rest without a debug line or a rejection", async () => {
  let release!: () => void
  const held = new Promise<void>((done) => (release = done))
  const box: { controller?: AbortController } = {}
  const { sent, lines, controller, options } = recorder(
    async (path) => {
      if (path === "/_hamur/shell") return new Response(SHELL)
      await held
      box.controller!.abort()
      throw new DOMException("The operation was aborted.", "AbortError")
    },
    { paths: ["/a", "/b"] },
  )
  box.controller = controller
  const run = warmup(options)
  release()
  await expect(run).resolves.toBeUndefined()
  expect(sent.map((entry) => entry.path)).toEqual(["/_hamur/shell", "/_bun/client/index-00aa11.js"])
  expect(lines).toEqual([])
})
