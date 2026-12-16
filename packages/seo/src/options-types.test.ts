import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import seo from "./index.ts"

function typeChecks() {
  seo()
  const configured = defineConfig(() => ({ use: [seo({ sitemap: false, llms: true })] }))
  // @ts-expect-error sitemap is a boolean or an object
  seo({ sitemap: 1 })
  return configured
}

test("the options of seo are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
