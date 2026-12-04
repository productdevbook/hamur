import type { Recipient } from "../types.ts"

const isText = (value: unknown): boolean => typeof value === "string" && value !== ""

export function checkRecipient({ type, id }: Pick<Recipient, "type" | "id">): void {
  if (!isText(type) || !isText(id))
    throw new TypeError(
      `A notification recipient needs type and id, both non-empty strings (got ${JSON.stringify({ type, id })})`,
    )
}
