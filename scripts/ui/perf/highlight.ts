/**
 * The `runtime` stage's kernel benchmark (BN-433): the 1,000-item highlight on the test host,
 * built as a bundler builds it (production mode, minified). Reports parts notified and attribute
 * evaluations per move (both at most 2), the time per move and the bundle's bytes; raw results to
 * .size/highlight.json.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

declare const Bun: {
  build(config: {
    entrypoints: string[]
    outdir: string
    target: 'bun'
    minify: boolean
    define: Record<string, string>
  }): Promise<{ success: boolean; logs: unknown[]; outputs: { path: string }[] }>
}

const DIR = dirname(fileURLToPath(import.meta.url))
const ITEMS = 1000
const MOVES = 2000
const WARMUP = 200

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b)
  return sorted[Math.floor(sorted.length / 2)]
}

export async function measureHighlight() {
  const out = resolve(DIR, '.size/highlight')
  mkdirSync(out, { recursive: true })
  const build = await Bun.build({
    entrypoints: [resolve(DIR, 'app/highlight.ts')],
    outdir: out,
    target: 'bun',
    minify: true,
    define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  })
  if (!build.success) throw new Error(`highlight: the build failed\n${build.logs.join('\n')}`)
  const bundle = readFileSync(build.outputs[0].path)
  const { run } = await import(build.outputs[0].path)
  const result = run({ items: ITEMS, moves: WARMUP + MOVES })
  const moves = result.perMove.slice(WARMUP) as {
    notified: number
    evaluations: number
    time: number
  }[]
  const row = {
    bytes: bundle.length,
    gzip: gzipSync(bundle, { level: 9 }).length,
    items: ITEMS,
    moves: MOVES,
    mountMs: Number(result.mount.toFixed(2)),
    notifiedMax: Math.max(...moves.map((m) => m.notified)),
    evaluationsMax: Math.max(...moves.map((m) => m.evaluations)),
    moveMedianUs: Number((median(moves.map((m) => m.time)) * 1000).toFixed(1)),
    moveMeanUs: Number(
      ((moves.reduce((sum, m) => sum + m.time, 0) / moves.length) * 1000).toFixed(1),
    ),
  }
  console.log(
    `highlight: ${ITEMS} items, ${MOVES} moves: notified ≤ ${row.notifiedMax}, ` +
      `evaluations ≤ ${row.evaluationsMax} per move; move ${row.moveMedianUs} µs median, ` +
      `${row.moveMeanUs} µs mean; mount ${row.mountMs} ms; ${row.bytes} B min, ${row.gzip} B gzip`,
  )
  writeFileSync(resolve(DIR, '.size/highlight.json'), `${JSON.stringify(row, null, 2)}\n`)
  return row
}

if (import.meta.main) {
  await measureHighlight()
}
