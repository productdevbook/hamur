import { expect, test } from "bun:test"
import { folderQuery, narrowSearch, payloadKey, queryFolder } from "./payload-key.ts"

const keyOf = (path: string, search: string, keys: string[]) => payloadKey(path, narrowSearch(search, keys).slice(1))

test("the key of a page whose loaders declare framework keeps that key alone, sorted and in URL order", () => {
  const rows: Array<[string, string, string]> = [
    ["", "/docs/dialog", ""],
    ["?utm_source=x", "/docs/dialog", ""],
    ["?framework=vue", "/docs/dialog?framework=vue", "framework~3Dvue"],
    ["?utm_source=x&framework=vue", "/docs/dialog?framework=vue", "framework~3Dvue"],
    ["?framework=cobol", "/docs/dialog?framework=cobol", "framework~3Dcobol"],
  ]
  for (const [search, key, folder] of rows) {
    expect([search, keyOf("/docs/dialog", search, ["framework"])]).toEqual([search, key])
    expect([search, queryFolder(narrowSearch(search, ["framework"]).slice(1))]).toEqual([search, folder])
  }
  expect(keyOf("/docs/dialog", "?x=1", [])).toBe("/docs/dialog")
  expect(narrowSearch("?b=2&a=1&b=1", ["a", "b"])).toBe("?a=1&b=2&b=1")
})

test("a folder name escapes every character outside a-z0-9._- as ~ and two uppercase hex digits", () => {
  expect(queryFolder("framework=vue")).toBe("framework~3Dvue")
  expect(queryFolder("a=1&b=2")).toBe("a~3D1~26b~3D2")
  expect(queryFolder(narrowSearch("?a=x~y", ["a"]).slice(1))).toBe("a~3Dx~257~45y")
  expect(queryFolder(narrowSearch("?q=a+b", ["q"]).slice(1))).toBe("q~3Da~2Bb")
  expect(queryFolder(narrowSearch("?q=a b", ["q"]).slice(1))).toBe("q~3Da~2Bb")
  expect(queryFolder(narrowSearch("?q=a%2Bb", ["q"]).slice(1))).toBe("q~3Da~252~42b")
  expect(queryFolder(narrowSearch("?tag=a&tag=b", ["tag"]).slice(1))).toBe("tag~3Da~26tag~3Db")
  expect(queryFolder("é")).toBe("~C3~A9")
  expect(queryFolder("framework=Vue")).toBe("framework~3D~56ue")
})

test("two queries that differ in case only get names that differ beyond case", () => {
  const upper = queryFolder("framework=Vue")
  const lower = queryFolder("framework=vue")
  expect(upper.toLowerCase()).not.toBe(lower.toLowerCase())
  expect(folderQuery(upper)).toBe("framework=Vue")
  expect(folderQuery("framework~3D~56ue".replace("~56", "V"))).toBeUndefined()
})

test("the root path keeps its key", () => {
  expect(keyOf("/", "?lang=en", ["lang"])).toBe("/?lang=en")
  expect(keyOf("/", "", ["lang"])).toBe("/")
})

test("two queries never share a folder name: every name decodes back to its query", () => {
  const alphabet = ["a", "b", "=", "&", "~", "%", "+", " ", "é", "-", ".", "_", "?", "#", "/", "Z", "9"]
  const seen = new Map<string, string>()
  for (let run = 0; run < 2000; run++) {
    const length = 1 + Math.floor(Math.random() * 12)
    const query = Array.from({ length }, () => alphabet[Math.floor(Math.random() * alphabet.length)]).join("")
    const name = queryFolder(query)
    expect(name).toMatch(/^(?:[a-z0-9._-]|~[0-9A-F]{2})+$/)
    expect(folderQuery(name)).toBe(query)
    const other = seen.get(name.toLowerCase())
    if (other !== undefined) expect(other).toBe(query)
    seen.set(name.toLowerCase(), query)
  }
  expect(folderQuery("a~3")).toBeUndefined()
  expect(folderQuery("a%3D")).toBeUndefined()
})
