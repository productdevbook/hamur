import { expect, test } from "bun:test"
import { earlyScrollGlobal } from "../shared/app-id.ts"
import { cspHash } from "../shared/csp.ts"
import { scrollRestoreHash, scrollRestoreScript, scrollRestoreText } from "./scroll-restore.ts"

test("the text is one expression that names the root, the entry's history key, the tab's item, the loader and the result global", () => {
  const text = scrollRestoreText("root")
  expect(text.startsWith("((r,k,s,l,n)=>{try{")).toBe(true)
  expect(text.endsWith('})("root","hamurKey","hamur:scroll","__hamur_loader","__hamur_scroll")')).toBe(true)
  expect(earlyScrollGlobal()).toBe("__hamur_scroll")
  expect(text).not.toContain("</script")
  expect(text.length).toBeLessThan(800)
})

test("the text of an app with an appId names that app's own key, item, loader and global", () => {
  const text = scrollRestoreText("__docs", "docs")
  expect(text.endsWith('})("__docs","docsKey","docs:scroll","__docs_loader","__docs_scroll")')).toBe(true)
  expect(text).not.toContain("</script")
  expect(scrollRestoreText("root", "hamur")).toBe(scrollRestoreText("root"))
})

test("a root id is written as JSON that cannot end the script", () => {
  expect(scrollRestoreText('a"</script><b')).toContain('("a\\"\\u003c/script>\\u003cb",')
})

test("the script carries the request's nonce, and a hash is made once per text", async () => {
  const text = scrollRestoreText("root")
  expect(scrollRestoreScript(text, 'n"1')).toBe(`<script nonce="n&quot;1">${text}</script>`)
  expect(scrollRestoreScript(text)).toBe(`<script>${text}</script>`)
  expect(scrollRestoreHash(text)).toBe(scrollRestoreHash(text))
  expect(await scrollRestoreHash(text)).toBe(await cspHash(text))
})
