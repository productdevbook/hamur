import { expect, test } from "bun:test"
import { repeatedPartialNames, repeatedPartialWarning } from "./partial.ts"

test("partials with names of their own repeat nothing", () => {
  expect(
    repeatedPartialNames(
      `<aside><hamur-partial name="side">a</hamur-partial></aside><hamur-partial data-x="1" name='main'><p>b</p></hamur-partial>`,
    ),
  ).toEqual([])
})

test("a name two partials carry is reported once, never thrown, so raw HTML cannot fail the page", () => {
  const html = `<hamur-partial name="main"></hamur-partial><div><hamur-partial name="main"></hamur-partial><hamur-partial name="main"></hamur-partial></div>`
  expect(repeatedPartialNames(html)).toEqual(["main"])
  expect(repeatedPartialWarning("main")).toBe('Partial name "main" is used twice; swaps replace the body')
})

test("markup inside an island's element, raw text and attribute values is not a partial", () => {
  const html = [
    `<hamur-partial name="main">`,
    `<hamur-island uid="i0" props="[]"><hamur-partial name="main"></hamur-partial><hamur-island uid="i1"></hamur-island><hamur-partial name="main"></hamur-partial></hamur-island>`,
    `<script>const s = '<hamur-partial name="main">';</script>`,
    `<textarea><hamur-partial name="main"></textarea>`,
    `<!-- <hamur-partial name="main"> -->`,
    `<p title="x <hamur-partial name=main>" data-name="main">&lt;hamur-partial name="main"&gt;</p>`,
    `<hamur-partial title='name="main"' name="other"></hamur-partial>`,
    `</hamur-partial>`,
  ].join("")
  expect(repeatedPartialNames(html)).toEqual([])
  expect(repeatedPartialNames(`${html}<hamur-partial name="other"></hamur-partial>`)).toEqual(["other"])
})

test("a partial without a name is no region", () => {
  expect(
    repeatedPartialNames(
      `<hamur-partial></hamur-partial><hamur-partial></hamur-partial><hamur-partial name="a"></hamur-partial>`,
    ),
  ).toEqual([])
})
