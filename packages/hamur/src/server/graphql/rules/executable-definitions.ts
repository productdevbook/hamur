import type { ValidationContext } from "../validation-context.ts"

export const section = "5.1.1"

export function check(context: ValidationContext): void {
  for (const definition of context.document.definitions) {
    if (definition.kind === "OperationDefinition" || definition.kind === "FragmentDefinition") continue
    const named = "name" in definition ? `"${definition.name.value}" ` : "schema "
    context.report(section, `The ${named}definition is not executable.`, [definition])
  }
}
