import { expect, test } from "bun:test"
import { defineConfig } from "hamur"
import db from "./index.ts"

function typeChecks() {
  db()
  const configured = defineConfig(() => ({ use: [db({ migrate: "start", connections: {} })] }))
  // @ts-expect-error migrate is one of the named moments
  db({ migrate: "later" })
  return configured
}

test("the options of db are typed by its call", () => {
  expect(typeof typeChecks).toBe("function")
})
