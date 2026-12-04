import type { NamedTypeNode } from "../ast.ts"
import { isCompositeType, type ValidationContext } from "../validation-context.ts"

export const section = "5.5.1.3"

export function check(context: ValidationContext): void {
  const composite = (node: NamedTypeNode, label: string) => {
    const type = context.schema.getType(node.name.value)
    if (!type || isCompositeType(type)) return
    context.report(section, `${label} cannot condition on non composite type "${type.name}".`, [node])
  }
  for (const fragment of context.fragments) composite(fragment.typeCondition, `Fragment "${fragment.name.value}"`)
  for (const scope of context.scopes) {
    for (const { node } of scope.inlines) {
      if (node.typeCondition) composite(node.typeCondition, "Fragment")
    }
  }
}
