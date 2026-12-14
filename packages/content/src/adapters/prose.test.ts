import { expect, test } from "bun:test"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5375 } from "hamur/diagnostics/content/HAMUR_E5375"

test("HAMUR_E5375 is the error of a ContentRenderer without a value in dev", () => {
  const error = new DiagnosticError(HAMUR_E5375, {})
  expect(error.code).toBe("HAMUR_E5375")
  expect(error.text).toBe("ContentRenderer: value is required")
})
