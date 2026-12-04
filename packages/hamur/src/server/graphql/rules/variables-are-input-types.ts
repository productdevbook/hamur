import { namedTypeOf, typeRefFromNode } from "../values.ts"
import { didYouMean, isInputType, type ValidationContext } from "../validation-context.ts"

export const section = "5.8.2"

export function check(context: ValidationContext): void {
  for (const operation of context.operations) {
    for (const definition of operation.variableDefinitions) {
      const name = namedTypeOf(typeRefFromNode(definition.type))
      const type = context.schema.getType(name)
      if (!type) {
        context.report(section, `Unknown type "${name}".${didYouMean(context, name, context.schema.types.keys())}`, [
          definition.type,
        ])
      } else if (!isInputType(type)) {
        context.report(section, `Variable "$${definition.variable.name.value}" cannot be non-input type "${name}".`, [
          definition.type,
        ])
      }
    }
  }
}
