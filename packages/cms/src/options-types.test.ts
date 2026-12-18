import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import cms from "./index.ts"

function typeChecks() {
  cms()
  const configured = defineConfig(() => ({
    use: [cms({ tenancy: { baseDomain: "sites.example.com" }, search: { collections: ["posts"] } })],
  }))
  // @ts-expect-error retentionDays is a number
  cms({ retentionDays: "30" })
  // @ts-expect-error deployment is same or separate
  cms({ admin: { deployment: "both" } })
  return configured
}

test("the options of cms are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
