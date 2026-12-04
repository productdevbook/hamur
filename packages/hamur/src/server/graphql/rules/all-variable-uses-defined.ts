import { variableUsesOf, type ValidationContext } from "../validation-context.ts"

export const section = "5.8.3"

export function check(context: ValidationContext): void {
  for (const operation of context.operations) {
    const defined = new Set(operation.variableDefinitions.map((definition) => definition.variable.name.value))
    const reported = new Set<unknown>()
    for (const { variable } of variableUsesOf(context, operation)) {
      if (defined.has(variable.name.value) || reported.has(variable)) continue
      reported.add(variable)
      const where = operation.name ? ` by operation "${operation.name.value}"` : ""
      context.report(section, `Variable "$${variable.name.value}" is not defined${where}.`, [variable, operation])
    }
  }
}
