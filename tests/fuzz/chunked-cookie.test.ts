import { withSetCookies } from "../../packages/hamur/src/server/cookie.ts"
import {
  deleteChunkedCookie,
  getChunkedCookie,
  setChunkedCookie,
} from "../../packages/hamur/src/server/chunked-cookie.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { DiagnosticError } from "../../packages/hamur/src/shared/diagnostic-link.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

interface Input {
  name: string
  /** The value the request carries, written by an earlier answer. */
  before?: string
  /** Undefined: the cookie is deleted. */
  value?: string
  /** A raw `cookie` header the request carries instead of `before`. */
  header?: string
}

const NAME = [..."aZ09-_.!~*'", "c", "session", " ", ";", "=", "é"]
const VALUE = [
  ..."aZ09-_.!~*'()",
  ...' ;,="\\%/+?#&@',
  ..."\t\n\r\0",
  "é",
  "漢",
  "😀",
  "\ud800",
  "\udc00",
  "%41",
  "%E2%82%AC",
  "chunks-1",
  "chunks-2",
  "chunks-3",
]
const HEADER = [
  ...'aZ09=;, .-_%"',
  "c",
  "c.0",
  "c.1",
  "c.2",
  "chunks-",
  "1",
  "2",
  "chunks-2",
  "%E2",
  "%zz",
  "é",
  "\xff",
  "\t",
]

function value(random: Random): string {
  const text = random.string(VALUE, 12)
  if (random.int(0, 2) > 0) return text
  return (text || "x").repeat(random.int(100, 3000))
}

const BIG = /^cookie ".*" would need more than \d+ bytes; keep the data in a session store$/

/** The documented refusals of a write: a name or attribute that is no cookie's, and a value over the chunked limit. */
function refused(error: unknown): boolean {
  return error instanceof DiagnosticError || (error instanceof TypeError && BIG.test(error.message))
}

function write(cookie: string | null, name: string, value: string | undefined): { header: string | null; ok: boolean } {
  const event = createEvent(new Request("http://localhost/", { headers: cookie === null ? {} : { cookie } }))
  try {
    if (value === undefined) deleteChunkedCookie(event, name)
    else setChunkedCookie(event, name, value)
  } catch (error) {
    if (refused(error)) return { header: cookie, ok: false }
    throw error
  }
  return { header: withSetCookies(cookie, event.response.headers.getSetCookie()), ok: true }
}

const read = (cookie: string | null, name: string) =>
  getChunkedCookie(createEvent(new Request("http://localhost/", { headers: cookie === null ? {} : { cookie } })), name)

fuzz("chunked-cookie", {
  generate(random): Input {
    const name = random.int(0, 9) === 0 ? random.string(NAME, 6) : random.pick(["c", "session", "a.b"])
    const input: Input = { name }
    if (random.int(0, 3) === 0) input.header = random.string(HEADER, 40)
    else if (random.bool()) input.before = value(random)
    if (random.int(0, 5) > 0) input.value = value(random)
    return input
  },
  check({ name, before, value, header }) {
    let cookie: string | null = header ?? null
    let previous = header === undefined ? undefined : read(cookie, name)
    if (before !== undefined) {
      const written = write(cookie, name, before)
      if (written.ok) previous = before.toWellFormed()
      cookie = written.header
    }
    const written = write(cookie, name, value)
    const got = read(written.header, name)
    const want = written.ok ? value?.toWellFormed() : previous
    if (got !== want)
      throw new Error(`cookie ${JSON.stringify(name)} reads back ${JSON.stringify(got)}, not ${JSON.stringify(want)}`)
    for (const line of written.header?.split("; ") ?? [])
      if (line.length > 4096) throw new Error(`a cookie of ${line.length} bytes was written`)
  },
})
