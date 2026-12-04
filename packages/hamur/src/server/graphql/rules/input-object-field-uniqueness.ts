import type { ObjectFieldNode } from "../ast.ts"
import { forEachObjectValue, type ValidationContext } from "../validation-context.ts"

export const section = "5.6.3"

export function check(context: ValidationContext): void {
  for (const scope of context.scopes) {
    for (const root of scope.values) {
      forEachObjectValue(context.schema, root.node, root.type, (value) => {
        const seen = new Map<string, ObjectFieldNode>()
        for (const field of value.fields) {
          const first = seen.get(field.name.value)
          if (first)
            context.report(section, `There can be only one input field named "${field.name.value}".`, [first, field])
          else seen.set(field.name.value, field)
        }
      })
    }
  }
}
