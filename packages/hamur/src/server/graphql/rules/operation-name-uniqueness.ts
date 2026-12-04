import type { NameNode } from "../ast.ts"
import type { ValidationContext } from "../validation-context.ts"

export const section = "5.2.2.1"

export function check(context: ValidationContext): void {
  const seen = new Map<string, NameNode>()
  for (const operation of context.operations) {
    const name = operation.name
    if (!name) continue
    const first = seen.get(name.value)
    if (first) context.report(section, `There can be only one operation named "${name.value}".`, [first, name])
    else seen.set(name.value, name)
  }
}
