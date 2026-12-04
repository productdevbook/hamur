import type { NamedTypeNode } from "../ast.ts"
import { didYouMean, type ValidationContext } from "../validation-context.ts"

export const section = "5.5.1.2"

export function check(context: ValidationContext): void {
  const known = (node: NamedTypeNode) => {
    const name = node.name.value
    if (context.schema.getType(name)) return
    context.report(section, `Unknown type "${name}".${didYouMean(context, name, context.schema.types.keys())}`, [node])
  }
  for (const fragment of context.fragments) known(fragment.typeCondition)
  for (const scope of context.scopes) {
    for (const { node } of scope.inlines) {
      if (node.typeCondition) known(node.typeCondition)
    }
  }
}
