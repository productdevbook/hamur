import { parse, stringify } from "../../packages/hamur/src/shared/serialize.ts"

const ROWS = 2000
const ROUNDS = 300

const rows = Array.from({ length: ROWS }, (_, i) => ({
  id: i,
  title: `Post <${i}> about things`,
  tags: ["a", "b", "c"],
  published: i % 2 === 0,
  author: { name: "Ada", score: i * 1.5 },
}))
const value = { rows }

let text = ""
for (let round = 0; round < ROUNDS; round++) text = stringify(value)

let parsed: unknown
for (let round = 0; round < ROUNDS; round++) parsed = parse(text)

if (!Bun.deepEquals(parsed, value)) {
  process.stderr.write("payload: the parsed value differs from the input\n")
  process.exit(1)
}
