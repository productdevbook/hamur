import type { ConstValueNode, Location, ValueNode } from "./ast.ts"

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
      return Object.hasOwn(variables, node.name.value) ? variables[node.name.value] : undefined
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

function valueNode(value: unknown, loc: Location): ConstValueNode {
  if (value === null || value === undefined) return { kind: "NullValue", loc }
  if (typeof value === "boolean") return { kind: "BooleanValue", loc, value }
  if (typeof value === "string") return { kind: "StringValue", loc, value, block: false }
  if (typeof value === "number" && Number.isFinite(value))
    return { kind: Number.isSafeInteger(value) ? "IntValue" : "FloatValue", loc, value: String(value) }
  if (Array.isArray(value)) return { kind: "ListValue", loc, values: value.map((item) => valueNode(item, loc)) }
  if (typeof value !== "object") throw new InputError("Expected a JSON value for a variable in a scalar literal.")
  return {
    kind: "ObjectValue",
    loc,
    fields: Object.entries(value).map(([name, item]) => ({
      kind: "ObjectField",
      loc,
      name: { kind: "Name", loc, value: name },
      value: valueNode(item, loc),
    })),
  }
}

export function constantLiteral(node: ValueNode, variables: Record<string, unknown>): ConstValueNode {
  switch (node.kind) {
    case "Variable":
      return valueNode(Object.hasOwn(variables, node.name.value) ? variables[node.name.value] : null, node.loc)
    case "ListValue":
      return { ...node, values: node.values.map((value) => constantLiteral(value, variables)) }
    case "ObjectValue":
      return {
        ...node,
        fields: node.fields.flatMap((field) => {
          const value = field.value
          if (value.kind === "Variable" && !Object.hasOwn(variables, value.name.value)) return []
          return [{ ...field, value: constantLiteral(value, variables) }]
        }),
      }
    default:
      return node
  }
}
