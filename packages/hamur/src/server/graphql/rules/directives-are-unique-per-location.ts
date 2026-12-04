import type { ValidationContext } from "../validation-context.ts"

export const section = "5.7.3"

export function check(context: ValidationContext): void {
  for (const scope of context.scopes) {
    for (const { node, def, siblings } of scope.directives) {
      if (!def || def.repeatable) continue
      const same = siblings.filter((candidate) => candidate.name.value === node.name.value)
      if (same.length < 2 || same[0] !== node) continue
      context.report(section, `The directive "@${def.name}" can only be used once at this location.`, same)
    }
  }
}
