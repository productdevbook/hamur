import type { ValidationContext } from "../validation-context.ts"

export const section = "5.5.1.4"

export function check(context: ValidationContext): void {
  const spread = new Set<string>()
  for (const scope of context.scopes) {
    for (const { node } of scope.spreads) spread.add(node.name.value)
  }
  for (const fragment of context.fragments) {
    if (!spread.has(fragment.name.value))
      context.report(section, `Fragment "${fragment.name.value}" is never used.`, [fragment])
  }
}
