import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { createSocket } from "node:dgram"
import { existsSync } from "node:fs"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { request } from "node:http"
import { request as httpsRequest } from "node:https"
import { connect as connectHttp2 } from "node:http2"
import type { Server } from "node:http"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { connect as connectTls } from "node:tls"
import { createApp, freePort, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"
import { rawRoutes, socket } from "../../../../tests/utils/route.ts"
import type { AdapterServerEntry } from "../adapter/types.ts"
import { build } from "../build/build.ts"
import { createContext } from "../build/context.ts"
import { validateConfig } from "../config/validate.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { eventHandler } from "../server/handler.ts"
import { sendRedirect } from "../server/utils.ts"
import { claimUnixSocket, listenUrl, resolveHttps, resolveProtocols, unixSocketPath } from "./listen.ts"
import { listenNode, nodeListener, nodeUpgradeListener } from "./node.ts"
import { nodeWebSockets } from "./node-ws.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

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
      /^HAMUR_E2159 server\.https\.cert: cannot read \/etc\/x\.pem: .+/,
    )
    expect(() => resolveHttps({ HAMUR_SSL_KEY: "-----BEGIN X-----" })).toThrow(
      "HAMUR_E2160 server.https needs both a key and a cert (cert is missing; set HAMUR_SSL_CERT or server.https.cert)",
    )
  })

  test("HAMUR_UNIX_SOCKET wins over server.unix", () => {
    expect(unixSocketPath({}, undefined)).toBeUndefined()
    expect(unixSocketPath({}, "/a.sock")).toBe("/a.sock")
    expect(unixSocketPath({ HAMUR_UNIX_SOCKET: "/b.sock" }, "/a.sock")).toBe("/b.sock")
  })
})

describe("claimUnixSocket", () => {
  test.skipIf(process.platform === "win32")(
    "a stale socket file is removed, a live one is kept and refused (skipped on Windows: node cannot listen on a socket file)",
    async () => {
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
    },
  )

  test("a plain file is refused", async () => {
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

describe("resolveProtocols", () => {
  const tls = { key: "k", cert: "c" }
  const plain = { tls: undefined, unix: undefined }

  test("both are off by default, the config turns them on and the env wins over it", () => {
    expect(resolveProtocols({}, undefined, plain)).toEqual({ http2: false, http3: false })
    expect(resolveProtocols({}, { http2: true }, plain)).toEqual({ http2: true, http3: false })
    expect(resolveProtocols({}, { http2: true, http3: true }, { tls, unix: undefined })).toEqual({
      http2: true,
      http3: true,
    })
    expect(resolveProtocols({ HAMUR_HTTP2: "0" }, { http2: true }, plain).http2).toBe(false)
    expect(resolveProtocols({ HAMUR_HTTP2: "false" }, { http2: true }, plain).http2).toBe(false)
    expect(resolveProtocols({ HAMUR_HTTP2: "1" }, { http2: false }, plain).http2).toBe(true)
    expect(resolveProtocols({ HAMUR_HTTP2: "true" }, undefined, plain).http2).toBe(true)
    expect(resolveProtocols({ HAMUR_HTTP3: "1" }, undefined, { tls, unix: undefined }).http3).toBe(true)
    expect(resolveProtocols({ HAMUR_HTTP3: "0" }, { http3: true }, plain).http3).toBe(false)
  })

  test("an empty variable is unset", () => {
    expect(resolveProtocols({ HAMUR_HTTP2: "" }, { http2: true }, plain).http2).toBe(true)
    expect(resolveProtocols({ HAMUR_HTTP3: "" }, undefined, plain).http3).toBe(false)
  })

  test("any other value of a variable stops the start", () => {
    expect(() => resolveProtocols({ HAMUR_HTTP3: "yes" }, undefined, plain)).toThrow(
      'HAMUR_E2161 HAMUR_HTTP3 must be 1, true, 0 or false (got "yes")',
    )
    expect(() => resolveProtocols({ HAMUR_HTTP2: "on" }, undefined, plain)).toThrow(
      'HAMUR_E2161 HAMUR_HTTP2 must be 1, true, 0 or false (got "on")',
    )
  })

  test("HTTP/3 without TLS and with a Unix socket stop the start with their codes", () => {
    expect(() => resolveProtocols({}, { http3: true }, plain)).toThrow(
      diagnostic("HAMUR_E2084", "HTTP/3 needs TLS; set server.https, or HAMUR_SSL_KEY and HAMUR_SSL_CERT"),
    )
    expect(() => resolveProtocols({ HAMUR_HTTP3: "1" }, undefined, { tls, unix: "/a.sock" })).toThrow(
      "HAMUR_E2085 HTTP/3 listens on UDP and cannot serve a Unix socket; remove HAMUR_UNIX_SOCKET and server.unix, or turn HTTP/3 off; see https://server.hamur.dev/errors/HAMUR_E2085",
    )
    expect(resolveProtocols({}, { http2: true }, plain).http2).toBe(true)
  })

  test("the config messages", () => {
    expect(validateConfig({ server: { http2: true, http3: false } } as never)).toEqual([])
    expect(validateConfig({ server: { http2: "yes" } } as never)).toEqual([
      'server.http2 must be a boolean (got "yes")',
    ])
    expect(validateConfig({ server: { http3: 1 } } as never)).toEqual(["server.http3 must be a boolean (got 1)"])
    expect(validateConfig({ server: { http3: true, unix: "/a.sock" } } as never)).toEqual([
      "server.http3 and server.unix cannot both be set: HTTP/3 listens on UDP and a Unix socket has no port",
    ])
    expect(validateConfig({ server: { http3: false, unix: "/a.sock" } } as never)).toEqual([])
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

test("a node server over HTTPS gives an https: request URL, so a redirect to its own origin is not external", async () => {
  const port = freePort()
  const origin = `https://127.0.0.1:${port}`
  const handler = createAppHandler({
    routes: [],
    adapter: { render: async () => ({ body: "" }) } as unknown as AdapterServerEntry,
    rootId: "r",
    serverRoutes: rawRoutes([
      {
        name: "go",
        path: "/go",
        handler: async () => ({ default: eventHandler((event) => sendRedirect(event, `${origin}/next`)) }),
      },
    ]),
  })
  const tls = resolveHttps({}, { key: keyFile, cert: certFile })!
  const server = listenNode(nodeListener(handler), { PORT: String(port), HOST: "127.0.0.1" }, {}, { tls })
  await new Promise((resolve) => server.once("listening", resolve))
  try {
    const answer = await fetch(`${origin}/go`, { redirect: "manual", tls: { rejectUnauthorized: false } })
    expect([answer.status, answer.headers.get("location")]).toEqual([302, `${origin}/next`])
  } finally {
    server.closeAllConnections()
    await new Promise((resolve) => server.close(resolve))
    await handler.close()
  }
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
  const drained = [child.stdout, child.stderr].map(async (stream) => {
    for await (const chunk of stream) text += decoder.decode(chunk)
  })
  return {
    output: () => text,
    exited: Promise.all([child.exited, ...drained]).then(([code]) => code),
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
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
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
      const plain = await createApp(
        files,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}" }));`,
      )
      const unreadable = await createApp(
        files,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "${runtime}", server: { https: { key: "/nowhere/key.pem", cert: "/nowhere/cert.pem" } } }));`,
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

    test.skipIf(process.platform === "win32")(
      "HAMUR_UNIX_SOCKET answers on the socket and a live one refuses a second server (skipped on Windows: node cannot listen on a socket file)",
      async () => {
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
      },
      60_000,
    )

    test.skipIf(process.platform === "win32")(
      "a stale socket file is removed at start (skipped on Windows: node cannot listen on a socket file)",
      async () => {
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
      },
      60_000,
    )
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

const PROTOCOL_FILES = {
  "/api/ping": `export default () => ({ ok: true });`,
  "/api/stream": `export default () => {
  const encoder = new TextEncoder();
  return new Response(
    new ReadableStream({
      async start(controller) {
        controller.enqueue(encoder.encode("data: one\\n\\n"));
        await new Promise((resolve) => setTimeout(resolve, 200));
        controller.enqueue(encoder.encode("data: two\\n\\n"));
        controller.close();
      },
    }),
    { headers: { "content-type": "text/event-stream" } },
  );
};`,
  "/api/hold": `import { appendFileSync } from "node:fs";
export default (event) => {
  const note = (line) => appendFileSync(process.env.ABORT_LOG, line + "\\n");
  const encoder = new TextEncoder();
  let timer;
  event.request.signal.addEventListener("abort", () => note("abort hold"));
  note("start hold");
  return new Response(
    new ReadableStream({
      start(controller) {
        timer = setInterval(() => controller.enqueue(encoder.encode("data: tick\\n\\n")), 100);
      },
      cancel() {
        clearInterval(timer);
      },
    }),
    { headers: { "content-type": "text/event-stream" } },
  );
};`,
  "/api/slow": `import { appendFileSync } from "node:fs";
export default async (event) => {
  const note = (line) => appendFileSync(process.env.ABORT_LOG, line + "\\n");
  const { signal } = event.request;
  note("start slow");
  await new Promise((resolve) => {
    signal.addEventListener("abort", () => (note("abort slow"), resolve()));
    setTimeout(resolve, 60000);
  });
  return { ok: true };
};`,
  "server/chat.ts": `import { defineHandler } from "hamur/server";
export const chat = defineHandler({ route: "/ws", websocket: { message(peer, message) { peer.send(\`echo \${message}\`); } } });
`,
  "server/index.ts": `export { chat } from "./chat.ts";\n`,
}

interface H2Answer {
  status: number
  body: string
  chunks: number
}

function h2Get(origin: string, path: string, headers: Record<string, string> = {}): Promise<H2Answer> {
  return new Promise((resolve, reject) => {
    const session = connectHttp2(origin, { rejectUnauthorized: false })
    session.on("error", reject)
    const req = session.request({ ":path": path, ...headers })
    let status = 0
    let body = ""
    let chunks = 0
    req.setEncoding("utf8")
    req.on("response", (head) => (status = Number(head[":status"])))
    req.on("data", (chunk: string) => {
      body += chunk
      chunks++
    })
    req.on("end", () => {
      session.close()
      resolve({ status, body, chunks })
    })
    req.on("error", reject)
    req.end()
  })
}

/** Opens `paths` on one connection, over HTTP/1.1 or HTTP/2, and keeps them open; the result closes the connection. */
function holdOpen(origin: string, paths: string[], version: "1.1" | "2"): () => void {
  const quiet = () => {}
  if (version === "2") {
    const session = connectHttp2(origin, { rejectUnauthorized: false })
    session.on("error", quiet)
    for (const path of paths) {
      const req = session.request({ ":path": path })
      req.on("error", quiet)
      req.resume()
      req.end()
    }
    return () => session.destroy()
  }
  const open = paths.map((path) => {
    const req = (origin.startsWith("https") ? httpsRequest : request)(`${origin}${path}`, {
      rejectUnauthorized: false,
      agent: false,
    } as never)
    req.on("error", quiet)
    req.on("response", (res) => res.resume())
    req.end()
    return req
  })
  return () => open.forEach((req) => req.destroy())
}

function alpnOf(port: number): Promise<string | false | null> {
  return new Promise((resolve, reject) => {
    const socket = connectTls({
      host: "127.0.0.1",
      port,
      ALPNProtocols: ["h2", "http/1.1"],
      rejectUnauthorized: false,
    })
    socket.once("secureConnect", () => {
      const protocol = socket.alpnProtocol
      socket.destroy()
      resolve(protocol)
    })
    socket.once("error", reject)
  })
}

function udpBind(port: number): Promise<string | undefined> {
  return new Promise((resolve) => {
    const socket = createSocket("udp4")
    socket.once("error", (error: NodeJS.ErrnoException) => {
      socket.close()
      resolve(error.code)
    })
    socket.bind(port, "127.0.0.1", () => {
      socket.close()
      resolve(undefined)
    })
  })
}

const curlVersion = (() => {
  try {
    return Bun.spawnSync(["curl", "--version"]).stdout.toString()
  } catch {
    return ""
  }
})()
const curlHasHttp3 = /\bHTTP3\b/.test(curlVersion)
const curlHasHttp2 = /\bHTTP2\b/.test(curlVersion)

function curlProtocol(flag: string, url: string): { version: string; body: string } {
  const done = Bun.spawnSync(["curl", "-sk", flag, "-w", "\n%{http_version}", "--max-time", "20", url], {
    stderr: "pipe",
  })
  const lines = done.stdout.toString().split("\n")
  expect(done.exitCode, done.stderr.toString()).toBe(0)
  return { version: lines.pop() ?? "", body: lines.join("\n") }
}

describe("the bun server with HTTP/2 and HTTP/3", () => {
  let root: string

  beforeAll(async () => {
    const app = await createApp(
      PROTOCOL_FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
    )
    apps.push(app)
    root = app.root
    await build(await createContext({ rootDir: root }))
  }, 120_000)

  const tlsEnv = () => ({ HAMUR_SSL_KEY: keyFile, HAMUR_SSL_CERT: certFile })

  async function running(env: Record<string, string>): Promise<{ port: number; server: Started }> {
    const port = freePort()
    const server = start("bun", root, { PORT: String(port), ...tlsEnv(), ...env })
    await until(
      () => fetch(`https://127.0.0.1:${port}/api/ping`, { tls: { rejectUnauthorized: false } }).catch(() => undefined),
      `bun answering:\n${server.output()}`,
    )
    return { port, server }
  }

  test("HAMUR_HTTP2=1 negotiates h2 and answers like HTTP/1.1 on the same port", async () => {
    const { port, server } = await running({ HAMUR_HTTP2: "1" })
    try {
      expect(await alpnOf(port)).toBe("h2")
      const over1 = await fetch(`https://127.0.0.1:${port}/api/ping`, { tls: { rejectUnauthorized: false } })
      const over2 = await h2Get(`https://127.0.0.1:${port}`, "/api/ping")
      expect(over2.status).toBe(over1.status)
      expect(over2.body).toBe(await over1.text())
    } finally {
      await server.stop()
    }
  }, 60_000)

  test("over h2 a wss echo works, an event stream arrives in chunks and the host check reads the authority", async () => {
    const { port, server } = await running({ HAMUR_HTTP2: "1", HAMUR_PREVIEW_HOSTS: '{"allowedHosts":[]}' })
    try {
      const ws = new WebSocket(`wss://127.0.0.1:${port}/ws`, { tls: { rejectUnauthorized: false } } as never)
      const echoed = new Promise<string>((resolve, reject) => {
        ws.onopen = () => ws.send("ping")
        ws.onmessage = ({ data }) => resolve(String(data))
        ws.onerror = () => reject(new Error("wss failed"))
      })
      expect(await echoed).toBe("echo ping")
      ws.close()
      const stream = await h2Get(`https://127.0.0.1:${port}`, "/api/stream")
      expect(stream.status).toBe(200)
      expect(stream.body).toBe("data: one\n\ndata: two\n\n")
      expect(stream.chunks).toBeGreaterThanOrEqual(2)
      const refused = await h2Get(`https://127.0.0.1:${port}`, "/api/ping", { ":authority": "evil.example" })
      expect(refused.status).toBe(403)
      expect((await h2Get(`https://127.0.0.1:${port}`, "/api/ping")).status).toBe(200)
    } finally {
      await server.stop()
    }
  }, 60_000)

  test("HTTP/2 off, ALPN does not pick h2", async () => {
    const { port, server } = await running({})
    try {
      expect(await alpnOf(port)).not.toBe("h2")
    } finally {
      await server.stop()
    }
  }, 60_000)

  test("HAMUR_HTTP2=1 without TLS answers a client with prior knowledge", async () => {
    const port = freePort()
    const server = start("bun", root, { PORT: String(port), HAMUR_HTTP2: "1" })
    try {
      const plain = await until(
        () => h2Get(`http://127.0.0.1:${port}`, "/api/ping").catch(() => undefined),
        `bun answering over h2c:\n${server.output()}`,
      )
      expect(plain.status).toBe(200)
    } finally {
      await server.stop()
    }
  }, 60_000)

  const forcedStops = [
    { name: "HTTP/1.1", tls: false, env: {}, version: "1.1" },
    { name: "HTTP/2 over TLS", tls: true, env: { HAMUR_HTTP2: "1" }, version: "2" },
    { name: "HTTP/2 without TLS", tls: false, env: { HAMUR_HTTP2: "1" }, version: "2" },
  ] as const

  for (const { name, tls, env, version } of forcedStops)
    test.skipIf(process.platform === "win32")(
      `over ${name}, closing the connections after the drain aborts the signal of a stream and a slow handler in flight (skipped on Windows: SIGTERM ends a process with no handler run)`,
      async () => {
        const log = join(dir, `abort-${version}-${tls}.log`)
        await writeFile(log, "")
        const port = freePort()
        const server = start("bun", root, { PORT: String(port), ...(tls ? tlsEnv() : {}), ...env, ABORT_LOG: log })
        const origin = `${tls ? "https" : "http"}://127.0.0.1:${port}`
        const noted = async () => (await Bun.file(log).text()).split("\n").filter(Boolean)
        let release = () => {}
        try {
          await until(
            () => fetch(`${origin}/api/ping`, { tls: { rejectUnauthorized: false } }).catch(() => undefined),
            `bun answering:\n${server.output()}`,
          )
          release = holdOpen(origin, ["/api/hold", "/api/slow"], version)
          await until(
            async () => (await noted()).length === 2,
            `both requests reaching their handlers:\n${server.output()}`,
          )
          await server.stop()
          expect((await noted()).sort()).toEqual(["abort hold", "abort slow", "start hold", "start slow"])
        } finally {
          release()
          await server.stop()
        }
      },
      60_000,
    )

  test("HAMUR_HTTP3=1 sends alt-svc over TCP and holds the UDP port; off, the port is free", async () => {
    const { port, server } = await running({ HAMUR_HTTP3: "1" })
    try {
      const response = await fetch(`https://127.0.0.1:${port}/api/ping`, { tls: { rejectUnauthorized: false } })
      expect(response.headers.get("alt-svc")).toBe(`h3=":${port}"; ma=86400`)
      expect(await udpBind(port)).toBe("EADDRINUSE")
    } finally {
      await server.stop()
    }
    const off = await running({})
    try {
      expect(await udpBind(off.port)).toBeUndefined()
    } finally {
      await off.server.stop()
    }
  }, 60_000)

  test.skipIf(!curlHasHttp2)(
    "curl gets HTTP/2 from the server (skipped without a curl built with HTTP/2)",
    async () => {
      const { port, server } = await running({ HAMUR_HTTP2: "1" })
      try {
        expect(curlProtocol("--http2", `https://127.0.0.1:${port}/api/ping`)).toEqual({
          version: "2",
          body: '{"ok":true}',
        })
      } finally {
        await server.stop()
      }
    },
    60_000,
  )

  test.skipIf(!curlHasHttp3)(
    "curl gets HTTP/3 from the server (skipped without a curl built with HTTP/3)",
    async () => {
      const { port, server } = await running({ HAMUR_HTTP3: "1" })
      try {
        expect(curlProtocol("--http3-only", `https://127.0.0.1:${port}/api/ping`)).toEqual({
          version: "3",
          body: '{"ok":true}',
        })
      } finally {
        await server.stop()
      }
    },
    60_000,
  )

  test("an alt-svc header of a route rule is sent beside Bun's own, not instead of it", async () => {
    const custom = await createApp(
      PROTOCOL_FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", routeRules: { "/api/**": { headers: { "alt-svc": 'h3=":443"; ma=3600' } } } }));`,
    )
    apps.push(custom)
    await build(await createContext({ rootDir: custom.root }))
    const port = freePort()
    const server = start("bun", custom.root, { PORT: String(port), HAMUR_HTTP3: "1", ...tlsEnv() })
    try {
      const url = `https://127.0.0.1:${port}/api/ping`
      await until(() => fetch(url, { tls: { rejectUnauthorized: false } }).catch(() => undefined), server.output())
      const raw = await new Promise<string[]>((resolve, reject) => {
        httpsRequest(url, { rejectUnauthorized: false } as never, (res) => {
          res.resume()
          res.on("end", () => resolve(res.rawHeaders))
        })
          .on("error", reject)
          .end()
      })
      const values = raw.flatMap((entry, i) => (i % 2 === 0 && entry.toLowerCase() === "alt-svc" ? [raw[i + 1]] : []))
      expect(values.sort()).toEqual([`h3=":${port}"; ma=86400`, 'h3=":443"; ma=3600'].sort())
    } finally {
      await server.stop()
    }
  }, 60_000)

  test("HAMUR_HTTP3=1 without TLS, or with a Unix socket, stops with one line and no stack", async () => {
    const withoutTls = start("bun", root, { HAMUR_HTTP3: "1" })
    expect(await withoutTls.exited).toBe(1)
    expect(withoutTls.output()).toContain(
      "HAMUR_E2084 HTTP/3 needs TLS; set server.https, or HAMUR_SSL_KEY and HAMUR_SSL_CERT; see https://server.hamur.dev/errors/HAMUR_E2084",
    )
    expect(withoutTls.output()).not.toContain("    at ")
    const withSocket = start("bun", root, { HAMUR_HTTP3: "1", ...tlsEnv(), HAMUR_UNIX_SOCKET: join(dir, "h3.sock") })
    expect(await withSocket.exited).toBe(1)
    expect(withSocket.output()).toContain(
      "HAMUR_E2085 HTTP/3 listens on UDP and cannot serve a Unix socket; remove HAMUR_UNIX_SOCKET and server.unix, or turn HTTP/3 off; see https://server.hamur.dev/errors/HAMUR_E2085",
    )
    expect(withSocket.output()).not.toContain("    at ")
    const invalid = start("bun", root, { HAMUR_HTTP3: "yes" })
    expect(await invalid.exited).toBe(1)
    expect(
      invalid
        .output()
        .trim()
        .split("\n")
        .map((line) => JSON.parse(line).msg),
    ).toEqual([
      'HAMUR_E2161 HAMUR_HTTP3 must be 1, true, 0 or false (got "yes"); see https://server.hamur.dev/errors/HAMUR_E2161',
    ])
  }, 60_000)

  test("a UDP port in use stops the HTTP/3 start with one line and no stack", async () => {
    const port = freePort()
    const holder = createSocket("udp4")
    await new Promise<void>((resolve) => holder.bind(port, "127.0.0.1", resolve))
    try {
      const server = start("bun", root, { PORT: String(port), HAMUR_HTTP3: "1", ...tlsEnv() })
      expect(await server.exited).toBe(1)
      expect(server.output()).toContain(
        `UDP port ${port} is in use, and HTTP/3 needs it; free it, pick another with PORT, or turn HTTP/3 off`,
      )
      expect(server.output()).not.toContain("    at ")
      expect(server.output().trim().split("\n")).toHaveLength(1)
    } finally {
      holder.close()
    }
  }, 60_000)

  test("listen() rejects with HAMUR_E2084 when HTTP/3 is on and there is no TLS", async () => {
    const child = track(
      Bun.spawn(
        [
          "bun",
          "-e",
          `const entry = await import(${JSON.stringify(join(root, ".output/server/index.mjs"))});
try { await entry.listen({ port: 0, host: "127.0.0.1" }); console.log("listening"); } catch (error) { console.log(error.constructor.name + " " + error.message); }
process.exit(0);`,
        ],
        { cwd: root, env: { ...process.env, HAMUR_HTTP3: "1" }, stdout: "pipe", stderr: "pipe" },
      ),
    )
    const [out] = await Promise.all([new Response(child.stdout).text(), child.exited])
    expect(out.trim()).toBe(
      "DiagnosticError HAMUR_E2084 HTTP/3 needs TLS; set server.https, or HAMUR_SSL_KEY and HAMUR_SSL_CERT; see https://server.hamur.dev/errors/HAMUR_E2084",
    )
  }, 60_000)

  test("a server.https path that cannot be read is one line and no stack", async () => {
    const unreadable = await createApp(
      PROTOCOL_FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun", server: { https: { key: "/nowhere/key.pem", cert: "/nowhere/cert.pem" } } }));`,
    )
    apps.push(unreadable)
    await build(await createContext({ rootDir: unreadable.root }))
    const server = start("bun", unreadable.root, {})
    expect(await server.exited).toBe(1)
    expect(server.output()).toContain("server.https.key: cannot read /nowhere/key.pem:")
    expect(server.output()).not.toContain("    at ")
  }, 60_000)
})
