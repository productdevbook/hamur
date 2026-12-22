import { expect, test } from "bun:test"
import { diagnostic } from "../shared/diagnostic-link.ts"
import { entriesStub } from "./entries-stub.ts"
import { isHandlerReference } from "./server-function.ts"

test("the stub of the entries handler of a page throws at a call and at a read of its id or url, naming the page", () => {
  const stub = entriesStub("listParams", "/posts/:id")
  const error = diagnostic(
    "HAMUR_E3085",
    "listParams is the entries of /posts/:id: the build calls it, and it has no address. Write another handler for the browser",
  )
  expect(() => (stub as unknown as () => unknown)()).toThrow(error)
  expect(() => stub.id).toThrow(error)
  expect(() => stub.url).toThrow(error)
  expect(isHandlerReference(stub)).toBe(true)
})
