import { expect, test } from "bun:test"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { requireApp } from "./require-app.ts"

const HAMUR_E4001 = { code: "HAMUR_E4001", message: "{name} must be used inside a Hamur app" } as const

test("throws the adapter's diagnostic with the name of the caller", () => {
  let thrown: unknown
  try {
    requireApp("useRoute", HAMUR_E4001)
  } catch (error) {
    thrown = error
  }
  expect(thrown).toBeInstanceOf(DiagnosticError)
  expect((thrown as DiagnosticError).code).toBe("HAMUR_E4001")
  expect((thrown as DiagnosticError).text).toBe("useRoute() must be used inside a Hamur app")
})
