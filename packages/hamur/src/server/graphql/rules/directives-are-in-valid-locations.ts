import type { ValidationContext } from "../validation-context.ts"

export const section = "5.7.2"

export function check(context: ValidationContext): void {
  for (const scope of context.scopes) {
    for (const { node, def, location } of scope.directives) {
      if (def && !def.locations.includes(location)) {
        context.report(section, `Directive "@${def.name}" may not be used on ${location}.`, [node])
      }
    }
  }
}
