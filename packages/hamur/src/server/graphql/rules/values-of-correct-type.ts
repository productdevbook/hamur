import type { ValueNode } from "../ast.ts"
import { BUILT_IN_SCALARS, InputError, parseBuiltinScalarLiteral, typeRefToString, type TypeRef } from "../values.ts"
import { didYouMean, printValue, type ValidationContext } from "../validation-context.ts"

export const section = "5.6.1"

export function check(context: ValidationContext): void {
  const { schema } = context

  const verify = (node: ValueNode, type: TypeRef, required: boolean): void => {
    if (node.kind === "Variable") return
    if (type.kind === "nonNull") {
      if (node.kind === "NullValue") {
        if (!required) context.report(section, `Expected value of type "${typeRefToString(type)}", found null.`, [node])
        return
      }
      verify(node, type.of, false)
      return
    }
    if (node.kind === "NullValue") return
    if (type.kind === "list") {
      if (node.kind === "ListValue") for (const item of node.values) verify(item, type.of, false)
      else verify(node, type.of, false)
      return
    }
    const named = schema.getType(type.name)
    if (named?.kind === "input") {
      if (node.kind !== "ObjectValue") {
        context.report(section, `Expected value of type "${type.name}", found ${printValue(node)}.`, [node])
        return
      }
      for (const field of node.fields) {
        const def = named.fields.get(field.name.value)
        if (def) verify(field.value, def.type, def.type.kind === "nonNull" && !def.hasDefault)
      }
      if (named.isOneOf) {
        if (node.fields.length !== 1) {
          context.report(section, `OneOf Input Object "${named.name}" must specify exactly one key.`, [node])
        } else if (node.fields[0]!.value.kind === "NullValue") {
          context.report(section, `Field "${named.name}.${node.fields[0]!.name.value}" must be non-null.`, [
            node.fields[0]!.value,
          ])
        }
      }
    } else if (named?.kind === "enum") {
      if (node.kind !== "EnumValue" || !named.values.has(node.value)) {
        const shown = node.kind === "EnumValue" ? node.value : printValue(node)
        const suggestions = node.kind === "EnumValue" ? didYouMean(context, node.value, named.values.keys()) : ""
        context.report(section, `Value "${shown}" does not exist in "${named.name}" enum.${suggestions}`, [node])
      }
    } else if (named?.kind === "scalar" && BUILT_IN_SCALARS.includes(named.name as never)) {
      try {
        parseBuiltinScalarLiteral(named.name, node)
      } catch (error) {
        if (!(error instanceof InputError)) throw error
        context.report(section, error.message, [node])
      }
    }
  }

  for (const scope of context.scopes) {
    for (const root of scope.values) {
      if (root.type) verify(root.node, root.type, root.required)
    }
  }
}
