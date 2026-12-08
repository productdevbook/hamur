import { stringify } from "../packages/hamur/src/shared/serialize.ts"

const rows = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: i,
    title: `Post <${i}> about things`,
    tags: ["a", "b", "c"],
    published: i % 2 === 0,
    author: { name: "Ada", score: i * 1.5 },
  }))

const parts = { files: [] }
for (const n of [5, 10, 20, 200, 2000]) {
  const data = { rows: rows(n) }
  const time = (run: () => string) => {
    const rounds = Math.max(50, Math.floor(200000 / n))
    for (let i = 0; i < rounds; i++) run()
    const start = performance.now()
    for (let i = 0; i < rounds; i++) run()
    return ((performance.now() - start) / rounds) * 1000
  }
  const fast = time(() => stringify(data))
  const slow = time(() => stringify(data, "data", parts))
  process.stdout.write(`${n} rows: fast ${fast.toFixed(1)} us, encodeTree ${slow.toFixed(1)} us\n`)
}
