import { constants, brotliCompressSync } from "node:zlib"

const KB = 1024
const QUALITIES = [3, 4, 5, 6, 7, 9]
const WINDOWS = [16, 18, 20, 22]
const CASES = [
  ["html 10 KB", "html", 10 * KB],
  ["html 50 KB", "html", 50 * KB],
  ["html 200 KB", "html", 200 * KB],
  ["json 10 KB", "json", 10 * KB],
  ["json 50 KB", "json", 50 * KB],
  ["json 200 KB", "json", 200 * KB],
] as const
const TOTAL = 96 * 1024 * KB

const WORDS = (
  "server render route page layout hydrate stream cache header cookie session body request response build " +
  "island payload head state store query mutation schema field list item card title price order user team"
).split(" ")

function random(seed: number): () => number {
  let s = seed
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 2 ** 32
  }
}

function sentence(next: () => number): string {
  return Array.from({ length: 6 + Math.floor(next() * 10) }, () => WORDS[Math.floor(next() * WORDS.length)]).join(" ")
}

function makeBody(kind: "html" | "json", size: number): Uint8Array {
  const next = random(size)
  let out = ""
  if (kind === "html") {
    out = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Posts</title><link rel="stylesheet" href="/assets/app.css"></head><body><nav><a href="/">Home</a><a href="/posts">Posts</a></nav><main>`
    for (let i = 0; out.length < size; i++)
      out += `<article class="post" id="post-${i}"><h2><a href="/posts/${i}">${sentence(next)}</a></h2><p>${sentence(next)}. ${sentence(next)}.</p><footer><span class="author">user-${Math.floor(next() * 500)}</span><time datetime="2026-12-0${1 + (i % 9)}">2026-12-0${1 + (i % 9)}</time></footer></article>`
    out = out.slice(0, size - 20) + "</main></body></html>"
  } else {
    const rows: string[] = []
    for (let i = 0; JSON.stringify(rows).length < size; i++)
      rows.push(
        JSON.stringify({
          id: i,
          title: sentence(next),
          author: { id: Math.floor(next() * 500), name: `user-${Math.floor(next() * 500)}` },
          tags: [WORDS[Math.floor(next() * WORDS.length)], WORDS[Math.floor(next() * WORDS.length)]],
          price: Math.round(next() * 100000) / 100,
          published: next() > 0.5,
        }),
      )
    out = `[${rows.join(",")}]`
  }
  return new TextEncoder().encode(out)
}

function child(kind: "html" | "json", size: number, quality: number, window: number | undefined) {
  const body = makeBody(kind, size)
  const params: Record<number, number> = {
    [constants.BROTLI_PARAM_QUALITY]: quality,
    [constants.BROTLI_PARAM_SIZE_HINT]: body.length,
  }
  if (window !== undefined) params[constants.BROTLI_PARAM_LGWIN] = window
  const run = () => brotliCompressSync(body, { params })
  const bytes = run().byteLength
  const calls = Math.max(20, Math.floor(TOTAL / body.length / (quality >= 9 ? 8 : 1)))
  for (let i = 0; i < 5; i++) run()
  const before = process.cpuUsage()
  for (let i = 0; i < calls; i++) run()
  const used = process.cpuUsage(before)
  console.log(
    JSON.stringify({
      input: body.length,
      bytes,
      cpuUs: (used.user + used.system) / calls,
      rssMb: process.resourceUsage().maxRSS / KB,
    }),
  )
}

async function measure(kind: string, size: number, quality: number, window: number | undefined) {
  const proc = Bun.spawn(
    [process.execPath, import.meta.path, "--child", kind, String(size), String(quality), String(window ?? "")],
    { stdout: "pipe", stderr: "inherit" },
  )
  const text = await new Response(proc.stdout).text()
  if ((await proc.exited) !== 0) throw new Error(`child failed for ${kind} ${size} q${quality}`)
  return JSON.parse(text) as { input: number; bytes: number; cpuUs: number; rssMb: number }
}

async function main() {
  console.log(
    `bun ${Bun.version}, ${process.platform} ${process.arch}, load ${(
      await Bun.file("/proc/loadavg")
        .text()
        .catch(() => "n/a")
    ).trim()}`,
  )
  console.log("| body | quality | LGWIN | input B | output B | ratio | CPU µs/call | peak RSS MB |")
  console.log("| --- | --- | --- | --- | --- | --- | --- | --- |")
  for (const [label, kind, size] of CASES) {
    const rows: [number, number | undefined][] = [
      ...QUALITIES.map((q) => [q, undefined] as [number, undefined]),
      ...WINDOWS.filter((w) => w !== 22).map((w) => [4, w] as [number, number]),
    ]
    for (const [quality, window] of rows) {
      const r = await measure(kind, size, quality, window)
      console.log(
        `| ${label} | ${quality} | ${window ?? "default"} | ${r.input} | ${r.bytes} | ${(r.bytes / r.input).toFixed(3)} | ${r.cpuUs.toFixed(1)} | ${r.rssMb.toFixed(1)} |`,
      )
    }
  }
}

if (process.argv[2] === "--child") {
  const [, , , kind, size, quality, window] = process.argv
  child(kind as "html" | "json", Number(size), Number(quality), window === "" ? undefined : Number(window))
} else if (import.meta.main) {
  await main()
}
