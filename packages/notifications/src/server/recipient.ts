import { DiagnosticError } from "hamur/server/internal"
import type { Recipient } from "../types.ts"
import { HAMUR_E6810 } from "../diagnostics/HAMUR_E6810.ts"

const isText = (value: unknown): boolean => typeof value === "string" && value !== ""

export function checkRecipient({ type, id }: Pick<Recipient, "type" | "id">): void {
  if (!isText(type) || !isText(id))
    throw new DiagnosticError(HAMUR_E6810, {
      text: `A notification recipient needs type and id, both non-empty strings (got ${JSON.stringify({ type, id })})`,
    })
}
