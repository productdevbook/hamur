import { expect, test } from "bun:test"
import { merge } from "../shared/merge.ts"
import { parseRc, parseValue } from "./rc.ts"

const RC_ONLY =
  "cannot be set in an rc file; it holds developer settings (devServer, logLevel, debug); set it in hamur.config.ts"

test("comments and blank lines are skipped, a later # is part of the value, and key and value are trimmed", () => {
  const { config, entries } = parseRc(
    "# mine\n\n   # indented\n devServer.host = 0.0.0.0 \nlogLevel=warn # loud\n",
    ".hamurrc",
  )
  expect(config as unknown).toEqual({ devServer: { host: "0.0.0.0" }, logLevel: "warn # loud" })
  expect(entries.map(({ key, line }) => [key, line])).toEqual([
    ["devServer.host", 4],
    ["logLevel", 5],
  ])
})

test("a value is JSON, else the text as written", () => {
  expect(parseValue("true")).toBe(true)
  expect(parseValue("3000")).toBe(3000)
  expect(parseValue('"a b"')).toBe("a b")
  expect(parseValue('["/", "/about"]')).toEqual(["/", "/about"])
  expect(parseValue('{"poll":300}')).toEqual({ poll: 300 })
  expect(parseValue("/about")).toBe("/about")
  expect(parseValue("")).toBe("")
  const { config } = parseRc('devServer.open=true\ndevServer.port=4000\ndebug={"hooks":true}\n', "~/.hamurrc")
  expect(config).toEqual({ devServer: { open: true, port: 4000 }, debug: { hooks: true } })
})

test("key[]=value appends to one array that the file creates", () => {
  const { config, entries } = parseRc("devServer.warmup[]=/\ndevServer.warmup[]=/pricing\n", ".hamurrc")
  expect(config).toEqual({ devServer: { warmup: ["/", "/pricing"] } })
  expect(entries.every((entry) => entry.append && entry.key === "devServer.warmup")).toBe(true)
})

test("__proto__, constructor and prototype are refused with the line, and nothing reaches Object.prototype", () => {
  expect(() => parseRc("devServer.open=true\n__proto__.polluted=1\n", ".hamurrc")).toThrow(
    '.hamurrc:2: HAMUR_E0011 "__proto__" cannot be a key',
  )
  expect(() => parseRc("devServer.constructor=1\n", "~/.hamurrc")).toThrow(
    '~/.hamurrc:1: HAMUR_E0011 "constructor" cannot be a key',
  )
  expect(() => parseRc("\n\ndebug.prototype.hooks=true\n", ".hamurrc")).toThrow(
    '.hamurrc:3: HAMUR_E0011 "prototype" cannot be a key',
  )
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
})

test("a JSON value that holds __proto__ is stored and merged without touching a prototype", () => {
  const { config } = parseRc(
    'debug={"__proto__":{"polluted":1}}\ndevServer={"__proto__":{"polluted":2}}\ndevServer.open=true\n',
    ".hamurrc",
  )
  const devServer = config.devServer as Record<string, unknown>
  expect(Object.getPrototypeOf(devServer)).toBe(Object.prototype)
  expect(devServer.open).toBe(true)
  const merged = merge<Record<string, Record<string, unknown>>>(config, { devServer: { port: 3000 } })
  expect(Object.getPrototypeOf(merged.devServer)).toBe(Object.prototype)
  expect(merged.devServer!.polluted).toBeUndefined()
  expect(({} as Record<string, unknown>).polluted).toBeUndefined()
})

test("a key outside devServer, logLevel and debug fails with its line and the file as the user knows it", () => {
  expect(() => parseRc("# home\ndevServer.open=true\nssr=false\n", ".hamurrc")).toThrow(
    '.hamurrc:3: HAMUR_E0036 "ssr" ' + RC_ONLY,
  )
  expect(() => parseRc("build.minify=false\n", "~/.hamurrc")).toThrow(
    '~/.hamurrc:1: HAMUR_E0036 "build.minify" ' + RC_ONLY,
  )
  expect(() => parseRc("experimental.lazyDev=true\n", ".hamurrc")).toThrow(
    '.hamurrc:1: HAMUR_E0036 "experimental.lazyDev" ' + RC_ONLY,
  )
})

test("a line without = names its line number, and a key that is no path is refused", () => {
  expect(() => parseRc("logLevel=warn\ndevServer.open\n", ".hamurrc")).toThrow(
    '.hamurrc:2: HAMUR_E0035 expected key=value (got "devServer.open")',
  )
  expect(() => parseRc("devServer..open=true\n", ".hamurrc")).toThrow(
    '.hamurrc:1: HAMUR_E0011 "devServer..open" is not a key path such as devServer.port',
  )
})
