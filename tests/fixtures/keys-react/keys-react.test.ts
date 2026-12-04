import { expect, test } from "bun:test"
import { keyTests } from "../../utils/keys.ts"

const page = keyTests("keys-react", { first: "10", second: "20", name: "Ada" })

test("useAsyncData(handler, input) keys itself from the handler", () => {
  expect(page.html()).toContain("$fn:")
  expect(page.html()).toContain(`<p id="post">{&quot;id&quot;:1,&quot;title&quot;:&quot;Hello&quot;}</p>`)
})
