import { isHamurError } from "../../packages/hamur/src/app/error.ts"
import { readBody } from "../../packages/hamur/src/server/body.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { getQuery } from "../../packages/hamur/src/server/utils.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

interface Input {
  /** Name and value pairs, written with `URLSearchParams` as a browser writes a form. */
  pairs: Array<[name: string, value: string]>
  /** A raw query string read instead of the pairs. */
  raw?: string
  maxBodySize?: number
  /** Where the form body is cut into chunks. */
  cuts: number[]
}

const NAMES = ["a", "b", "__proto__", "constructor", "toString", "hasOwnProperty", "a[]", "a[b]", "", "é", "😀"]
const TEXT = [..."aZ09 -_.~!*'()&=+?#/;,%", "é", "😀", "\ud800", "\n", "\0", "%zz", "%E2", "%2B", "+"]

function pair(random: Random): [string, string] {
  return [random.bool() ? random.pick(NAMES) : random.string(TEXT, 6), random.string(TEXT, 10)]
}

const own = (record: object) => Object.getPrototypeOf(record) === Object.prototype

function grouped(pairs: Iterable<[string, string]>): Record<string, string | string[]> {
  const out = new Map<string, string[]>()
  for (const [name, value] of pairs) out.set(name, [...(out.get(name) ?? []), value])
  return Object.fromEntries([...out].map(([name, values]) => [name, values.length === 1 ? values[0]! : values]))
}

const same = (a: Record<string, unknown>, b: Record<string, unknown>) =>
  JSON.stringify(Object.entries(a)) === JSON.stringify(Object.entries(b))

function stream(bytes: Uint8Array, cuts: number[]) {
  const edges = [...new Set([0, ...cuts.map((cut) => (bytes.length ? cut % bytes.length : 0)), bytes.length])].sort(
    (a, b) => a - b,
  )
  let next = 0
  let pulled = 0
  let largest = 0
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        if (next >= edges.length - 1) return controller.close()
        const chunk = bytes.slice(edges[next], edges[next + 1])
        next++
        pulled += chunk.length
        largest = Math.max(largest, chunk.length)
        controller.enqueue(chunk)
      },
    },
    { highWaterMark: 0 },
  )
  return { body, pulled: () => pulled, largest: () => largest }
}

fuzz("query", {
  generate(random): Input {
    const input: Input = { pairs: random.array(8, pair), cuts: random.array(4, (r) => r.int(0, 1000)) }
    if (random.int(0, 3) === 0) input.raw = random.string(TEXT, 30)
    if (random.bool()) input.maxBodySize = random.pick([1, 8, 40, 200])
    return input
  },
  async check({ pairs, raw, maxBodySize, cuts }) {
    const search = raw ?? new URLSearchParams(pairs).toString()
    const url = new URL(`http://localhost/?${search}`)
    const query = getQuery(createEvent(new Request(url)))
    if (!own(query)) throw new Error("the query lost its prototype")
    if (Object.keys(Object.prototype).length) throw new Error("reading the query wrote to Object.prototype")
    const want = grouped(
      raw === undefined
        ? pairs.map(([name, value]): [string, string] => [name.toWellFormed(), value.toWellFormed()])
        : url.searchParams,
    )
    if (!same(query, want))
      throw new Error(`${JSON.stringify(search)} reads ${JSON.stringify(query)}, not ${JSON.stringify(want)}`)

    const bytes = new TextEncoder().encode(search)
    const { body, pulled, largest } = stream(bytes, cuts)
    const event = createEvent(
      new Request("http://localhost/", {
        method: "POST",
        body,
        headers: { "content-type": "application/x-www-form-urlencoded" },
      }),
    )
    const limit = maxBodySize ?? 1024 * 1024
    let form: Record<string, unknown> | undefined
    try {
      form = await readBody<Record<string, unknown>>(event, maxBodySize === undefined ? {} : { maxBodySize })
    } catch (error) {
      if (!isHamurError(error) || error.status !== 413) throw error
      if (bytes.length <= limit) throw new Error(`413 for a body of ${bytes.length} bytes, within ${limit}`)
    }
    if (pulled() > limit + largest()) throw new Error(`read ${pulled()} bytes, past ${limit} by more than one chunk`)
    if (form === undefined) {
      if (bytes.length > limit || bytes.length === 0) return
      throw new Error(`a form of ${bytes.length} bytes read as nothing`)
    }
    if (bytes.length > limit) throw new Error(`a body of ${bytes.length} bytes passed maxBodySize ${limit}`)
    const sent = raw === undefined ? want : grouped(new URLSearchParams(`&${raw}`))
    if (!own(form) || !same(form, sent))
      throw new Error(`the form ${JSON.stringify(search)} reads ${JSON.stringify(form)}, not ${JSON.stringify(sent)}`)
  },
})
