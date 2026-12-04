import type { VariableNode } from "../ast.ts"
import type { ValidationContext } from "../validation-context.ts"

export const section = "5.8.1"

export function check(context: ValidationContext): void {
  for (const operation of context.operations) {
    const seen = new Map<string, VariableNode>()
    for (const definition of operation.variableDefinitions) {
      const variable = definition.variable
      const first = seen.get(variable.name.value)
      if (first)
        context.report(section, `There can be only one variable named "$${variable.name.value}".`, [first, variable])
      else seen.set(variable.name.value, variable)
    }
  }
}
