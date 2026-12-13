import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import type { LookupAddress } from "node:dns"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import type { DiagnosticError } from "../shared/diagnostics/index.ts"
import { createHostCheck, createHostFetch } from "./host-fetch.ts"

test("on node, a handle resolving to 127.0.0.1 through a stub resolver is refused; a public answer gives its first address, and every address counts", async () => {
  const answers: Record<string, LookupAddress[]> = {
    "alice.bsky.social": [{ address: "127.0.0.1", family: 4 }],
    "public.example.com": [
      { address: "93.184.215.14", family: 4 },
      { address: "2606:2800:21f:cb07:6820:80da:af6b:8b2c", family: 6 },
    ],
    "mixed.example.com": [
      { address: "93.184.215.14", family: 4 },
      { address: "fd00::1", family: 6 },
    ],
    "none.example.com": [],
  }
  const check = createHostCheck(async (host) => answers[host] ?? [])
  const outcome = (host: string) =>
    check(host).then(
      ({ address }) => address,
      (error: DiagnosticError) => `${error.code} ${error.text}`,
    )
  expect(await outcome("alice.bsky.social")).toBe(
    "HAMUR_E2166 resolves to 127.0.0.1, a private, loopback or link-local address",
  )
  expect(await outcome("public.example.com")).toBe("93.184.215.14")
  expect(await outcome("mixed.example.com")).toBe(
    "HAMUR_E2166 resolves to fd00::1, a private, loopback or link-local address",
  )
  expect(await outcome("none.example.com")).toBe("HAMUR_E2166 resolves to no address")
})

test("a resolver that answers a public address first and 127.0.0.1 after is asked once, and the connection goes to the public address it checked", async () => {
  const asked: string[] = []
  const reached: string[] = []
  const rebinding = async (host: string): Promise<LookupAddress[]> => {
    asked.push(host)
    return [{ address: asked.length === 1 ? "93.184.215.14" : "127.0.0.1", family: 4 }]
  }
  const send = async (url: URL, _init: RequestInit, address: LookupAddress) => (
    reached.push(`${url.hostname} ${address.address}`),
    new Response("ok")
  )
  const hostFetch = createHostFetch(rebinding, send)
  expect(await (await hostFetch("https://alice.bsky.social/.well-known/atproto-did", {})).text()).toBe("ok")
  expect([asked, reached]).toEqual([["alice.bsky.social"], ["alice.bsky.social 93.184.215.14"]])
})

test("the signal bounds a lookup that never answers, and nothing is sent after it", async () => {
  let sent = 0
  const answer = Promise.withResolvers<LookupAddress[]>()
  const hostFetch = createHostFetch(
    () => answer.promise,
    async () => (sent++, new Response("ok")),
  )
  const call = hostFetch("https://slow.example.com/", { signal: AbortSignal.timeout(20) })
  await expect(call).rejects.toMatchObject({ name: "TimeoutError" })
  answer.resolve([{ address: "93.184.215.14", family: 4 }])
  await Bun.sleep(0)
  expect(sent).toBe(0)
})

const SCRIPT = (module: string, runtime: "node" | "bun") => `import { createServer } from "node:https";
import { readFileSync } from "node:fs";
import { ${runtime}Send } from ${JSON.stringify(module)};
const server = createServer({ key: readFileSync(process.env.KEY), cert: readFileSync(process.env.CERT) }, (request, answer) => {
  let body = "";
  request.on("data", (chunk) => (body += chunk));
  request.on("end", () => answer.end(JSON.stringify({ host: request.headers.host, method: request.method, path: request.url, body })));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const { port } = server.address();
const response = await ${runtime}Send(new URL(\`https://alice.example.com:\${port}/xrpc/x?y=1\`), { method: "POST", headers: { "content-type": "text/plain" }, body: "hi" }, { address: "127.0.0.1", family: 4 });
console.log(JSON.stringify({ status: response.status, seen: JSON.parse(await response.text()), port }));
process.exit(0);
`

describe("the pinned connection, against a TLS server whose certificate names alice.example.com", () => {
  let dir: string
  beforeAll(async () => {
    dir = await mkdtemp(join(tmpdir(), "hamur-host-fetch-"))
    const made = Bun.spawnSync(
      [
        "openssl",
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-keyout",
        join(dir, "key.pem"),
        "-out",
        join(dir, "cert.pem"),
        "-subj",
        "/CN=alice.example.com",
        "-addext",
        "subjectAltName=DNS:alice.example.com",
        "-days",
        "1",
      ],
      { stderr: "pipe" },
    )
    if (made.exitCode !== 0) throw new Error(made.stderr.toString())
  })
  afterAll(() => rm(dir, { recursive: true, force: true }))

  // The certificate verifies only against alice.example.com, so a passing request proves the name was kept for SNI and the check while the socket went to 127.0.0.1.
  for (const runtime of ["node", "bun"] as const) {
    test(`${runtime}: the request connects to the checked address, with the URL's name for the certificate and Host`, async () => {
      const script = join(dir, `${runtime}.mjs`)
      await writeFile(script, SCRIPT(join(import.meta.dir, "host-fetch.ts"), runtime))
      const child = Bun.spawn([runtime, script], {
        env: {
          ...process.env,
          KEY: join(dir, "key.pem"),
          CERT: join(dir, "cert.pem"),
          NODE_EXTRA_CA_CERTS: join(dir, "cert.pem"),
        },
        stdout: "pipe",
        stderr: "pipe",
      })
      const [out, err, code] = await Promise.all([
        new Response(child.stdout).text(),
        new Response(child.stderr).text(),
        child.exited,
      ])
      expect([code, err.includes("Error") ? err : ""]).toEqual([0, ""])
      const { status, seen, port } = JSON.parse(out.trim().split("\n").at(-1)!) as {
        status: number
        seen: Record<string, string>
        port: number
      }
      expect([status, seen]).toEqual([
        200,
        { host: `alice.example.com:${port}`, method: "POST", path: "/xrpc/x?y=1", body: "hi" },
      ])
    })
  }
})
