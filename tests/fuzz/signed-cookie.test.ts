import {
  flushSignedCookies,
  getSignedCookie,
  setCookie,
  withSetCookies,
} from "../../packages/hamur/src/server/cookie.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { parseCookies } from "../../packages/hamur/src/shared/cookie.ts"
import { DiagnosticError } from "../../packages/hamur/src/shared/diagnostic-link.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

interface Input {
  name: string
  value: string
  /** The secrets, by index into `SECRETS`: the write signs with the first, the read verifies with each. */
  signs: number[]
  verifies: number[]
  /** The name read back, when not the one written. */
  readName?: string
  /** A character of the written cookie replaced: its index, modulo the length, and the new one. */
  tamper?: { at: number; char: string }
  /** A raw `cookie` header read instead of the written one. */
  header?: string
}

const SECRETS = ["s".repeat(32), "a secret that is long enough to sign a cookie", "é".repeat(32)]
const NAME = [..."aZ09-_.!~*'", "c", "session", " ", ";", "é"]
const VALUE = [..."aZ09-_.!~*'()", ...' ;,="\\%/+?#&@', ..."\t\n\r\0", "é", "😀", "\ud800", "%41", ".", ".."]
const HEADER = [...'aZ09=;, .-_%"', "c", "session", "=", ".", "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA", "%2E", "é"]
const B64 = [..."AZaz09-_.=+/%"]

const indexes = (random: Random) => random.array(3, (r) => r.int(0, SECRETS.length - 1))

fuzz("signed-cookie", {
  generate(random): Input {
    const name = random.int(0, 9) === 0 ? random.string(NAME, 6) : random.pick(["c", "session"])
    const input: Input = { name, value: random.string(VALUE, 16), signs: indexes(random), verifies: indexes(random) }
    if (random.int(0, 5) === 0) input.readName = random.pick(["c", "session", `${name}x`])
    if (random.int(0, 3) === 0) input.tamper = { at: random.int(0, 200), char: random.pick(B64) }
    if (random.int(0, 5) === 0) input.header = random.string(HEADER, 30)
    return input
  },
  async check({ name, value, signs, verifies, readName, tamper, header }) {
    const event = createEvent(new Request("http://localhost/"))
    const signed = signs.map((index) => SECRETS[index]!)
    const verify = verifies.map((index) => SECRETS[index]!)
    let lines: string[] = []
    let written = true
    try {
      setCookie(event, name, value, { signed })
      lines = (await flushSignedCookies(event)).map(([, line]) => line)
    } catch (error) {
      if (!(error instanceof DiagnosticError)) throw error
      written = false
    }
    let cookie = header ?? withSetCookies(null, lines)
    if (tamper && cookie && header === undefined) {
      const at = tamper.at % cookie.length
      if (cookie[at] !== "=" && cookie[at] !== ";") cookie = cookie.slice(0, at) + tamper.char + cookie.slice(at + 1)
    }
    const next = createEvent(new Request("http://localhost/", { headers: cookie ? { cookie } : {} }))
    let read: string | undefined
    try {
      read = await getSignedCookie(next, readName ?? name, verify)
    } catch (error) {
      if (error instanceof DiagnosticError && verify.length === 0) return
      throw error
    }
    const key = readName ?? name
    const untouched =
      header === undefined && parseCookies(cookie)[key] === parseCookies(withSetCookies(null, lines))[key]
    const want =
      written && untouched && signed.length > 0 && key === name && verify.includes(signed[0]!)
        ? value.toWellFormed()
        : undefined
    if (read !== want)
      throw new Error(
        `cookie ${JSON.stringify(cookie)} reads back ${JSON.stringify(read)}, not ${JSON.stringify(want)}`,
      )
  },
})
