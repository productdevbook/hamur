import type { ValidationContext } from "../validation-context.ts"

export const section = "5.7.1"

export function check(context: ValidationContext): void {
  for (const scope of context.scopes) {
    for (const { node, def } of scope.directives) {
      if (!def) context.report(section, `Unknown directive "@${node.name.value}".`, [node])
    }
  }
}
