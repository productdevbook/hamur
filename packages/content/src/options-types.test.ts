import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import content from "./index.ts"

function typeChecks() {
  content()
  const configured = defineConfig(() => ({ use: [content({ clientQuery: "local", chunkSize: 500 })] }))
  // @ts-expect-error clientQuery is api or local
  content({ clientQuery: "remote" })
  return configured
}

test("the options of content are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
