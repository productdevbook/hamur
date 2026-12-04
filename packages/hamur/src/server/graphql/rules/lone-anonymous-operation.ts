import type { ValidationContext } from "../validation-context.ts"

export const section = "5.2.3.1"

export function check(context: ValidationContext): void {
  if (context.operations.length < 2) return
  for (const operation of context.operations) {
    if (!operation.name)
      context.report(section, "This anonymous operation must be the only defined operation.", [operation])
  }
}
