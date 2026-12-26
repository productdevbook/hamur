// bun bench/bun-parity.ts [seconds per sample] [rounds]
// BENCH_OHA selects a local oha binary. Otherwise use the benchmark suite's pinned image.
// BENCH_BASELINE optionally points to an earlier production entry built with the same two routes.
// The client requests uncompressed bytes from both servers. Hamur keeps its production defaults.
import { appendFile, cp, mkdir, mkdtemp, rm, symlink, writeFile } from "node:fs/promises"
import { join, resolve } from "node:path"
import { freePort } from "../packages/hamur/src/test/ports.ts"
import { oha, startProcess, stopAll, type OhaResult } from "./lib.ts"

const seconds = Number(process.argv[2] ?? 10)
const rounds = Number(process.argv[3] ?? 6)
if (!Number.isInteger(rounds) || rounds < 1 || !Number.isInteger(seconds) || seconds < 1)
  throw new Error("Use positive whole seconds and rounds")
const baseline = process.env.BENCH_BASELINE
const root = join(import.meta.dir, "..")
const dir = await mkdtemp(join(import.meta.dir, ".parity-"))
const headers = {
  "content-type": "application/json; charset=utf-8",
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
}
const probe = async (origin: string) =>
  fetch(origin + "/api/hello").then(
    (r) => r.ok,
    () => false,
  )
const median = (values: number[]) => {
  const sorted = values.toSorted((a, b) => a - b)
  return (sorted[Math.floor((values.length - 1) / 2)]! + sorted[Math.floor(values.length / 2)]!) / 2
}

try {
  await cp(join(import.meta.dir, "hamur-app"), dir, {
    recursive: true,
    filter: (file) => !/\/(node_modules|\.output|\.hamur|\.data)$/.test(file),
  })
  await mkdir(join(dir, "node_modules/@hamur"), { recursive: true })
  await symlink(join(root, "packages/hamur"), join(dir, "node_modules/hamur"))
  await symlink(join(root, "packages/adapter-vue"), join(dir, "node_modules/@hamur/adapter-vue"))
  await symlink(join(root, "apps/playground/vue/node_modules/vue"), join(dir, "node_modules/vue"))
  await writeFile(
    join(dir, "server/hello.ts"),
    `import {defineHandler} from "hamur/server"
export const hello = defineHandler({route:"/api/hello",method:"GET",handler:()=>({hello:"world"})})`,
  )
  await appendFile(join(dir, "server/index.ts"), '\nexport {hello} from "./hello.ts"\n')
  const build = Bun.spawnSync(["bun", join(root, "packages/hamur/bin/hamur.ts"), "build"], {
    cwd: dir,
    stderr: "inherit",
    stdout: "inherit",
  })
  if (build.exitCode) throw new Error("Hamur build failed")
  const app = await startProcess(dir, ["bun", ".output/server/index.mjs"], freePort(), probe)
  const previous = baseline ? await startProcess(root, ["bun", resolve(baseline)], freePort(), probe) : undefined
  const posts = await (await fetch(app.origin + "/api/posts")).json()
  await writeFile(
    join(dir, "native.ts"),
    `const headers = new Headers(${JSON.stringify(headers)})
const posts = ${JSON.stringify(posts)}
Bun.serve({port: Number(process.env.PORT), hostname:"127.0.0.1", development:false, routes:{
"/api/hello":()=>new Response(JSON.stringify({hello:"world"}),{headers}),
"/api/posts":()=>new Response(JSON.stringify(posts),{headers})
}})`,
  )
  const native = await startProcess(dir, ["bun", "native.ts"], freePort(), probe)
  for (const path of ["/api/hello", "/api/posts"]) {
    const urls = [native.origin + path, app.origin + path, ...(previous ? [previous.origin + path] : [])]
    const bodies = await Promise.all(
      urls.map(async (url) => {
        const response = await fetch(url, { headers: { "accept-encoding": "identity" } })
        if (
          response.status !== 200 ||
          response.headers.has("content-encoding") ||
          Object.entries(headers).some(([key, value]) => response.headers.get(key) !== value)
        )
          throw new Error(url)
        return response.text()
      }),
    )
    if (bodies.some((body) => body !== bodies[0])) throw new Error("Response bodies differ")
    const run = (index: number, duration: number) => {
      const result = oha(urls[index]!, duration, ["--disable-compression"])
      if (!result.total || result.ok !== result.total) throw new Error(JSON.stringify(result))
      return result
    }
    for (const i of urls.keys()) run(i, 1)
    const ratios: number[] = []
    const changes: number[] = []
    const orders = previous
      ? [
          [0, 1, 2],
          [1, 2, 0],
          [2, 0, 1],
          [2, 1, 0],
          [0, 2, 1],
          [1, 0, 2],
        ]
      : [
          [0, 1],
          [1, 0],
        ]
    for (let round = 0; round < rounds; round++) {
      const samples: OhaResult[] = []
      for (const i of orders[round % orders.length]!) samples[i] = run(i, seconds)
      ratios.push(samples[1]!.rps / samples[0]!.rps)
      if (samples[2]) changes.push(samples[1]!.rps / samples[2].rps)
      console.log(JSON.stringify({ path, round, bun: samples[0], hamur: samples[1], previous: samples[2] }))
    }
    if (changes.length) console.log(path, "median Hamur/baseline", (100 * median(changes)).toFixed(1) + "%")
    console.log(path, "median Hamur/Bun", (100 * median(ratios)).toFixed(1) + "%")
  }
} finally {
  await stopAll()
  await rm(dir, { recursive: true, force: true })
}
