import { expect, test } from "bun:test"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { requireApp } from "./require-app.ts"

test("throws the adapter's diagnostic with the name of the caller", () => {
  let thrown: unknown
  try {
    requireApp("useRoute", "HAMUR_E4001")
  } catch (error) {
    thrown = error
  }
  expect(thrown).toBeInstanceOf(DiagnosticError)
  expect((thrown as DiagnosticError).code).toBe("HAMUR_E4001")
  expect((thrown as DiagnosticError).text).toBe("useRoute() must be called inside a Hamur app")
})
