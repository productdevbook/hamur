import { didYouMean, isCompositeType, type ValidationContext } from "../validation-context.ts"

export const section = "5.3.1"

export function check(context: ValidationContext): void {
  const { schema } = context
  for (const scope of context.scopes) {
    for (const { node, parentType, def } of scope.fields) {
      if (def || !isCompositeType(parentType)) continue
      const name = node.name.value
      if (!context.introspection && parentType === schema.roots.query && (name === "__schema" || name === "__type")) {
        context.report(
          section,
          "GraphQL introspection is not allowed, but the query contains __schema or __type.",
          [node],
          "INTROSPECTION_DISABLED",
        )
        continue
      }
      if (context.introspection && parentType === schema.roots.query && (name === "__schema" || name === "__type"))
        continue
      const known = parentType.kind === "union" ? [] : [...parentType.fields.keys()]
      context.report(
        section,
        `Cannot query field "${name}" on type "${parentType.name}".${didYouMean(context, name, known)}`,
        [node],
      )
    }
  }
}
