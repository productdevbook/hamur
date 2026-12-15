import { DiagnosticError } from "hamur/server/internal"
import type { Recipient } from "../types.ts"
import { HAMUR_E6823 } from "../diagnostics/HAMUR_E6823.ts"

const isText = (value: unknown): boolean => typeof value === "string" && value !== ""

export function checkRecipient({ type, id }: Pick<Recipient, "type" | "id">): void {
  if (!isText(type) || !isText(id))
    throw new DiagnosticError(HAMUR_E6823, {
      subject: "A notification recipient",
      requirement: `type and id, both non-empty strings (got ${JSON.stringify({ type, id })})`,
    })
}
