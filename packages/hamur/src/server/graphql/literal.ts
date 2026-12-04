import type { ValueNode } from "./ast.ts"

export class InputError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "InputError"
  }
}

export function literalToJSON(node: ValueNode, variables?: Record<string, unknown>): unknown {
  switch (node.kind) {
    case "IntValue":
    case "FloatValue":
      return Number(node.value)
    case "StringValue":
    case "EnumValue":
    case "BooleanValue":
      return node.value
    case "NullValue":
      return null
    case "Variable":
      if (!variables) throw new InputError(`Variable "$${node.name.value}" is not allowed here.`)
      return variables[node.name.value]
    case "ListValue":
      return node.values.map((item) => literalToJSON(item, variables) ?? null)
    case "ObjectValue": {
      const out: Record<string, unknown> = {}
      for (const field of node.fields) {
        const value = literalToJSON(field.value, variables)
        if (value !== undefined) out[field.name.value] = value
      }
      return out
    }
  }
}
