import { answerFile, parseRange, type StaticFile } from "../../packages/hamur/src/shared/static.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

interface Input {
  size: number
  /** A `Range` header, or the range it is written from. */
  header?: string
  range?: { start: number; end?: number; suffix?: boolean }
  method: "GET" | "HEAD"
  ifRange: boolean
}

const RAW = [
  ..."0123456789-=, \t",
  "bytes",
  "Bytes",
  "bytes=",
  "items=",
  "0",
  "-",
  "99999999999999999999",
  "1e3",
  "0x10",
  "+1",
  "\xb2",
]
const number = (random: Random) =>
  random.pick([0, 1, 2, random.int(0, 300), 2 ** 53 - 1, 2 ** 53 + 2, 1e21, random.int(0, 2 ** 32 - 1)])

fuzz("range", {
  generate(random): Input {
    const input: Input = {
      size: random.pick([0, 1, 2, 10, random.int(0, 300)]),
      method: random.pick(["GET", "HEAD"]),
      ifRange: random.int(0, 9) === 0,
    }
    if (random.bool()) input.header = random.string(RAW, 8)
    else {
      input.range = { start: number(random) }
      if (random.bool()) input.range.end = number(random)
      if (random.int(0, 3) === 0) input.range.suffix = true
    }
    return input
  },
  async check({ size, header: raw, range, method, ifRange }) {
    const header =
      raw ??
      (range!.suffix ? `bytes=-${range!.start}` : `bytes=${range!.start}-${range!.end === undefined ? "" : range!.end}`)
    const parsed = parseRange(header, size)
    if (typeof parsed === "object") {
      const { start, end } = parsed
      if (!Number.isSafeInteger(start) || !Number.isSafeInteger(end) || start < 0 || start > end || end >= size)
        throw new Error(`${JSON.stringify(header)} of ${size} bytes parsed to ${start}-${end}`)
    }
    if (
      range &&
      !range.suffix &&
      String(range.start).match(/^\d+$/) &&
      (range.end === undefined || String(range.end).match(/^\d+$/))
    ) {
      const end = range.end ?? size - 1
      const want =
        range.end !== undefined && range.end < range.start
          ? undefined
          : range.start >= size
            ? "unsatisfiable"
            : { start: range.start, end: Math.min(end, size - 1) }
      if (JSON.stringify(parsed) !== JSON.stringify(want))
        throw new Error(
          `${JSON.stringify(header)} of ${size} bytes parsed to ${JSON.stringify(parsed)}, not ${JSON.stringify(want)}`,
        )
    }

    const bytes = Uint8Array.from({ length: size }, (_, i) => i % 251)
    const file: StaticFile = {
      size,
      mtimeMs: 0,
      open: (part) => (part ? bytes.slice(part.start, part.end + 1) : bytes),
    }
    const headers = new Headers({ "content-type": "application/octet-stream", etag: '"x"' })
    const request = new Request("http://localhost/file", {
      method,
      headers: { range: header, ...(ifRange ? { "if-range": '"y"' } : {}) },
    })
    const ranged = method === "GET" && !ifRange
    const response = await answerFile(request, file, headers)
    const body = new Uint8Array(await response.arrayBuffer())
    const length = response.headers.get("content-length")
    if (response.status === 416) {
      if (parsed !== "unsatisfiable" || !ranged) throw new Error(`416 for ${JSON.stringify(header)} of ${size} bytes`)
      if (response.headers.get("content-range") !== `bytes */${size}`) throw new Error("416 without its content-range")
      return
    }
    const sent = response.status === 206 && typeof parsed === "object" ? parsed : { start: 0, end: size - 1 }
    if (
      response.status === 206
        ? !ranged || typeof parsed !== "object"
        : response.status !== 200 || (typeof parsed === "object" && ranged)
    )
      throw new Error(`status ${response.status} for ${JSON.stringify(header)} of ${size} bytes`)
    if (length !== String(sent.end - sent.start + 1))
      throw new Error(`content-length ${length} for ${sent.start}-${sent.end}`)
    const want = method === "HEAD" ? new Uint8Array(0) : bytes.slice(sent.start, sent.end + 1)
    if (body.length !== want.length || body.some((byte, i) => byte !== want[i]))
      throw new Error(`sent ${body.length} bytes, not bytes ${sent.start}-${sent.end}`)
  },
})
