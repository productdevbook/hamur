import { posix, win32 } from "node:path"
import { createEvent } from "../../packages/hamur/src/server/event.ts"
import { serveStatic } from "../../packages/hamur/src/server/serve-static.ts"
import {
  isPublicPath,
  publicNames,
  resolveStaticPath,
  servePublic,
  staticCandidates,
} from "../../packages/hamur/src/shared/static.ts"
import { fuzz, type Random } from "../utils/fuzz.ts"

interface Input {
  /** Segments of a request path, joined by `/`: read raw, through the URL parser, and as a route's catch-all. */
  segments: string[]
  baseURL: string
  /** Plain names that must read back as the path they are encoded from. */
  names: string[]
}

const SEGMENT = [
  ..."aZ09-_~.:@!$&'()*+,;= ",
  "..",
  ".",
  "%2e",
  "%2E%2e",
  "%2f",
  "%2F",
  "%5c",
  "%5C",
  "\\",
  "%00",
  "%",
  "%zz",
  "%E2%82%AC",
  "%C0%AE",
  "é",
  "C:",
  "c%3A",
  "C%3a",
  ".well-known",
  ".git",
  ".env",
  "index.html",
  "a.html",
  "_payload.json",
  "?",
  "#",
  "",
]
const NAME = [..."aZ09-_~:@!$&'()*+,;= %?#", "é", "😀", "a.b", "x.html"]

const segment = (random: Random) => random.string(SEGMENT, 4)
function name(random: Random): string {
  const text = random.string(NAME, 8).trim() || "a"
  return /^[a-zA-Z]:/.test(text) ? `x${text}` : text
}

const POSIX_ROOT = "/srv/app/public"
const WIN32_ROOT = "C:\\srv\\app\\public"

/** A path handed to the file source: below the root on POSIX and on Windows, and no NUL. */
function assertBelow(path: string, what: string): void {
  if (path.includes("\0")) throw new Error(`${what} ${JSON.stringify(path)} holds a NUL`)
  if (!posix.resolve(POSIX_ROOT, path).startsWith(`${POSIX_ROOT}/`))
    throw new Error(`${what} ${JSON.stringify(path)} leaves ${POSIX_ROOT}`)
  if (!win32.resolve(WIN32_ROOT, path).startsWith(`${WIN32_ROOT}\\`))
    throw new Error(`${what} ${JSON.stringify(path)} leaves ${WIN32_ROOT}`)
}

const VARIANT = /\.(?:br|zst|gz)$/

fuzz("static-path", {
  generate: (random): Input => ({
    segments: random.array(5, segment),
    baseURL: random.pick(["/", "/", "/base/", "/a%2Fb/"]),
    names: random.array(4, name),
  }),
  async check({ segments, baseURL, names }) {
    const pathname = `/${segments.join("/")}`
    for (const path of staticCandidates(pathname)) {
      assertBelow(path, "the candidate")
      if (!isPublicPath(path)) throw new Error(`the candidate ${JSON.stringify(path)} is a hidden file`)
      if (!publicNames({ [path]: {} }).includes(decodeURIComponent(pathname)))
        throw new Error(`the names of ${JSON.stringify(path)} lack ${JSON.stringify(pathname)}, which reaches it`)
    }

    let request: Request | undefined
    try {
      request = new Request(`http://localhost${baseURL === "/" ? "" : baseURL.slice(0, -1)}${pathname}`, {
        headers: { "accept-encoding": "br, gzip, zstd" },
      })
    } catch {}
    if (request) {
      await servePublic(request, {
        baseURL,
        read: async (path) => {
          assertBelow(path, "the public file")
          if (!isPublicPath(path.replace(VARIANT, "")))
            throw new Error(`the public file ${JSON.stringify(path)} is hidden`)
          return { size: 1, mtimeMs: 0, open: () => "x" }
        },
      })
    }

    const decoded = segments.filter(Boolean).map((text) => {
      try {
        return decodeURIComponent(text)
      } catch {
        return text
      }
    })
    const event = createEvent(new Request("http://localhost/files"), {
      params: decoded.length ? { path: decoded } : {},
    })
    const meta = (id: string) => {
      if (id !== "") assertBelow(id, "the serveStatic id")
      return undefined
    }
    await serveStatic(event, { getMeta: meta, getContents: () => "x" })

    if (names.length && names.every((part) => !part.startsWith("."))) {
      const encoded = `/${names.map(encodeURIComponent).join("/")}`
      const read = resolveStaticPath(encoded)
      if (read !== names.join("/"))
        throw new Error(
          `${JSON.stringify(encoded)} resolves to ${JSON.stringify(read)}, not ${JSON.stringify(names.join("/"))}`,
        )
    }
  },
})
