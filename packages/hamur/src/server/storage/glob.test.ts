import { describe, expect, test } from "bun:test"
import { globMatcher } from "./glob.ts"

const matches = (pattern: string, name: string) => globMatcher(pattern)(name)

describe("globMatcher", () => {
  test("* stays inside a segment, ** crosses segments, ? is one character", () => {
    expect(matches("*.bak", "x.bak")).toBe(true)
    expect(matches("*.bak", "a/x.bak")).toBe(false)
    expect(matches("**/*.bak", "x.bak")).toBe(true)
    expect(matches("**/*.bak", "a/b/x.bak")).toBe(true)
    expect(matches("tmp/**", "tmp/x")).toBe(true)
    expect(matches("tmp/**", "tmp/x/y")).toBe(true)
    expect(matches("tmp/**", "tmp")).toBe(false)
    expect(matches("tmp/**", "tmpx/y")).toBe(false)
    expect(matches("a?c", "abc")).toBe(true)
    expect(matches("a?c", "a/c")).toBe(false)
    expect(matches("a?c", "ac")).toBe(false)
    expect(matches("a**b", "a/x/b")).toBe(true)
  })

  test("dot segments match like any other, where Bun and Node disagreed", () => {
    expect(matches("*", ".env")).toBe(true)
    expect(matches("**", ".a/b")).toBe(true)
    expect(matches("tmp/**", "tmp/.x")).toBe(true)
    expect(matches(".*", ".env")).toBe(true)
    expect(matches("**/.cache/**", "a/.cache/x")).toBe(true)
  })

  test("{a,b} picks an alternative, an unclosed { is a literal", () => {
    expect(matches("*.{bak,tmp}", "x.tmp")).toBe(true)
    expect(matches("*.{bak,tmp}", "x.log")).toBe(false)
    expect(matches("{a,b/*}", "b/c")).toBe(true)
    expect(matches("a{b", "a{b")).toBe(true)
    expect(matches("{a\\,b,c}", "a,b")).toBe(true)
    expect(matches("{a\\,b,c}", "c")).toBe(true)
    expect(matches("{a\\,b,c}", "a")).toBe(false)
    expect(matches("{a\\\\,b}", "b")).toBe(true)
    expect(matches("{a\\\\,b}", "a\\")).toBe(true)
  })

  test("! [ ] and the regex characters are ordinary, a backslash escapes", () => {
    expect(matches("!a", "b")).toBe(false)
    expect(matches("!a", "!a")).toBe(true)
    expect(matches("[ab]", "a")).toBe(false)
    expect(matches("[ab]", "[ab]")).toBe(true)
    expect(matches("a\\*", "a*")).toBe(true)
    expect(matches("a\\*", "ab")).toBe(false)
    expect(matches("a.b+c(d)", "a.b+c(d)")).toBe(true)
    expect(matches("a.b", "axb")).toBe(false)
  })

  test("the match is case-sensitive", () => {
    expect(matches("*.BAK", "x.bak")).toBe(false)
    expect(matches("Tmp/**", "tmp/x")).toBe(false)
    expect(matches("tmp/**", "tmp/X")).toBe(true)
  })
})
