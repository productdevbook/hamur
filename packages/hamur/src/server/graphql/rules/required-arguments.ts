import type { ArgumentNode, Location } from "../ast.ts"
import type { InputValueDef } from "../schema.ts"
import { typeRefToString } from "../values.ts"
import type { ValidationContext } from "../validation-context.ts"

export const section = "5.4.3"

export function check(context: ValidationContext): void {
  const required = (
    owner: string,
    definitions: ReadonlyMap<string, InputValueDef>,
    provided: ReadonlyArray<ArgumentNode>,
    at: { readonly loc: Location },
  ) => {
    for (const definition of definitions.values()) {
      if (definition.type.kind !== "nonNull" || definition.hasDefault) continue
      const argument = provided.find((candidate) => candidate.name.value === definition.name)
      const shown = typeRefToString(definition.type)
      if (!argument) {
        context.report(
          section,
          `${owner} argument "${definition.name}" of type "${shown}" is required, but it was not provided.`,
          [at],
        )
      } else if (argument.value.kind === "NullValue") {
        context.report(section, `${owner} argument "${definition.name}" of type "${shown}" must not be null.`, [
          argument.value,
        ])
      }
    }
  }
  for (const scope of context.scopes) {
    for (const { node, parentType, def } of scope.fields) {
      if (def && parentType) required(`Field "${parentType.name}.${node.name.value}"`, def.args, node.arguments, node)
    }
    for (const { node, def } of scope.directives) {
      if (def) required(`Directive "@${def.name}"`, def.args, node.arguments, node)
    }
  }
}
