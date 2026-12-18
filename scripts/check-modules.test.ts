import { afterEach, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { checkModules } from "./check-modules.ts"

const roots: string[] = []
const ALL = ["html", "preact", "react", "solid", "svelte", "vue"]
const LIST = [
  { name: "i18n", package: "@hamur/i18n", page: "/i18n", description: "d", libraries: ALL, kind: "module" as const },
  {
    name: "alpine",
    package: "@hamur/alpine",
    page: "/alpine",
    description: "d",
    libraries: ["html"],
    kind: "module" as const,
  },
]

const entry = (over: Record<string, unknown> = {}) => ({
  name: "i18n",
  npm: "@hamur/i18n",
  description: "d",
  category: "Content",
  frameworks: "all",
  repo: "https://example.com",
  firstParty: true,
  ...over,
})
const alpine = () => entry({ name: "alpine", npm: "@hamur/alpine", frameworks: ["html"] })

function registry(content: unknown): string {
  const root = mkdtempSync(join(tmpdir(), "hamur-modules-"))
  roots.push(root)
  mkdirSync(join(root, "apps/web/data"), { recursive: true })
  writeFileSync(
    join(root, "apps/web/data/modules.json"),
    typeof content === "string" ? content : JSON.stringify(content, null, 2),
  )
  return root
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

const report = (content: unknown) => checkModules(registry(content), LIST).map((v) => v.detail)

test("a registry that agrees with the first-party list passes", () => {
  expect(
    report([
      entry(),
      alpine(),
      { ...entry({ name: "acme", npm: "acme-hamur", firstParty: false, frameworks: ["react", "vue"] }) },
    ]),
  ).toEqual([])
})

test("an entry without npm fails", () => {
  expect(report([entry(), alpine(), entry({ name: "x", npm: undefined, firstParty: false })])).toEqual([
    'modules.json entry "x" has no npm name',
  ])
})

test("a duplicate name fails", () => {
  expect(report([entry(), alpine(), entry({ npm: "other", firstParty: false })])).toEqual([
    'modules.json entry "i18n" is listed twice',
  ])
})

test("an unknown framework id fails", () => {
  expect(
    report([entry(), alpine(), entry({ name: "x", npm: "x", firstParty: false, frameworks: ["react", "lit"] })]),
  ).toEqual([
    'modules.json entry "x" has unknown framework "lit"; use angular, html, preact, qwik, react, solid, svelte, vue',
  ])
})

test("qwik is a framework id and all does not expand to it", () => {
  expect(
    report([entry(), alpine(), entry({ name: "x", npm: "x", firstParty: false, frameworks: ["qwik", "react"] })]),
  ).toEqual([])
  const withQwik = [{ ...LIST[0]!, libraries: [...ALL, "qwik"] }, LIST[1]!]
  expect(checkModules(registry([entry(), alpine()]), withQwik).map((v) => v.detail)).toEqual([
    'modules.json entry "i18n" lists frameworks html, preact, react, solid, svelte, vue; packages/hamur/src/cli/modules.ts lists html, preact, qwik, react, solid, svelte, vue',
  ])
})

test("frameworks that are neither all nor a list fail", () => {
  expect(report([entry(), alpine(), entry({ name: "x", npm: "x", firstParty: false, frameworks: "some" })])).toEqual([
    'modules.json entry "x" must set frameworks to "all" or a list of framework ids',
  ])
})

test("a first-party entry outside @hamur/ fails", () => {
  expect(report([entry(), alpine(), entry({ name: "x", npm: "acme-x" })])).toEqual([
    'modules.json entry "x" is first-party but its npm name "acme-x" is not in @hamur/',
  ])
})

test("a first-party module of the list that the registry lacks fails", () => {
  expect(report([entry()])).toEqual([
    'modules.json lacks the first-party module "@hamur/alpine" of packages/hamur/src/cli/modules.ts',
  ])
})

test("a first-party entry whose frameworks differ from the list fails", () => {
  expect(report([entry({ frameworks: ["react", "html"] }), alpine()])).toEqual([
    'modules.json entry "i18n" lists frameworks html, react; packages/hamur/src/cli/modules.ts lists html, preact, react, solid, svelte, vue',
  ])
})

test("a missing field, a non-object entry and a bad file fail with their own message", () => {
  expect(
    report([
      entry(),
      alpine(),
      entry({ name: "x", npm: "x", firstParty: "yes", description: "", category: undefined, repo: undefined }),
    ]),
  ).toEqual([
    'modules.json entry "x" has no description',
    'modules.json entry "x" has no category',
    'modules.json entry "x" has no repo',
    'modules.json entry "x" must set firstParty to true or false',
  ])
  expect(report([entry(), alpine(), 3])).toEqual(["modules.json entry #3 is not an object"])
  expect(report([entry(), alpine(), {}])).toEqual(["modules.json entry #3 has no name"])
  expect(report({})).toEqual(["modules.json must be an array of entries"])
  expect(report("[")).toHaveLength(1)
})

test("a violation carries the line of the entry's name", () => {
  const root = registry([entry(), alpine(), entry({ name: "x", npm: undefined, firstParty: false })])
  const text = readFileSync(join(root, "apps/web/data/modules.json"), "utf8")
  const line = text.split("\n").findIndex((row) => row.includes('"name": "x"')) + 1
  expect(checkModules(root, LIST)[0]).toMatchObject({ file: "apps/web/data/modules.json", line })
})

test("the committed registry agrees with the first-party list", () => {
  expect(checkModules(join(import.meta.dir, ".."))).toEqual([])
})
