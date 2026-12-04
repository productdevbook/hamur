import { isCompositeType, isLeafType, type ValidationContext } from "../validation-context.ts"
import { namedTypeOf, typeRefToString } from "../values.ts"

export const section = "5.3.3"

export function check(context: ValidationContext): void {
  for (const scope of context.scopes) {
    for (const { node, def } of scope.fields) {
      if (!def) continue
      const type = context.schema.getType(namedTypeOf(def.type))
      const shown = typeRefToString(def.type)
      if (isLeafType(type)) {
        if (node.selectionSet) {
          context.report(
            section,
            `Field "${node.name.value}" must not have a selection since type "${shown}" has no subfields.`,
            [node.selectionSet],
          )
        }
      } else if (isCompositeType(type) && !node.selectionSet) {
        context.report(section, `Field "${node.name.value}" of type "${shown}" must have a selection of subfields.`, [
          node,
        ])
      }
    }
  }
}
