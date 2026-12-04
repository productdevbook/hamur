import { afterEach, beforeEach, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { DiagnosticError, type HamurContext } from "hamur/kit"
import { resolveOptions } from "../options.ts"
import {
  bundleScripts,
  cacheFileOf,
  cachedScript,
  downloadScript,
  integrityOf,
  matchesIntegrity,
  setupBundle,
  stemOf,
  type BundleOptions,
  type Fetch,
} from "./bundle.ts"

const MiB = 1024 * 1024
const SOURCE = "window.widget = 1;\n"

let cacheDir: string

beforeEach(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), "hamur-scripts-bundle-"))
})

afterEach(async () => {
  await rm(cacheDir, { recursive: true, force: true })
})

function serve(routes: Record<string, () => Response>): Fetch & { calls: Array<{ url: string; init: RequestInit }> } {
  const calls: Array<{ url: string; init: RequestInit }> = []
  const fetch = async (url: string, init: RequestInit) => {
    calls.push({ url, init })
    return routes[url]?.() ?? new Response("not found", { status: 404 })
  }
  return Object.assign(fetch, { calls })
}

const offline: Fetch = () => Promise.reject(new Error("the network was used"))

const failure = async (run: Promise<unknown>): Promise<string> => {
  try {
    await run
  } catch (error) {
    return error instanceof DiagnosticError ? `${error.code} ${error.text}` : (error as Error).message
  }
  throw new Error("it passed")
}

async function sha384(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-384", new TextEncoder().encode(text)))
  return `sha384-${btoa(String.fromCharCode(...digest))}`
}

function options(
  fetch: Fetch,
  more: Partial<BundleOptions> = {},
): BundleOptions & { emitted: Array<{ name: string; text: string }>; warnings: string[] } {
  const emitted: Array<{ name: string; text: string }> = []
  const warnings: string[] = []
  return {
    cacheDir,
    fetch,
    fallback: false,
    emit: async ({ name, source }) => {
      emitted.push({ name, text: new TextDecoder().decode(source) })
      return `/_hamur/${name.replace(/\.js$/, "")}-0000abcd.js`
    },
    warn: (message) => void warnings.push(message),
    emitted,
    warnings,
    ...more,
  }
}

test("the cache: a URL is downloaded once into <cacheDir>/scripts/<SHA-256 of the URL>.js, and a later build reads it without a request", async () => {
  const url = "https://cdn.test/widget.js"
  const fetch = serve({ [url]: () => new Response(SOURCE) })
  const first = await cachedScript(url, cacheDir, { fetch })
  const hex = Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url))), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("")
  expect(first.file).toBe(join(cacheDir, "scripts", `${hex}.js`))
  expect(cacheFileOf(cacheDir, url)).toBe(first.file)
  expect(await readFile(first.file, "utf8")).toBe(SOURCE)
  expect(await readdir(join(cacheDir, "scripts"))).toEqual([`${hex}.js`])
  const second = await cachedScript(url, cacheDir, { fetch: offline })
  expect(new TextDecoder().decode(second.bytes)).toBe(SOURCE)
  expect(fetch.calls.map((call) => [call.url, call.init.redirect])).toEqual([[url, "manual"]])
})

test("the hash: integrity is sha384- and the base64 of the file's SHA-384", async () => {
  expect(integrityOf(new TextEncoder().encode(SOURCE))).toBe(await sha384(SOURCE))
})

test("emit: each URL is emitted once as <stem>.js, and the table maps the remote URL to { src, integrity } in the order of scripts.bundle", async () => {
  const fetch = serve({
    "https://plausible.io/js/script.hash.js": () => new Response(SOURCE),
    "https://www.googletagmanager.com/gtag/js?id=G-A": () => new Response("gtag();"),
  })
  const run = options(fetch)
  const { table, files } = await bundleScripts(
    ["https://www.googletagmanager.com/gtag/js?id=G-A", "https://plausible.io/js/script.hash.js"],
    run,
  )
  expect(run.emitted).toEqual([
    { name: "js.js", text: "gtag();" },
    { name: "script-hash.js", text: SOURCE },
  ])
  expect(Object.keys(table)).toEqual([
    "https://www.googletagmanager.com/gtag/js?id=G-A",
    "https://plausible.io/js/script.hash.js",
  ])
  expect(table["https://plausible.io/js/script.hash.js"]).toEqual({
    src: "/_hamur/script-hash-0000abcd.js",
    integrity: await sha384(SOURCE),
  })
  expect(files).toEqual([
    cacheFileOf(cacheDir, "https://www.googletagmanager.com/gtag/js?id=G-A"),
    cacheFileOf(cacheDir, "https://plausible.io/js/script.hash.js"),
  ])
  const cdn = await bundleScripts(
    ["https://plausible.io/js/script.hash.js"],
    options(offline, { crossorigin: "anonymous" }),
  )
  expect(cdn.table["https://plausible.io/js/script.hash.js"]?.crossorigin).toBe("anonymous")
})

test("stemOf names the file after the URL's last path segment", () => {
  expect(stemOf("https://plausible.io/js/script.outbound-links.js")).toBe("script-outbound-links")
  expect(stemOf("https://www.clarity.ms/tag/abc123")).toBe("abc123")
  expect(stemOf("https://js.stripe.com/v3/")).toBe("v3")
  expect(stemOf("https://cdn.test/")).toBe("script")
})

test("a failed download fails the build with its status", async () => {
  const fetch = serve({ "https://cdn.test/a.js": () => new Response("busy", { status: 503 }) })
  expect(await failure(bundleScripts(["https://cdn.test/a.js"], options(fetch)))).toBe(
    'HAMUR_E6305 scripts.bundle "https://cdn.test/a.js": could not download (503)',
  )
  const thrown: Fetch = () => Promise.reject(new TypeError("getaddrinfo ENOTFOUND cdn.test"))
  expect(await failure(bundleScripts(["https://cdn.test/a.js"], options(thrown)))).toBe(
    'HAMUR_E6305 scripts.bundle "https://cdn.test/a.js": could not download (getaddrinfo ENOTFOUND cdn.test)',
  )
  expect(await readdir(cacheDir)).toEqual([])
})

test("bundleFallback keeps the remote URL: no row in the table, and the log line", async () => {
  const fetch = serve({
    "https://cdn.test/a.js": () => new Response("busy", { status: 503 }),
    "https://cdn.test/b.js": () => new Response(SOURCE),
  })
  const run = options(fetch, { fallback: true })
  const { table } = await bundleScripts(["https://cdn.test/a.js", "https://cdn.test/b.js"], run)
  expect(Object.keys(table)).toEqual(["https://cdn.test/b.js"])
  expect(run.warnings).toEqual(["could not bundle https://cdn.test/a.js: 503; the remote URL is used"])
})

test("a redirect is followed only to an https URL", async () => {
  const fetch = serve({
    "https://cdn.test/latest.js": () => new Response(null, { status: 302, headers: { location: "/v2/a.js" } }),
    "https://cdn.test/v2/a.js": () => new Response(SOURCE),
    "https://cdn.test/plain.js": () =>
      new Response(null, { status: 301, headers: { location: "http://cdn.test/a.js" } }),
    "https://cdn.test/loop.js": () =>
      new Response(null, { status: 307, headers: { location: "https://cdn.test/loop.js" } }),
  })
  expect(new TextDecoder().decode(await downloadScript("https://cdn.test/latest.js", { fetch }))).toBe(SOURCE)
  expect(await failure(downloadScript("https://cdn.test/plain.js", { fetch }))).toBe(
    "redirected to http://cdn.test/a.js, which is not https",
  )
  expect(await failure(downloadScript("https://cdn.test/loop.js", { fetch }))).toBe("more than 5 redirects")
})

test("a file over the size cap is refused, by its content-length or while it streams", async () => {
  const declared: Fetch = async () =>
    new Response(new ReadableStream({ start: (controller) => controller.close() }), {
      headers: { "content-length": String(6 * MiB) },
    })
  expect(await failure(downloadScript("https://cdn.test/a.js", { fetch: declared }))).toBe("larger than 5 MiB")
  const endless: Fetch = async () =>
    new Response(new ReadableStream({ pull: (controller) => controller.enqueue(new Uint8Array(64 * 1024)) }))
  expect(await failure(downloadScript("https://cdn.test/a.js", { fetch: endless, limit: MiB }))).toBe(
    "larger than 1 MiB",
  )
})

test("a download that does not finish in time fails with the timeout", async () => {
  const hanging: Fetch = (_url, init) =>
    new Promise<Response>((_resolve, reject) =>
      init.signal!.addEventListener("abort", () => reject(init.signal!.reason)),
    )
  expect(await failure(downloadScript("https://cdn.test/a.js", { fetch: hanging, timeout: 50 }))).toBe(
    "timed out after 0.05 s",
  )
})

test("hamur dev bundles nothing: setupBundle adds no build:before hook there", () => {
  const run = (dev: boolean) => {
    const hooked: string[] = []
    const hamur = {
      options: { dev },
      hooks: { hook: (name: string) => void hooked.push(name) },
    } as unknown as HamurContext
    setupBundle(resolveOptions({ bundle: ["https://cdn.test/a.js"] }), hamur, {}, { table: {}, sources: {} })
    return hooked
  }
  expect(run(true)).toEqual(["modules:done"])
  expect(run(false)).toEqual(["modules:done", "build:before"])
})

test("an empty body or an HTML page is a failed download: not cached, and it follows bundleFallback", async () => {
  const fetch = serve({
    "https://cdn.test/empty.js": () => new Response(""),
    "https://cdn.test/login.js": () =>
      new Response("<!doctype html><p>Sign in</p>", { headers: { "content-type": "text/html; charset=utf-8" } }),
  })
  expect(await failure(bundleScripts(["https://cdn.test/empty.js"], options(fetch)))).toBe(
    'HAMUR_E6305 scripts.bundle "https://cdn.test/empty.js": could not download (200, an empty body)',
  )
  expect(await failure(bundleScripts(["https://cdn.test/login.js"], options(fetch)))).toBe(
    'HAMUR_E6305 scripts.bundle "https://cdn.test/login.js": could not download (200, an HTML page)',
  )
  expect(await readdir(cacheDir)).toEqual([])
  const run = options(fetch, { fallback: true })
  expect((await bundleScripts(["https://cdn.test/login.js"], run)).table).toEqual({})
  expect(run.warnings).toEqual([
    "could not bundle https://cdn.test/login.js: 200, an HTML page; the remote URL is used",
  ])
})

test("a configured integrity the downloaded file does not match fails the build, bundleFallback or not; a matching one in any algorithm passes", async () => {
  const fetch = serve({ "https://cdn.test/a.js": () => new Response(SOURCE) })
  const sha256 = `sha256-${btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(SOURCE)))))}`
  const pinned = await bundleScripts(
    ["https://cdn.test/a.js"],
    options(fetch, { pins: { "https://cdn.test/a.js": [sha256, await sha384(SOURCE)] } }),
  )
  expect(pinned.table["https://cdn.test/a.js"]?.integrity).toBe(await sha384(SOURCE))
  const wrong = await sha384("window.other = 1;\n")
  for (const fallback of [false, true]) {
    expect(
      await failure(
        bundleScripts(
          ["https://cdn.test/a.js"],
          options(fetch, { fallback, pins: { "https://cdn.test/a.js": [wrong] } }),
        ),
      ),
    ).toBe(
      `HAMUR_E6306 scripts.bundle "https://cdn.test/a.js": the downloaded file does not match the integrity "${wrong}"`,
    )
  }
})

test("matchesIntegrity follows Subresource Integrity: the strongest algorithm given decides, and no known algorithm matches nothing", async () => {
  const bytes = new TextEncoder().encode(SOURCE)
  const good = await sha384(SOURCE)
  expect(matchesIntegrity(good, bytes)).toBe(true)
  expect(matchesIntegrity(`sha384-wrong ${good}`, bytes)).toBe(true)
  expect(matchesIntegrity(`${good} sha512-wrong`, bytes)).toBe(false)
  expect(matchesIntegrity("md5-abc", bytes)).toBe(false)
})

test("a proxied entry's copy is rewritten before its SHA-384: the integrity matches the emitted file, and the row keeps the pairs", async () => {
  const url = "https://www.googletagmanager.com/gtag/js?id=G-A"
  const remote =
    'send("https://www.google-analytics.com/g/collect");send("https://region1.google-analytics.com/g/collect");\n'
  const pairs: Array<[string, string]> = [
    ["https://www.google-analytics.com", "/_hamur/scripts/p/ga"],
    ["https://region1.google-analytics.com", "/_hamur/scripts/p/ga"],
  ]
  const run = options(serve({ [url]: () => new Response(remote) }), { rewrites: { [url]: pairs } })
  const { table } = await bundleScripts([url], run)
  const emitted = run.emitted[0]!.text
  expect(emitted).toBe('send("/_hamur/scripts/p/ga/g/collect");send("/_hamur/scripts/p/ga/g/collect");\n')
  expect(table[url]!.integrity).toBe(await sha384(emitted))
  expect(table[url]!.integrity).not.toBe(await sha384(remote))
  expect(table[url]!.rewrite).toEqual(pairs)
  expect(new TextDecoder().decode(await readFile(cacheFileOf(cacheDir, url)))).toBe(remote)
})
