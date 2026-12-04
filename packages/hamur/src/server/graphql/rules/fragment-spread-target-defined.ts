import type { ValidationContext } from "../validation-context.ts"

export const section = "5.5.2.1"

export function check(context: ValidationContext): void {
  for (const scope of context.scopes) {
    for (const { node } of scope.spreads) {
      if (!context.fragment(node.name.value))
        context.report(section, `Unknown fragment "${node.name.value}".`, [node.name])
    }
  }
}
