import type { NameNode } from "../ast.ts"
import type { ValidationContext } from "../validation-context.ts"

export const section = "5.5.1.1"

export function check(context: ValidationContext): void {
  const seen = new Map<string, NameNode>()
  for (const fragment of context.fragments) {
    const first = seen.get(fragment.name.value)
    if (first)
      context.report(section, `There can be only one fragment named "${fragment.name.value}".`, [first, fragment.name])
    else seen.set(fragment.name.value, fragment.name)
  }
}
