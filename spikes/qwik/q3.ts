import { mkdir, rm } from "node:fs/promises"
import { createServer } from "node:net"
import { join } from "node:path"
import { bar, gzipSize, sleep, summary } from "./lib/bars.ts"
import { buildClient, buildServer } from "./lib/build.ts"
import { ROOT, versionsRead } from "./lib/optimizer.ts"

const OUT = join(ROOT, "dist/q3")
const WORKER_ROOT = join(OUT, "worker")
const BASE = "/build/"
const BUN_144 = process.env.BUN_1_4_4
const NODE = process.env.NODE_24_15 ?? "node"
const WORKERD = process.env.WORKERD ?? "workerd"
// The cloudflare preset's minimum compatibility date and flags.
const COMPATIBILITY_DATE = "2026-09-01"
const COMPATIBILITY_FLAGS = ["nodejs_compat"]

if (!BUN_144) throw new Error("set BUN_1_4_4 to a Bun 1.4.4 binary")
await rm(OUT, { recursive: true, force: true })
console.log(await versionsRead())

const run = async (command: string[]) => {
  const child = Bun.spawn(command, { cwd: ROOT, stdout: "pipe", stderr: "pipe" })
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { stdout: stdout.trim(), stderr: stderr.trim(), code }
}

const bunVersion = await run([BUN_144, "--version"])
const nodeVersion = await run([NODE, "--version"])
const workerdVersion = await run([WORKERD, "--version"])
console.log(`runtimes: bun ${bunVersion.stdout}, node ${nodeVersion.stdout}, ${workerdVersion.stdout}`)

const client = await buildClient([join(ROOT, "app/pages/index.tsx")], join(OUT, "client"))
if (!client.build.success || client.missing.length) throw new Error(`client build: ${client.missing.join("\n")}`)

const builds = {
  bun: await buildServer({
    entry: join(ROOT, "server-entry.ts"),
    outdir: join(OUT, "bun"),
    manifest: client.manifest,
    target: "bun",
    minify: true,
  }),
  node: await buildServer({
    entry: join(ROOT, "server-entry.ts"),
    outdir: join(OUT, "node"),
    manifest: client.manifest,
    target: "node",
    minify: true,
  }),
  worker: await buildServer({
    entry: join(ROOT, "worker-entry.ts"),
    outdir: join(WORKER_ROOT, ".output/server"),
    manifest: client.manifest,
    target: "browser",
    minify: true,
  }),
}
const externals = (build: Bun.BuildOutput) =>
  [
    ...new Set(
      Object.values(build.metafile!.outputs).flatMap((output) =>
        output.imports.filter((i) => i.external || /^(node|cloudflare):/.test(i.path)).map((i) => i.path),
      ),
    ),
  ].sort()
const inputsOf = (build: Bun.BuildOutput) =>
  Object.keys(build.metafile!.inputs)
    .filter((p) => /@qwik\.dev[/\\]core[/\\]dist[/\\]/.test(p))
    .map((p) => p.replace(/^.*dist[/\\]/, ""))
bar(
  "the server bundle builds for the bun, node and cloudflare (Worker) shapes",
  Object.values(builds).every(({ build }) => build.success),
  Object.entries(builds)
    .map(
      ([name, { build }]) =>
        `${name}: ${build.outputs.map((o) => o.path.slice(OUT.length + 1)).join(", ")}; core files ${inputsOf(build).join(", ")}; external imports [${externals(build).join(", ")}]`,
    )
    .join("\n"),
)

const { render } = await import(join(OUT, "bun/index.mjs"))
const reference = await render(BASE)
const again = await render(BASE)
// q:instance is random per render: two renders in one process differ only there.
const instanceOf = (html: string) => /\bq:instance="([^"]+)"/.exec(html)?.[1]
const normalized = (html: string) => {
  const instance = instanceOf(html)
  return instance ? html.replaceAll(instance, "<instance>") : html
}

const onBun = await run([BUN_144, join(ROOT, "print-render.mjs"), join(OUT, "bun/index.mjs")])
const onNode = await run([NODE, join(ROOT, "print-render.mjs"), join(OUT, "node/index.mjs")])

const wrangler = {
  name: "qwik-spike",
  main: "server/index.mjs",
  compatibility_date: COMPATIBILITY_DATE,
  compatibility_flags: COMPATIBILITY_FLAGS,
  no_bundle: true,
}
await Bun.write(join(WORKER_ROOT, ".output/wrangler.json"), `${JSON.stringify(wrangler, null, 2)}\n`)
const port = await new Promise<number>((done) => {
  const probe = createServer().listen(0, "127.0.0.1", () => {
    const { port } = probe.address() as { port: number }
    probe.close(() => done(port))
  })
})
await mkdir(WORKER_ROOT, { recursive: true })
await Bun.write(
  join(WORKER_ROOT, "workerd.capnp"),
  `using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [
    (name = "main", worker = (
      modules = [(name = "index.mjs", esModule = embed ".output/server/index.mjs")],
      compatibilityDate = ${JSON.stringify(wrangler.compatibility_date)},
      compatibilityFlags = [${wrangler.compatibility_flags.map((f) => JSON.stringify(f)).join(", ")}],
    )),
  ],
  sockets = [(name = "http", address = "127.0.0.1:${port}", http = (), service = "main")],
);
`,
)
const workerd = Bun.spawn([WORKERD, "serve", join(WORKER_ROOT, "workerd.capnp")], {
  cwd: WORKER_ROOT,
  stdout: "pipe",
  stderr: "pipe",
})
let workerdLog = ""
const decoder = new TextDecoder()
for (const stream of [workerd.stdout, workerd.stderr])
  void (async () => {
    for await (const chunk of stream) workerdLog += decoder.decode(chunk)
  })()
let onWorker: { status: number; html: string } | undefined
try {
  const deadline = Date.now() + 30_000
  while (Date.now() < deadline && workerd.exitCode === null) {
    const response = await fetch(`http://127.0.0.1:${port}/`).catch(() => undefined)
    if (response) {
      onWorker = { status: response.status, html: await response.text() }
      break
    }
    await sleep(50)
  }
} finally {
  workerd.kill()
  await workerd.exited
}

const firstDifference = (a: string, b: string) => {
  let i = 0
  while (i < a.length && i < b.length && a[i] === b[i]) i++
  return i === a.length && i === b.length
    ? "same"
    : `differs at ${i}: ${JSON.stringify(a.slice(Math.max(0, i - 40), i + 60))} vs ${JSON.stringify(b.slice(Math.max(0, i - 40), i + 60))}`
}
const NODE_BUILTIN_ERROR =
  /No such module|Cannot find module|ERR_MODULE_NOT_FOUND|node:\w+.*(not|un)\w* (found|supported|available)|is not defined/i
const results = [
  { name: `Bun ${bunVersion.stdout}`, ok: onBun.code === 0, html: onBun.stdout, log: onBun.stderr },
  { name: `Node ${nodeVersion.stdout}`, ok: onNode.code === 0, html: onNode.stdout, log: onNode.stderr },
  {
    name: `${workerdVersion.stdout} (cloudflare shape, ${COMPATIBILITY_FLAGS.join(", ")})`,
    ok: onWorker?.status === 200,
    html: onWorker?.html ?? "",
    log: workerdLog.trim(),
  },
]
bar(
  "Bun 1.4.4, Node 24.15 and workerd render, with no Node built-in import error",
  bunVersion.stdout === "1.4.4" &&
    nodeVersion.stdout.startsWith("v24.15.") &&
    results.every((r) => r.ok && !NODE_BUILTIN_ERROR.test(r.log)),
  results
    .map(
      (r) => `${r.name}: ${r.ok ? "rendered" : "FAILED"}, ${r.html.length} chars; output on stderr: ${r.log || "none"}`,
    )
    .join("\n"),
)
const expected = normalized(reference.html)
bar(
  "the same HTML on all three (and on the Bun that built it), q:instance aside",
  results.every((r) => normalized(r.html) === expected) && expected.startsWith("<hamur-app"),
  `reference: Bun ${Bun.version}, ${reference.html.length} chars, q:instance ${instanceOf(reference.html)} (a second render in the same process: ${instanceOf(again.html)}, ${firstDifference(expected, normalized(again.html))} once it is replaced; ${reference.html.split(instanceOf(reference.html) ?? "\0").length - 1} occurrences)\n` +
    results
      .map((r) => `${r.name}: q:instance ${instanceOf(r.html)}, ${firstDifference(expected, normalized(r.html))}`)
      .join("\n"),
)

const workerFile = Bun.file(join(WORKER_ROOT, ".output/server/index.mjs"))
const workerBytes = await workerFile.bytes()
const sizes = Object.entries(builds).map(([name, { build }]) => {
  const entry = build.outputs.find((o) => o.kind === "entry-point")!
  return `${name} ${entry.size} B`
})
console.log(`\nWorker (.output/server/index.mjs): ${workerBytes.length} B, gzipped ${gzipSize(workerBytes)} B`)
console.log(`server entry sizes: ${sizes.join(", ")}`)
process.exit(summary())
