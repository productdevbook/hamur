import type { NamedType } from "../schema.ts"
import { isCompositeType, possibleObjectTypes, type ValidationContext } from "../validation-context.ts"

export const section = "5.5.2.3"

export function check(context: ValidationContext): void {
  const possible = (fragmentType: NamedType | undefined, parentType: NamedType | undefined): boolean => {
    if (!isCompositeType(fragmentType) || !isCompositeType(parentType)) return true
    if (fragmentType === parentType) return true
    if (
      fragmentType.kind === "interface" &&
      parentType.kind === "interface" &&
      fragmentType.interfaces.includes(parentType.name)
    ) {
      return true
    }
    const inScope = new Set(possibleObjectTypes(context.schema, parentType))
    return possibleObjectTypes(context.schema, fragmentType).some((type) => inScope.has(type))
  }

  for (const scope of context.scopes) {
    for (const { node, parentType } of scope.spreads) {
      const fragment = context.fragment(node.name.value)
      if (!fragment || !isCompositeType(parentType)) continue
      const fragmentType = context.schema.getType(fragment.typeCondition.name.value)
      if (!possible(fragmentType, parentType)) {
        context.report(
          section,
          `Fragment "${node.name.value}" cannot be spread here as objects of type "${parentType.name}" can never be of type "${fragment.typeCondition.name.value}".`,
          [node],
        )
      }
    }
    for (const { node, parentType, conditionType } of scope.inlines) {
      if (!node.typeCondition || !isCompositeType(parentType)) continue
      if (!possible(conditionType, parentType)) {
        context.report(
          section,
          `Fragment cannot be spread here as objects of type "${parentType.name}" can never be of type "${node.typeCondition.name.value}".`,
          [node],
        )
      }
    }
  }
}
