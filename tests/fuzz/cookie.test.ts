import { deleteCookie, getCookie, setCookie, withSetCookies } from "../../packages/hamur/src/server/cookie.ts"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { parseCookies } from "../../packages/hamur/src/shared/cookie.ts"
import { DiagnosticError } from "../../packages/hamur/src/shared/diagnostic-link.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

interface Written {
  name: string
  value: string
  /** A second write of the same name and attributes. */
  rewrite?: string
  deleted?: true
  path?: string
  domain?: string
  maxAge?: number
  /** Milliseconds since the epoch. */
  expires?: number
  httpOnly?: boolean
  secure?: boolean
  sameSite?: string
  partitioned?: boolean
}

const TOKEN = "!#$%&'*+-.^_`|~0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
const VALUE = [
  ..."aZ09-_.!~*'()",
  ...' ;,="\\%/+?#&@:<>[]{}|^`$',
  ..."\t\n\r\0\x7f",
  ..."éß漢😀",
  "\u2028",
  "%41",
  "%",
  "%zz",
  "%E2%82%AC",
  '""',
  "=",
  "\ud800",
  "\udc00",
]
const ATTRIBUTE = [..."abc/.-_~09", "example.com", ".example.com", "/a/b", ";", " ", "\n", "é"]

function written(random: Random): Written {
  const prefix = random.pick(["", "", "", "__Host-", "__Secure-", "__host-"])
  const name =
    prefix + (random.int(0, 9) === 0 ? random.string([...TOKEN, ...' ;=,"é\n'], 8) : random.string(TOKEN, 8) || "c")
  const cookie: Written = { name, value: random.string(VALUE, 24) }
  if (random.bool()) cookie.rewrite = random.string(VALUE, 12)
  if (random.int(0, 4) === 0) cookie.deleted = true
  const path = random.pick([undefined, "/", "/a", random.string(ATTRIBUTE, 6)])
  if (path !== undefined) cookie.path = path
  const domain = random.pick([undefined, undefined, "example.com", random.string(ATTRIBUTE, 6)])
  if (domain !== undefined) cookie.domain = domain
  if (random.int(0, 3) === 0) cookie.maxAge = random.int(-2, 100_000)
  if (random.int(0, 3) === 0) cookie.expires = (random.bool() ? random.int(0, 1e9) : random.int(3e9, 4e9)) * 1000
  if (random.bool()) cookie.httpOnly = random.bool()
  if (random.bool()) cookie.secure = random.bool()
  if (random.int(0, 3) === 0) cookie.sameSite = random.pick(["lax", "strict", "none", "Lax", "", "sideways"])
  if (random.int(0, 3) === 0) cookie.partitioned = random.bool()
  return cookie
}

fuzz("cookie", {
  generate: (random) => {
    const seen = new Set<string>()
    return random.array(6, written).filter((cookie) => !seen.has(cookie.name) && seen.add(cookie.name))
  },
  check(cookies: Written[]) {
    const event = createEvent(new Request("http://localhost/"))
    const expected = new Map<string, string | undefined>()
    for (const { name, value, rewrite, deleted, expires, ...attributes } of cookies) {
      const options = {
        ...attributes,
        ...(expires === undefined ? {} : { expires: new Date(expires) }),
        sameSite: attributes.sameSite as "lax" | undefined,
      }
      try {
        setCookie(event, name, value, options)
      } catch (error) {
        // An invalid name or attribute is refused with a coded error, and nothing is written.
        if (error instanceof DiagnosticError) continue
        throw error
      }
      if (rewrite !== undefined) setCookie(event, name, rewrite, options)
      if (deleted) {
        const { maxAge: _maxAge, expires: _expires, ...kept } = options
        deleteCookie(event, name, kept)
      }
      const expired =
        attributes.maxAge !== undefined ? attributes.maxAge <= 0 : expires !== undefined && expires <= Date.now()
      expected.set(name, deleted || expired ? undefined : (rewrite ?? value).toWellFormed())
    }
    const header = withSetCookies(null, event.response.headers.getSetCookie())
    const next = createEvent(new Request("http://localhost/", { headers: header === null ? {} : { cookie: header } }))
    for (const [name, value] of expected) {
      const read = getCookie(next, name)
      if (read !== value)
        throw new Error(
          `cookie ${JSON.stringify(name)} reads back ${JSON.stringify(read)}, not ${JSON.stringify(value)}`,
        )
    }
  },
})

interface Header {
  /** Pairs a browser sends, joined by `; `. */
  pairs: Array<[name: string, value: string]>
  /** Raw text put between the pairs at the given places. */
  noise: Array<[at: number, text: string]>
}

const RAW = [...' ;=,"\t%\\', "%zz", "%E2", "%E2%82%AC", "é", "\xff", "__proto__", "constructor", "=="]
const NAMES = ["a", "b", "__proto__", "constructor", "toString", "hasOwnProperty", "__Host-a", "c.0", "chunks-2"]

fuzz("cookie-header", {
  generate: (random) => ({
    pairs: random.array(6, (r): [string, string] => [
      r.bool() ? r.pick(NAMES) : r.string(TOKEN, 6) || "n",
      r.string(VALUE, 10),
    ]),
    noise: random.int(0, 2) === 0 ? random.array(3, (r): [number, string] => [r.int(0, 6), r.string(RAW, 6)]) : [],
  }),
  check({ pairs, noise }: Header) {
    const parts = pairs.map(([name, value]) => `${name}=${encodeURIComponent(value.toWellFormed())}`)
    for (const [at, text] of noise) parts.splice(at, 0, text)
    const header = parts.join("; ")
    const cookies = parseCookies(header)
    if (Object.getPrototypeOf(cookies) !== Object.prototype) throw new Error("the parsed cookies lost their prototype")
    if (Object.keys(Object.prototype).length) throw new Error("parsing a cookie header wrote to Object.prototype")
    const event = createEvent(new Request("http://localhost/", { headers: { cookie: header } }))
    withSetCookies(header, [header])
    if (noise.length) return
    const first = new Map<string, string>()
    for (const [name, value] of pairs) if (!first.has(name)) first.set(name, value.toWellFormed())
    for (const [name, value] of first) {
      const read = getCookie(event, name)
      if (read !== value || cookies[name] !== value)
        throw new Error(
          `cookie ${JSON.stringify(name)} reads back ${JSON.stringify(read)}, not ${JSON.stringify(value)}`,
        )
    }
    if (Object.keys(cookies).length !== first.size)
      throw new Error(`read ${Object.keys(cookies).length} cookies, not ${first.size}`)
  },
})
