import { expect, test } from "bun:test"
import { globToRegExp, matchRules, parseRule, parseRules } from "./glob.ts"

const matches = (glob: string, path: string) => globToRegExp(glob).test(path)

test("* and ? stay inside one segment", () => {
  expect(matches("app/*.ts", "app/a.ts")).toBe(true)
  expect(matches("app/*.ts", "app/x/a.ts")).toBe(false)
  expect(matches("a?c", "abc")).toBe(true)
  expect(matches("a?c", "a/c")).toBe(false)
  expect(matches("*.draft.*", "about.draft.tsx")).toBe(true)
})

test("** crosses folders, with zero folders too", () => {
  expect(matches("**/*.draft.*", "about.draft.tsx")).toBe(true)
  expect(matches("**/*.draft.*", "app/pages/about.draft.client.ts")).toBe(true)
  expect(matches("app/**/x.ts", "app/x.ts")).toBe(true)
  expect(matches("app/**/x.ts", "app/a/b/x.ts")).toBe(true)
  expect(matches("app/**", "app/a/b")).toBe(true)
  expect(matches("app/**", "app")).toBe(false)
  expect(matches("a**b", "a/b")).toBe(false)
})

test("{a,b} chooses, nests and keeps a lone brace literal", () => {
  expect(matches("*.{ts,tsx}", "a.tsx")).toBe(true)
  expect(matches("*.{ts,tsx}", "a.js")).toBe(false)
  expect(matches("{a,b{1,2}}.ts", "b2.ts")).toBe(true)
  expect(matches("{a,b{1,2}}.ts", "b3.ts")).toBe(false)
  expect(matches("a{b.ts", "a{b.ts")).toBe(true)
})

test("[abc], [!abc] and a backslash escape", () => {
  expect(matches("[ab].ts", "a.ts")).toBe(true)
  expect(matches("[!ab].ts", "a.ts")).toBe(false)
  expect(matches("[a-c].ts", "b.ts")).toBe(true)
  expect(matches("\\*.ts", "*.ts")).toBe(true)
  expect(matches("\\*.ts", "a.ts")).toBe(false)
  expect(matches("a.b", "axb")).toBe(false)
})

test("a glob rule is always from the root; ! takes a path back; the last rule wins", () => {
  const rules = parseRules(["app/pages/*.draft.*", "!app/pages/keep.draft.ts"], "glob")
  expect(matchRules(rules, "app/pages/a.draft.ts")).toBe(true)
  expect(matchRules(rules, "app/pages/keep.draft.ts")).toBe(false)
  expect(matchRules(rules, "other/a.draft.ts")).toBe(false)
  expect(matchRules(parseRules(["!app/x.ts", "app/*.ts"], "glob"), "app/x.ts")).toBe(true)
})

test("a rule that matches a folder hides what is below it, and a ! cannot take it back", () => {
  const rules = parseRules(["drafts", "!drafts/a.ts"], "glob")
  expect(matchRules(rules, "drafts/a.ts")).toBe(true)
  expect(matchRules(rules, "drafts/deep/b.ts")).toBe(true)
  expect(matchRules(rules, "draftsman.ts")).toBe(false)
})

test("a trailing slash matches folders only", () => {
  const rules = parseRules(["build/"], "gitignore")
  expect(matchRules(rules, "build", true)).toBe(true)
  expect(matchRules(rules, "build")).toBe(false)
  expect(matchRules(rules, "build/a.js")).toBe(true)
  expect(matchRules(rules, "src/build/a.js")).toBe(true)
})

test("gitignore: no slash matches at any depth, a slash or a leading / anchors", () => {
  expect(matchRules(parseRules(["*.log"], "gitignore"), "a/b/c.log")).toBe(true)
  expect(matchRules(parseRules(["/*.log"], "gitignore"), "a/c.log")).toBe(false)
  expect(matchRules(parseRules(["/*.log"], "gitignore"), "c.log")).toBe(true)
  expect(matchRules(parseRules(["a/b.ts"], "gitignore"), "x/a/b.ts")).toBe(false)
  expect(matchRules(parseRules(["a/b.ts"], "gitignore"), "a/b.ts")).toBe(true)
})

test("gitignore: comments, blank lines, escaped # and !, trailing spaces", () => {
  expect(parseRule("# note", "gitignore")).toBeUndefined()
  expect(parseRule("   ", "gitignore")).toBeUndefined()
  expect(parseRule("", "gitignore")).toBeUndefined()
  expect(matchRules(parseRules(["\\#file"], "gitignore"), "#file")).toBe(true)
  expect(matchRules(parseRules(["\\!file"], "gitignore"), "!file")).toBe(true)
  expect(matchRules(parseRules(["a.ts   "], "gitignore"), "a.ts")).toBe(true)
  expect(matchRules(parseRules(["*.md", "!README.md"], "gitignore"), "docs/README.md")).toBe(false)
})

test("a character class in an ignore pattern cannot consume a directory separator", () => {
  for (const set of ["[!0-9]", "[.-0]"]) {
    const rules = parseRules([`app/pages/story${set}edit.tsx`], "gitignore")
    expect(matchRules(rules, "app/pages/story/edit.tsx")).toBe(false)
    expect(matchRules(rules, "app/pages/story.edit.tsx")).toBe(true)
  }
})
