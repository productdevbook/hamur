import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { request } from "node:http"
import type { Server } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { rawRoutes, socket } from "../../../../tests/utils/route.ts"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { validateConfig } from "../config/validate.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { claimUnixSocket, listenUrl, resolveHttps, unixSocketPath } from "./listen.ts"
import { listenNode, nodeListener, nodeUpgradeListener } from "./node.ts"
import { nodeWebSockets } from "./node-ws.ts"

let dir: string
let keyFile: string
let certFile: string
const apps: FakeApp[] = []

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), "hamur-listen-"))
  keyFile = join(dir, "key.pem")
  certFile = join(dir, "cert.pem")
  const made = Bun.spawnSync(
    [
      "openssl",
      "req",
      "-x509",
      "-newkey",
      "rsa:2048",
      "-nodes",
      "-keyout",
      keyFile,
      "-out",
      certFile,
      "-subj",
      "/CN=localhost",
      "-days",
      "2",
    ],
    { stderr: "pipe" },
  )
  expect(made.exitCode).toBe(0)
})

afterAll(async () => {
  await Promise.all(apps.map((app) => app.cleanup()))
  await rm(dir, { recursive: true, force: true })
})

async function until<T>(
  check: () => Promise<T | false | undefined> | T | false | undefined,
  what: string,
  ms = 30_000,
): Promise<T> {
  const deadline = performance.now() + ms
  while (performance.now() < deadline) {
    const value = await check()
    if (value) return value
    await Bun.sleep(25)
  }
  throw new Error(`${what} did not happen within ${ms} ms`)
}

/** A process that listens on `path` and is killed with SIGKILL, so the socket file stays behind. */
async function staleSocket(path: string): Promise<void> {
  const child = track(
    Bun.spawn(["node", "-e", "require('net').createServer().listen(process.argv[1], () => console.log('up'))", path], {
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  await until(() => existsSync(path), "the socket file")
  child.kill("SIGKILL")
  await child.exited
  expect(existsSync(path)).toBe(true)
}

describe("resolveHttps and unixSocketPath", () => {
  test("PEM text is kept, a path is read, and the env wins over server.https", async () => {
    const pemText = "-----BEGIN CERTIFICATE-----\nAAAA\n-----END CERTIFICATE-----\n"
    expect(resolveHttps({}, undefined)).toBeUndefined()
    expect(resolveHttps({}, { key: pemText, cert: pemText, passphrase: "pw" })).toEqual({
      key: pemText,
      cert: pemText,
      passphrase: "pw",
    })
    const read = resolveHttps({}, { key: keyFile, cert: certFile, ca: certFile })
    expect(read?.key).toContain("-----BEGIN")
    expect(read?.ca).toContain("-----BEGIN CERTIFICATE-----")
    const env = resolveHttps(
      { HAMUR_SSL_KEY: keyFile, HAMUR_SSL_CERT: certFile },
      { key: "/nowhere/key.pem", cert: "/nowhere/cert.pem" },
    )
    expect(env?.cert).toContain("-----BEGIN CERTIFICATE-----")
  })

  test("a path that cannot be read, and a key without a cert, fail", () => {
    expect(() => resolveHttps({ HAMUR_SSL_KEY: "-----BEGIN X-----", HAMUR_SSL_CERT: "/etc/x.pem" })).toThrow(
      /^server\.https\.cert: cannot read \/etc\/x\.pem: .+/,
    )
    expect(() => resolveHttps({ HAMUR_SSL_KEY: "-----BEGIN X-----" })).toThrow(
      "server.https needs both a key and a cert (cert is missing; set HAMUR_SSL_CERT or server.https.cert)",
    )
  })

  test("HAMUR_UNIX_SOCKET wins over server.unix", () => {
    expect(unixSocketPath({}, undefined)).toBeUndefined()
    expect(unixSocketPath({}, "/a.sock")).toBe("/a.sock")
    expect(unixSocketPath({ HAMUR_UNIX_SOCKET: "/b.sock" }, "/a.sock")).toBe("/b.sock")
  })
})

describe("claimUnixSocket", () => {
  test("a stale socket file is removed, a live one is kept and refused, a plain file is refused", async () => {
    const stale = join(dir, "stale.sock")
    await staleSocket(stale)
    await claimUnixSocket(stale)
    expect(existsSync(stale)).toBe(false)
    await claimUnixSocket(stale)

    const live = join(dir, "live.sock")
    const server = Bun.serve({ unix: live, fetch: () => new Response("ok") })
    await expect(claimUnixSocket(live)).rejects.toThrow(`unix socket ${live} is in use`)
    expect(existsSync(live)).toBe(true)
    await server.stop(true)

    const plain = join(dir, "plain.txt")
    await writeFile(plain, "x")
    await expect(claimUnixSocket(plain)).rejects.toThrow(`unix socket ${plain} exists and is not a socket`)
    expect(existsSync(plain)).toBe(true)
  })
})

describe("config validation", () => {
  test("server.https and server.unix messages", () => {
    expect(
      validateConfig({
        server: { https: { key: "k", cert: "c", ca: "a", passphrase: "p" }, unix: "/a.sock" },
      } as never),
    ).toEqual([])
    expect(validateConfig({ server: { https: "x" } } as never)).toEqual([
      'server.https must be { key, cert, ca?, passphrase? } (got "x")',
    ])
    expect(validateConfig({ server: { https: { key: "k", cert: "", pfx: "p", ca: 1 } } } as never)).toEqual([
      "server.https.pfx is not an option; use key, cert, ca or passphrase",
      'server.https.cert must be PEM text or a file path (got "")',
      "server.https.ca must be a string (got 1)",
    ])
    expect(validateConfig({ server: { unix: 5 } } as never)).toEqual([
      "server.unix must be a non-empty string path (got 5)",
    ])
  })
})

describe("a node server over HTTPS keeps WebSocket upgrades", () => {
  test("wss echoes and https answers", async () => {
    const handler = createAppHandler({
      routes: [],
      adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
      rootId: "r",
      serverRoutes: rawRoutes([
        {
          name: "ws-echo",
          path: "/ws",
          websocket: true,
          handler: async () => ({ default: socket({ message: (peer, message) => peer.send(message as string) }) }),
        },
      ]),
    })
    const sockets = nodeWebSockets({ maxPayload: 65_536 })
    const tls = resolveHttps({}, { key: keyFile, cert: certFile })!
    const port = freePort()
    const server: Server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" }, {}, { tls })
    server.on("upgrade", nodeUpgradeListener(handler, sockets))
    await new Promise((resolve) => server.once("listening", resolve))
    try {
      const ws = new WebSocket(`wss://127.0.0.1:${port}/ws`, { tls: { rejectUnauthorized: false } } as never)
      const echoed = new Promise<string>((resolve, reject) => {
        ws.onopen = () => ws.send("ping")
        ws.onmessage = ({ data }) => resolve(String(data))
        ws.onerror = () => reject(new Error("wss failed"))
      })
      expect(await echoed).toBe("ping")
      ws.close()
    } finally {
      sockets.destroyAll()
      server.closeAllConnections()
      await new Promise((resolve) => server.close(resolve))
      await handler.close()
    }
  }, 30_000)
})

interface Started {
  output(): string
  exited: Promise<number>
  stop(): Promise<void>
}

function start(runtime: "bun" | "node", root: string, env: Record<string, string>): Started {
  const child = track(
    Bun.spawn([runtime, join(root, ".output/server/index.mjs")], {
      cwd: root,
      env: { ...process.env, HOST: "127.0.0.1", PORT: String(freePort()), ...env },
      stdout: "pipe",
      stderr: "pipe",
    }),
  )
  let text = ""
  const decoder = new TextDecoder()
  for (const stream of [child.stdout, child.stderr]) {
    void (async () => {
      for await (const chunk of stream) text += decoder.decode(chunk)
    })()
  }
  return {
    output: () => text,
    exited: child.exited,
    stop: async () => {
      child.kill()
      await child.exited
    },
  }
}

describe("the bun server on a port in use", () => {
  let root: string

  beforeAll(async () => {
    const app = await createApp(
      { "/api/ping": `export default () => ({ ok: true });` },
      `export default { framework: "fake", preset: "bun" };`,
    )
    apps.push(app)
    root = app.root
    await build(await createContext({ rootDir: root }))
  }, 120_000)

  test("a second server stops with the port in its message and the first keeps answering", async () => {
    const port = freePort()
    const first = start("bun", root, { PORT: String(port) })
    try {
      const url = `http://127.0.0.1:${port}/api/ping`
      await until(() => fetch(url).catch(() => undefined), `bun answering:\n${first.output()}`)
      const second = start("bun", root, { PORT: String(port) })
      expect(await second.exited).toBe(1)
      expect(second.output()).toContain(`Port ${port} is in use; pick another with PORT`)
      for (let i = 0; i < 20; i++) expect((await fetch(url)).status).toBe(200)
    } finally {
      await first.stop()
    }
  }, 60_000)
})

function viaSocket(runtime: "bun" | "node", socketPath: string): Promise<{ status: number; body: string }> {
  if (runtime === "bun")
    return fetch("http://x/api/ping", { unix: socketPath } as RequestInit).then(async (response) => ({
      status: response.status,
      body: await response.text(),
    }))
  return new Promise((resolve, reject) => {
    const req = request({ socketPath, path: "/api/ping" }, (res) => {
      let body = ""
      res.on("data", (chunk) => (body += chunk))
      res.on("end", () => resolve({ status: res.statusCode!, body }))
    })
    req.on("error", reject)
    req.end()
  })
}

for (const runtime of ["bun", "node"] as const) {
  describe(`${runtime} serves HTTPS and a Unix socket`, () => {
    let root: string
    let broken: string

    beforeAll(async () => {
      const files = { "/api/ping": `export default () => ({ ok: true });` }
      const plain = await createApp(files, `export default { framework: "fake", preset: "${runtime}" };`)
      const unreadable = await createApp(
        files,
        `export default { framework: "fake", preset: "${runtime}", server: { https: { key: "/nowhere/key.pem", cert: "/nowhere/cert.pem" } } };`,
      )
      apps.push(plain, unreadable)
      root = plain.root
      broken = unreadable.root
      for (const rootDir of [root, broken]) await build(await createContext({ rootDir }))
    }, 120_000)

    test("HAMUR_SSL_KEY and HAMUR_SSL_CERT answer over https and win over server.https", async () => {
      const port = freePort()
      const server = start(runtime, broken, { PORT: String(port), HAMUR_SSL_KEY: keyFile, HAMUR_SSL_CERT: certFile })
      try {
        const response = await until(
          () =>
            fetch(`https://127.0.0.1:${port}/api/ping`, { tls: { rejectUnauthorized: false } }).catch(() => undefined),
          `${runtime} answering over https:\n${server.output()}`,
        )
        expect(response.status).toBe(200)
        expect(await response.json()).toEqual({ ok: true })
      } finally {
        await server.stop()
      }
    }, 60_000)

    test("a server.https path that cannot be read stops the start", async () => {
      const server = start(runtime, broken, {})
      expect(await server.exited).not.toBe(0)
      expect(server.output()).toContain("server.https.key: cannot read /nowhere/key.pem:")
    }, 60_000)

    test("HAMUR_UNIX_SOCKET answers on the socket and a live one refuses a second server", async () => {
      const path = join(dir, `${runtime}-live.sock`)
      const first = start(runtime, root, { HAMUR_UNIX_SOCKET: path })
      try {
        const answer = await until(
          () => viaSocket(runtime, path).catch(() => undefined),
          `${runtime} answering on the socket:\n${first.output()}`,
        )
        expect(answer).toEqual({ status: 200, body: '{"ok":true}' })
        const second = start(runtime, root, { HAMUR_UNIX_SOCKET: path })
        expect(await second.exited).not.toBe(0)
        expect(second.output()).toContain(`unix socket ${path} is in use`)
        expect(existsSync(path)).toBe(true)
        expect((await viaSocket(runtime, path)).status).toBe(200)
      } finally {
        await first.stop()
      }
    }, 60_000)

    test("a stale socket file is removed at start", async () => {
      const path = join(dir, `${runtime}-stale.sock`)
      await staleSocket(path)
      const server = start(runtime, root, { HAMUR_UNIX_SOCKET: path })
      try {
        const answer = await until(
          () => viaSocket(runtime, path).catch(() => undefined),
          `${runtime} answering on the stale path:\n${server.output()}`,
        )
        expect(answer.status).toBe(200)
      } finally {
        await server.stop()
      }
    }, 60_000)
  })
}

test("listenUrl names localhost for an unset or wildcard host and brackets a bare IPv6 host once", () => {
  expect([
    listenUrl(false, undefined, 3000),
    listenUrl(false, "0.0.0.0", 1),
    listenUrl(true, "::", 2),
    listenUrl(false, "::1", 3),
    listenUrl(false, "[::1]", 4),
    listenUrl(false, "127.0.0.1", 5),
  ]).toEqual([
    "http://localhost:3000/",
    "http://localhost:1/",
    "https://localhost:2/",
    "http://[::1]:3/",
    "http://[::1]:4/",
    "http://127.0.0.1:5/",
  ])
})
