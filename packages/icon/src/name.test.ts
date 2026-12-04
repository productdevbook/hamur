import { expect, test } from "bun:test"
import { normalizeName, type IconName } from "./name.ts"

const PREFIXES = ["mdi", "material", "material-symbols", "simple-icons"]

const CASES: Array<[string, string[], string, IconName | undefined]> = [
  ["mdi:home", PREFIXES, "i-", { prefix: "mdi", name: "home" }],
  ["simple-icons:github", [], "i-", { prefix: "simple-icons", name: "github" }],
  ["i-mdi-home", PREFIXES, "i-", { prefix: "mdi", name: "home" }],
  ["i-mdi:home", [], "i-", { prefix: "mdi", name: "home" }],
  ["i-material-symbols-home", PREFIXES, "i-", { prefix: "material-symbols", name: "home" }],
  ["i-material-symbols", PREFIXES, "i-", { prefix: "material", name: "symbols" }],
  ["icon-mdi-account-box", PREFIXES, "icon-", { prefix: "mdi", name: "account-box" }],
  ["i-mdi-home", [], "i-", undefined],
  ["i-mdi-", PREFIXES, "i-", undefined],
  ["home", PREFIXES, "i-", undefined],
  ["MyLogo", PREFIXES, "i-", undefined],
  ["Mdi:Home", PREFIXES, "i-", undefined],
  ["mdi:", PREFIXES, "i-", undefined],
  ["mdi:home:x", PREFIXES, "i-", undefined],
]

for (const [input, prefixes, selector, expected] of CASES) {
  test(`normalizeName(${JSON.stringify(input)}) is ${expected ? `${expected.prefix}:${expected.name}` : "no name"}`, () => {
    expect(normalizeName(input, prefixes, selector)).toEqual(expected)
  })
}
