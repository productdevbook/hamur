import {
  createRouter,
  DuplicateRouteError,
  InvalidPatternError,
  MalformedPathError,
  parsePattern,
  splitPath,
  type RouteMatch,
  type Segment,
} from "../../packages/hamur/src/router/index.ts"
import { fillMixed } from "../../packages/hamur/src/router/pattern.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

interface Input {
  routes: string[]
  caseSensitive: boolean
  path: string
  /** The route the path was written from, which some route must then match. */
  from?: string
}

const LITERALS = ["a", "b", "users", "A", "v1", "x.html", "é", "100%", "a\\:b", "-", "~"]
const SEPARATORS = ["-", ".", "_", "~", "-x-", ".html", "at", "-a."]
const VALUE = [..."aZ09-._~", "/", "%", " ", "é", "\n", "?", "#", ":", "A-B", "--", ".."]
const PATH = [
  ..."aZ/-._~:@!$&'()*+,;=",
  "%",
  "%2F",
  "%2f",
  "%0A",
  "%00",
  "%zz",
  "%E2%82%AC",
  "%ED%A0%80",
  "%C3",
  "..",
  "//",
  "é",
]

function pattern(random: Random): string {
  const segments: string[] = []
  let names = 0
  const param = () => `:p${names++}`
  for (let count = random.int(0, 4); count > 0; count--) {
    const kind = random.int(0, 9)
    if (kind <= 3) segments.push(random.pick(LITERALS))
    else if (kind <= 5) segments.push(param())
    else if (kind <= 7) {
      const params = random.int(1, 3)
      let text = random.bool() ? random.pick(["pre", "v", "-"]) : ""
      for (let i = 0; i < params; i++) {
        if (i > 0) text += random.pick(SEPARATORS)
        text += param()
        if (params === 1 && random.int(0, 3) === 0) text += "?"
      }
      if (random.bool()) text += random.pick(SEPARATORS)
      segments.push(text)
    } else {
      segments.push(random.pick([`${param()}?`, `**:p${names++}`, `**:p${names++}?`]))
      break
    }
  }
  return `/${segments.join("/")}`
}

function value(random: Random): string {
  if (random.int(0, 9) === 0) return `${random.string(VALUE, 3) || "a"}`.repeat(random.int(50, 3000))
  return random.string(VALUE, 6) || "v"
}

/** A path that `pattern` matches, its params filled with generated text. */
function written(random: Random, segments: Segment[]): string {
  const out: string[] = []
  const values = new Map<string, string>()
  const of = (name: string) => {
    if (!values.has(name)) values.set(name, value(random))
    return values.get(name)!
  }
  for (const segment of segments) {
    switch (segment.kind) {
      case "static":
        out.push(encodeURIComponent(segment.text))
        break
      case "param":
        out.push(encodeURIComponent(of(segment.name)))
        break
      case "mixed": {
        const given = new Map<string, string | undefined>()
        // Left out, an optional param whose run takes the whole segment leaves an empty one, which no route matches.
        const leavable = fillMixed(segment.parts, () => undefined) !== ""
        for (const part of segment.parts)
          if (typeof part !== "string")
            given.set(
              part.param,
              part.optional && leavable && random.bool() ? undefined : encodeURIComponent(of(part.param)),
            )
        out.push(fillMixed(segment.parts, (name) => given.get(name), encodeURIComponent))
        break
      }
      case "optional":
        if (random.bool()) out.push(encodeURIComponent(of(segment.name)))
        break
      default:
        for (let count = random.int(segment.kind === "catchAll" ? 1 : 0, 3); count > 0; count--)
          out.push(encodeURIComponent(value(random)))
    }
  }
  return `/${out.join("/")}${random.int(0, 4) === 0 ? "/" : ""}`
}

function anyPath(random: Random): string {
  const raw = random.int(0, 4) === 0 ? random.string(PATH, 3).repeat(random.int(100, 3000)) : random.string(PATH, 30)
  return new URL(`http://localhost/${raw}`).pathname
}

/** The segments `match` stands for: the pattern's statics and the params it gave. */
function rebuilt(pattern: string, params: RouteMatch<string>["params"]): string[] {
  const out: string[] = []
  for (const segment of parsePattern(pattern)) {
    switch (segment.kind) {
      case "static":
        out.push(segment.text)
        break
      case "mixed":
        out.push(fillMixed(segment.parts, (name) => params[name] as string | undefined))
        break
      case "param":
      case "optional": {
        const param = params[segment.name]
        if (param === undefined && segment.kind === "param") throw new Error(`param ${segment.name} is missing`)
        if (param !== undefined) {
          if (typeof param !== "string" || param === "")
            throw new Error(`param ${segment.name} is ${JSON.stringify(param)}`)
          out.push(param)
        }
        break
      }
      default:
        out.push(...(params[segment.name] as string[]))
    }
  }
  return out
}

function decoded(path: string): string[] {
  return splitPath(path).map((segment) => (segment.includes("%") ? decodeURIComponent(segment) : segment))
}

fuzz("router", {
  generate(random): Input {
    const routes = random.array(8, pattern)
    const caseSensitive = random.int(0, 3) !== 0
    const from = routes.length && random.int(0, 2) !== 0 ? random.pick(routes) : undefined
    let segments: Segment[] | undefined
    try {
      segments = from === undefined ? undefined : parsePattern(from)
    } catch {}
    if (from === undefined || segments === undefined) return { routes, caseSensitive, path: anyPath(random) }
    return { routes, caseSensitive, path: written(random, segments), from }
  },
  check({ routes, caseSensitive, path, from }: Input) {
    const router = createRouter<string>({ caseSensitive })
    const refused = new Set<string>()
    for (const route of routes) {
      try {
        router.insert(route, route)
      } catch (error) {
        if (!(error instanceof InvalidPatternError || error instanceof DuplicateRouteError)) throw error
        if (error instanceof InvalidPatternError) refused.add(route)
      }
    }
    if (from !== undefined && refused.has(from)) from = undefined
    let match: RouteMatch<string> | undefined
    try {
      match = router.match(path)
    } catch (error) {
      if (error instanceof MalformedPathError && from === undefined) return
      throw error
    }
    if (!match) {
      if (from !== undefined) throw new Error(`no route matches ${path}, written from ${from}`)
      return
    }
    const fold = (segments: string[]) => (caseSensitive ? segments : segments.map((text) => text.toLowerCase()))
    const want = JSON.stringify(fold(decoded(path)))
    const got = JSON.stringify(fold(rebuilt(match.data, match.params)))
    if (got !== want) throw new Error(`${match.data} matches ${path} with params that give ${got}, not ${want}`)
    if (match.canonical !== undefined) {
      if (caseSensitive) throw new Error(`a case-sensitive match has canonical ${match.canonical}`)
      const again = router.match(match.canonical)
      if (again?.data !== match.data || again.canonical !== undefined)
        throw new Error(`canonical ${match.canonical} of ${path} matches ${again?.data}, not ${match.data}`)
    }
  },
})
