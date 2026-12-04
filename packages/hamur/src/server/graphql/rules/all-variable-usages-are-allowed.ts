import type { TypeRef } from "../schema.ts"
import { typeRefFromNode, typeRefToString } from "../values.ts"
import { unwrapNullable, variableUsesOf, type ValidationContext } from "../validation-context.ts"

export const section = "5.8.5"

export function check(context: ValidationContext): void {
  for (const operation of context.operations) {
    const definitions = new Map(
      operation.variableDefinitions.map((definition) => [definition.variable.name.value, definition]),
    )
    const reported = new Set<unknown>()
    for (const use of variableUsesOf(context, operation)) {
      const definition = definitions.get(use.variable.name.value)
      if (!definition || !use.type || reported.has(use.variable)) continue
      const variableType = typeRefFromNode(definition.type)
      if (
        allowed(
          variableType,
          definition.defaultValue !== undefined && definition.defaultValue.kind !== "NullValue",
          use.type,
          use.hasLocationDefault,
          use.oneOfField,
        )
      ) {
        continue
      }
      reported.add(use.variable)
      context.report(
        section,
        `Variable "$${use.variable.name.value}" of type "${typeRefToString(variableType)}" used in position expecting type "${typeRefToString(use.type)}".`,
        [definition.variable, use.variable],
      )
    }
  }
}

function allowed(
  variableType: TypeRef,
  hasNonNullDefault: boolean,
  locationType: TypeRef,
  hasLocationDefault: boolean,
  oneOfField: boolean,
): boolean {
  const nonNullPosition = locationType.kind === "nonNull" || oneOfField
  if (nonNullPosition && variableType.kind !== "nonNull") {
    if (!hasNonNullDefault && !hasLocationDefault) return false
    return compatible(variableType, unwrapNullable(locationType))
  }
  return compatible(variableType, locationType)
}

function compatible(variableType: TypeRef, locationType: TypeRef): boolean {
  if (locationType.kind === "nonNull") {
    if (variableType.kind !== "nonNull") return false
    return compatible(variableType.of, locationType.of)
  }
  if (variableType.kind === "nonNull") return compatible(variableType.of, locationType)
  if (locationType.kind === "list") {
    return variableType.kind === "list" && compatible(variableType.of, locationType.of)
  }
  if (variableType.kind === "list") return false
  return variableType.name === locationType.name
}
