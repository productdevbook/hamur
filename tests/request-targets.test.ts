import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { createApp, linkPackages, serveOutput, type FakeApp, type ServedOutput } from "./utils/app.ts"
import { checkRecord, masked, type Answer } from "./utils/request-matrix.ts"
import { findWorkerd, serveWorkerd } from "./utils/workerd.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))
const MARK = "GUARDED"

const page = (text: string) => `export default () => "<h1>${text}</h1>";`
const files = {
  "app/pages/index.ts": page("home"),
  "app/pages/about.ts": page("about"),
  "app/pages/admin.ts": page(`${MARK} admin`),
  "app/pages/admin/users.ts": page(`${MARK} admin users`),
  "app/pages/office.ts": page(`${MARK} office`),
  "public/open.txt": "open file",
  "public/admin/secret.txt": `${MARK} admin file`,
  "public/office/secret.txt": `${MARK} office file`,
  "GET /api/users": `export default () => ({ users: [] });`,
  "GET /api/users/:id": `export default (event) => ({ id: event.params.id });`,
  "GET /admin/api": `export default () => ({ is: "${MARK} admin api" });`,
  "GET /office/api": `export default () => ({ is: "${MARK} office api" });`,
}
const routeRules = {
  "/admin/**": { basicAuth: { username: "admin", password: "a-literal-password" } },
  "/office/**": { ipRestriction: { deny: ["0.0.0.0/0", "::/0"] } },
}
const config = (preset: string) =>
  `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${preset}", routeRules: ${JSON.stringify(routeRules)} }));`

const HOST = "Host: app.example.com"

/** The first line and the headers of a request, written as they are but for `Connection: close`. */
interface Sent {
  line: string
  headers: string[]
}
const sent = (line: string, ...headers: string[]): Sent => ({ line, headers: headers.length ? headers : [HOST] })
const get = (target: string) => sent(`GET ${target} HTTP/1.1`, HOST)

const TARGETS = [
  "/api/users",
  "//api/users",
  "/api//users",
  "/api/users/",
  "/api/users//",
  "/api/users?",
  "/api/users?a=1",
  "/api/users#x",
  "/api/users;v=1",
  "/api/./users",
  "/api/%2e/users",
  "/api/x/../users",
  "/api/x/%2e%2e/users",
  "/api/x/%2E./users",
  "/api/x/..%2fusers",
  "/api\\users",
  "/api/%75sers",
  "/API/users",
  "/api/USERS",
  "/api/users/a%2Fb",
  "/api/users/a%2fb",
  "/api/users/a%2Eb",
  "/api/users/a%5Cb",
  "/api/users/%2e%2e",
  "/api/users/%2E",
  "/api/users/a+b%20c",
  "/api/users/a%00b",
  "/api/users/%C3%BC",
  "/api/users/ü",
  "/api/users/%FF",
  "/api/users/%E0%A4%A",
  "/api/users/%zz",
  "/api/users/%",
  "/api/users/a%25b",
  "/about",
  "//about",
  "/about/",
  "/about//",
  "/x/../about",
  "/x/%2e%2e/about",
  "/%61bout",
  "/About",
  "/about%2F",
  "/open.txt",
  "//open.txt",
  "/open.txt/",
  "/open%2etxt",
  "/open%2Etxt",
  "/x/%2e%2e/open.txt",
  "/OPEN.txt",
  "/",
  "//",
  "///",
  "/.",
  "/..",
  "/%2e%2e",
  "/../../package.json",
  "/%2e%2e/%2e%2e/package.json",
  "/..%2f..%2fpackage.json",
  "/%2e%2e%2fserver%2findex.mjs",
  "/nope",
  "/nope/%E0%A4%A",
  "about",
  "*",
  "http://app.example.com/about",
  "http://app.example.com/x/%2e%2e/about",
  "http://other.example.com/about",
  "https://app.example.com/about",
  "http://app.example.com",
]

const OTHERS: Sent[] = [
  ...["HEAD", "OPTIONS", "POST", "QUERY", "TRACE", "BREW", "get"].flatMap((method) =>
    ["/api/users", "/about"].map((target) => sent(`${method} ${target} HTTP/1.1`)),
  ),
  sent("OPTIONS * HTTP/1.1"),
  sent("CONNECT app.example.com:443 HTTP/1.1"),
  sent("GET /api/users HTTP/1.0"),
  sent("GET /api/users HTTP/1.1", "Accept: */*"),
  sent("GET /api/users HTTP/1.0", "Accept: */*"),
  sent("GET /api/users HTTP/1.1", "Host:"),
  sent("GET /api/users HTTP/1.1", "Host: a b"),
  sent("GET /api/users HTTP/1.1", "Host: app.example.com/x"),
  sent("GET /api/users HTTP/1.1", "Host: app.example.com:99999"),
  sent("GET /api/users HTTP/1.1", HOST, "Host: other.example.com"),
  sent("GET /about HTTP/1.1", HOST, "Accept: text/html"),
  sent("GET /nope HTTP/1.1", HOST, "Accept: text/html"),
  sent("GET /nope/%E0%A4%A HTTP/1.1", HOST, "Accept: text/html"),
]

/** Ways to write the path of a guarded folder and of what is in it. */
const guardedTargets = (folder: string): string[] => {
  const name = folder.slice(1)
  const coded = `%${name.charCodeAt(0).toString(16)}${name.slice(1)}`
  return [
    ...["", "/api", "/secret.txt"].flatMap((rest) => [
      `${folder}${rest}`,
      `/${folder}${rest}`,
      `/a/../${name}${rest}`,
      `/a/%2e%2e/${name}${rest}`,
      `/a/%2E%2e/${name}${rest}`,
      `/a/.%2e/${name}${rest}`,
      `/a/..%2f${name}${rest}`,
      `/a/..%5c${name}${rest}`,
      `/./${name}${rest}`,
      `/%2e/${name}${rest}`,
      `/${coded}${rest}`,
      `\\${name}${rest}`,
      `/a\\..\\${name}${rest}`,
      `/${name.toUpperCase()}${rest}`,
      `${folder}${rest}/`,
      `${folder}${rest}?a=1`,
      `${folder}${rest}#a`,
      `${folder}${rest};a=1`,
      `${folder}${rest}%00`,
      `${folder}${rest}%20`,
      `http://app.example.com${folder}${rest}`,
      `http://app.example.com/a/%2e%2e${folder}${rest}`,
    ]),
    ...["/api", "/secret.txt"].flatMap((rest) => [
      `${folder}/${rest}`,
      `${folder}/.${rest}`,
      `${folder}/x/..${rest}`,
      `${folder}/x/%2e%2e${rest}`,
      `${folder}%2f${rest.slice(1)}`,
      `${folder}%5c${rest.slice(1)}`,
      `${folder}\\${rest.slice(1)}`,
      `${folder}/%${rest.charCodeAt(1).toString(16)}${rest.slice(2)}`,
    ]),
    `${folder}.html`,
    `${folder}/index.html`,
    `${folder}/_payload.json`,
    `${folder}/%E0%A4%A`,
  ]
}

/** The bytes a server answers to a request written to its socket, up to the answer's end; a silent server is left after 3 s. */
async function answerTo(origin: string, { line, headers }: Sent): Promise<string> {
  const { hostname, port } = new URL(origin)
  const chunks: Uint8Array[] = []
  const { promise, resolve } = Promise.withResolvers<void>()
  const bodiless = line.startsWith("HEAD ")
  const socket = await Bun.connect({
    hostname,
    port: Number(port),
    socket: {
      data: (connection, chunk) => {
        chunks.push(chunk)
        if (complete(Buffer.concat(chunks).toString("latin1"), bodiless)) {
          connection.end()
          resolve()
        }
      },
      close: () => resolve(),
      error: () => resolve(),
    },
  })
  socket.write(`${[line, ...headers, "Connection: close"].join("\r\n")}\r\n\r\n`)
  const timer = setTimeout(() => socket.end(), 3000)
  await promise
  clearTimeout(timer)
  return Buffer.concat(chunks).toString("latin1")
}

/** Whether a response holds its whole answer (RFC 9112 §6.3); one without a length ends when the server closes. */
function complete(response: string, bodiless: boolean): boolean {
  const end = response.indexOf("\r\n\r\n")
  if (end === -1) return false
  const [status = "", ...lines] = response.slice(0, end).split("\r\n")
  const code = Number(status.split(" ")[1])
  if (bodiless || code === 204 || code === 304) return true
  const fields = new Map(
    lines.map((field): [string, string] => [
      field.slice(0, field.indexOf(":")).trim().toLowerCase(),
      field.slice(field.indexOf(":") + 1).trim(),
    ]),
  )
  const body = response.slice(end + 4)
  if (fields.get("transfer-encoding")?.toLowerCase() === "chunked") {
    let at = 0
    while (at < body.length) {
      const sizeEnd = body.indexOf("\r\n", at)
      const size = Number.parseInt(body.slice(at, sizeEnd), 16)
      if (sizeEnd === -1 || Number.isNaN(size)) return false
      if (size === 0) return body.includes("\r\n\r\n", sizeEnd)
      at = sizeEnd + 2 + size + 2
    }
    return false
  }
  const length = fields.get("content-length")
  return length !== undefined && body.length >= Number(length)
}

const RECORDED = ["content-type", "location", "allow", "www-authenticate"]

function answerOf(response: string): Answer {
  if (!response) return { lines: ["the connection closes without an answer"] }
  const end = response.indexOf("\r\n\r\n")
  const [status = "", ...fields] = response.slice(0, end === -1 ? undefined : end).split("\r\n")
  const headers = fields.map((field): [string, string] => [
    field.slice(0, field.indexOf(":")).toLowerCase(),
    field.slice(field.indexOf(":") + 1).trim(),
  ])
  let body = end === -1 ? "" : response.slice(end + 4)
  if (headers.some(([name, value]) => name === "transfer-encoding" && value === "chunked"))
    body = body.replace(/(?:^|\r\n)[0-9a-f]+\r\n/gi, "").replace(/\r\n$/, "")
  const heading = /<h1>.*?<\/h1>/s.exec(body)?.[0]
  const text = heading ?? (body.length > 200 ? "a document without a heading" : body)
  return {
    lines: [
      status,
      ...headers
        .filter(([name]) => RECORDED.includes(name))
        .map(([name, value]) => `${name}: ${masked(value)}`)
        .sort(),
      `body: ${masked(text).replaceAll("\n", " ") || "none"}`,
    ],
  }
}

const apps: Array<{ app?: FakeApp; served?: ServedOutput }> = []
afterAll(async () => {
  for (const { app, served } of apps) {
    await served?.stop()
    await app?.cleanup()
  }
})

for (const runtime of ["bun", "node", "workerd"] as const) {
  const title = runtime === "workerd" ? "the cloudflare preset in workerd" : `the ${runtime} preset`
  describe.skipIf(runtime === "workerd" && !findWorkerd())(`request targets written to the socket of ${title}`, () => {
    const state: { app?: FakeApp; served?: ServedOutput } = {}
    apps.push(state)
    beforeAll(async () => {
      if (runtime === "workerd") {
        state.app = await createApp(files, config("cloudflare"))
        await linkPackages(state.app.root)
        await build(await createContext({ rootDir: state.app.root }))
        state.served = await serveWorkerd(state.app.root)
        return
      }
      state.app = await createApp(files, config(runtime))
      await build(await createContext({ rootDir: state.app.root }))
      state.served = await serveOutput(state.app.root, runtime)
    }, 120_000)

    test("no spelling of a guarded path answers what is behind the rule", async () => {
      const { origin } = state.served!
      const open: string[] = []
      for (const target of ["/admin", "/office"].flatMap(guardedTargets))
        for (const accept of ["*/*", "text/html"]) {
          const { line, headers } = get(target)
          const answer = await answerTo(origin, { line, headers: [...headers, `Accept: ${accept}`] })
          if (answer.includes(MARK)) open.push(`${target} as ${accept}`)
        }
      expect(open).toEqual([])
      const credentials = `Authorization: Basic ${btoa("admin:a-literal-password")}`
      expect(await answerTo(origin, sent("GET /a/%2e%2e/admin/api HTTP/1.1", HOST, credentials))).toContain(MARK)
      expect(await answerTo(origin, sent("GET /admin/secret.txt HTTP/1.1", HOST, credentials))).toContain(MARK)
    }, 60_000)

    test("each target is answered as recorded", async () => {
      const { origin } = state.served!
      const answers = new Map<string, Answer>()
      for (const request of [
        ...TARGETS.map(get),
        ...["/admin", "/office"].flatMap(guardedTargets).map(get),
        ...OTHERS,
      ]) {
        const { line, headers } = request
        const given = headers.length === 1 && headers[0] === HOST ? "" : ` {${headers.join(", ")}}`
        answers.set(`${line.replace(/ HTTP\/1\.1$/, "")}${given}`, answerOf(await answerTo(origin, request)))
      }
      await checkRecord(`request-targets/${runtime}`, answers)
    }, 60_000)

    test.if(runtime === "node")(
      "a TRACE and a CONNECT end the connection, which the client left open",
      async () => {
        const { hostname, port } = new URL(state.served!.origin)
        const untilClosed = async (line: string): Promise<string> => {
          const chunks: Uint8Array[] = []
          const { promise, resolve } = Promise.withResolvers<void>()
          const socket = await Bun.connect({
            hostname,
            port: Number(port),
            socket: { data: (_, chunk) => void chunks.push(chunk), close: () => resolve(), error: () => resolve() },
          })
          socket.write(`${line}\r\n${HOST}\r\n\r\n`)
          await promise
          return Buffer.concat(chunks).toString("latin1")
        }
        const traced = (await untilClosed("TRACE /about HTTP/1.1")).toLowerCase()
        expect(traced).toStartWith("http/1.1 501 not implemented\r\n")
        expect(traced).toContain("\r\nconnection: close\r\n")
        expect(await untilClosed("CONNECT app.example.com:443 HTTP/1.1")).toBe(
          "HTTP/1.1 501 Not Implemented\r\nconnection: close\r\ncontent-length: 0\r\n\r\n",
        )
      },
      20_000,
    )
  })
}

describe("no guarded file is left where the platform serves files", () => {
  const PLATFORM_DIRS: Record<string, string> = {
    cloudflare: ".output/public",
    "cloudflare-pages": ".output/public",
    vercel: ".vercel/output/static",
    netlify: "dist",
    "netlify-edge": "dist",
    "aws-amplify": ".amplify-hosting/static",
  }
  for (const [preset, dir] of Object.entries(PLATFORM_DIRS))
    test(`${preset}: ${dir} holds nothing under /admin/ or /office/, and guarded-files.mjs lists both`, async () => {
      const app = await createApp(files, config(preset))
      apps.push({ app })
      await build(await createContext({ rootDir: app.root }), { buildRefused: preset === "aws-amplify" })
      const served = (await readdir(join(app.root, dir), { recursive: true })).map((name) =>
        name.replaceAll("\\", "/").toLowerCase(),
      )
      expect(served.filter((name) => /(^|\/)(admin|office)(\/|\.|$)/.test(name))).toEqual([])
      // the build imported the empty table when it prerendered
      const table = (await import(`${join(app.root, ".output/server/guarded-files.mjs")}?filled`)).default
      expect(Object.keys(table)).toEqual(expect.arrayContaining(["admin/secret.txt", "office/secret.txt"]))
    }, 120_000)
})
