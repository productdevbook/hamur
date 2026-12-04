import { rootTypeOf, type ValidationContext } from "../validation-context.ts"

export const section = "5.2.1.1"

export function check(context: ValidationContext): void {
  for (const operation of context.operations) {
    if (rootTypeOf(context.schema, operation.operation)) continue
    context.report(section, `Schema is not configured for ${operation.operation}s.`, [operation])
  }
}
