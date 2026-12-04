import { variableUsesOf, type ValidationContext } from "../validation-context.ts"

export const section = "5.8.4"

export function check(context: ValidationContext): void {
  for (const operation of context.operations) {
    const used = new Set(variableUsesOf(context, operation).map(({ variable }) => variable.name.value))
    for (const definition of operation.variableDefinitions) {
      const name = definition.variable.name.value
      if (used.has(name)) continue
      const where = operation.name ? ` in operation "${operation.name.value}"` : ""
      context.report(section, `Variable "$${name}" is never used${where}.`, [definition.variable])
    }
  }
}
