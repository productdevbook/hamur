import type { ConstValueNode, TypeNode, ValueNode, VariableDefinitionNode } from "./ast.ts"
import { InputError, literalToJSON } from "./literal.ts"

export { InputError, literalToJSON }

export type TypeRef =
  | { readonly kind: "named"; readonly name: string }
  | { readonly kind: "list"; readonly of: TypeRef }
  | { readonly kind: "nonNull"; readonly of: TypeRef }

export function typeRefToString(ref: TypeRef): string {
  switch (ref.kind) {
    case "named":
      return ref.name
    case "list":
      return `[${typeRefToString(ref.of)}]`
    case "nonNull":
      return `${typeRefToString(ref.of)}!`
  }
}

export function typeRefFromString(text: string): TypeRef {
  if (text.endsWith("!")) return { kind: "nonNull", of: typeRefFromString(text.slice(0, -1)) }
  if (text.startsWith("[")) return { kind: "list", of: typeRefFromString(text.slice(1, -1)) }
  return { kind: "named", name: text }
}

export function typeRefFromNode(node: TypeNode): TypeRef {
  switch (node.kind) {
    case "NamedType":
      return { kind: "named", name: node.name.value }
    case "ListType":
      return { kind: "list", of: typeRefFromNode(node.type) }
    case "NonNullType":
      return { kind: "nonNull", of: typeRefFromNode(node.type) }
  }
}

export function namedTypeOf(ref: TypeRef): string {
  while (ref.kind !== "named") ref = ref.of
  return ref.name
}

export const BUILT_IN_SCALARS = ["Int", "Float", "String", "Boolean", "ID"] as const

export interface InputFieldInfo {
  readonly name: string
  readonly type: TypeRef
  readonly hasDefault: boolean
  readonly defaultValue?: unknown
  readonly defaultLiteral?: ConstValueNode
}

export function defaultInput(types: InputTypes, field: InputFieldInfo): unknown {
  return field.defaultLiteral ? coerceLiteral(types, field.defaultLiteral, field.type) : field.defaultValue
}

export interface InputTypes {
  kindOf(name: string): "scalar" | "enum" | "input" | undefined
  hasEnumValue(type: string, value: string): boolean
  inputFields(type: string): ReadonlyMap<string, InputFieldInfo>
  isOneOf(type: string): boolean
  /** Custom scalars: the executor reads the `parseLiteral` and `parseValue` of `defineScalar`; without them the JSON value is kept. */
  scalarFromLiteral?(name: string, node: ValueNode, variables?: Record<string, unknown>): unknown
  scalarFromValue?(name: string, value: unknown): unknown
}

const INT_MAX = 2147483647
const INT_MIN = -2147483648

function show(value: unknown): string {
  if (typeof value === "string") return JSON.stringify(value)
  try {
    return JSON.stringify(value) ?? String(value)
  } catch {
    return String(value)
  }
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

export function serializeBuiltinScalar(name: string, value: unknown): unknown {
  switch (name) {
    case "Int": {
      let n: number
      if (typeof value === "number") n = value
      else if (typeof value === "boolean") n = value ? 1 : 0
      else if (typeof value === "string" && value.trim() !== "") n = Number(value)
      else throw new InputError(`Int cannot represent non-integer value: ${show(value)}`)
      if (!Number.isInteger(n)) throw new InputError(`Int cannot represent non-integer value: ${show(value)}`)
      if (n > INT_MAX || n < INT_MIN)
        throw new InputError(`Int cannot represent non 32-bit signed integer value: ${show(value)}`)
      return n === 0 ? 0 : n
    }
    case "Float": {
      let n: number
      if (typeof value === "number") n = value
      else if (typeof value === "boolean") n = value ? 1 : 0
      else if (typeof value === "string" && value.trim() !== "") n = Number(value)
      else throw new InputError(`Float cannot represent non numeric value: ${show(value)}`)
      if (!Number.isFinite(n)) throw new InputError(`Float cannot represent non numeric value: ${show(value)}`)
      return n
    }
    case "String":
      if (typeof value === "string") return value
      if (typeof value === "boolean") return value ? "true" : "false"
      if (typeof value === "number" && Number.isFinite(value)) return String(value)
      throw new InputError(`String cannot represent value: ${show(value)}`)
    case "Boolean":
      if (typeof value === "boolean") return value
      if (typeof value === "number" && Number.isFinite(value)) return value !== 0
      throw new InputError(`Boolean cannot represent a non boolean value: ${show(value)}`)
    case "ID":
      if (typeof value === "string") return value
      if (typeof value === "number" && Number.isInteger(value)) return String(value)
      throw new InputError(`ID cannot represent value: ${show(value)}`)
  }
  return value
}

export function parseBuiltinScalarValue(name: string, value: unknown): unknown {
  switch (name) {
    case "Int":
      if (typeof value !== "number" || !Number.isInteger(value)) {
        throw new InputError(`Int cannot represent non-integer value: ${show(value)}`)
      }
      if (value > INT_MAX || value < INT_MIN) {
        throw new InputError(`Int cannot represent non 32-bit signed integer value: ${show(value)}`)
      }
      return value
    case "Float":
      if (typeof value !== "number" || !Number.isFinite(value)) {
        throw new InputError(`Float cannot represent non numeric value: ${show(value)}`)
      }
      return value
    case "String":
      if (typeof value !== "string") throw new InputError(`String cannot represent a non string value: ${show(value)}`)
      return value
    case "Boolean":
      if (typeof value !== "boolean")
        throw new InputError(`Boolean cannot represent a non boolean value: ${show(value)}`)
      return value
    case "ID":
      if (typeof value === "string") return value
      if (typeof value === "number" && Number.isInteger(value)) return String(value)
      throw new InputError(`ID cannot represent value: ${show(value)}`)
  }
  return value
}

export function parseBuiltinScalarLiteral(name: string, node: ValueNode): unknown {
  switch (name) {
    case "Int": {
      if (node.kind !== "IntValue") throw new InputError(`Int cannot represent non-integer value: ${literalText(node)}`)
      const n = Number(node.value)
      if (n > INT_MAX || n < INT_MIN) {
        throw new InputError(`Int cannot represent non 32-bit signed integer value: ${node.value}`)
      }
      return n === 0 ? 0 : n
    }
    case "Float": {
      if (node.kind !== "IntValue" && node.kind !== "FloatValue") {
        throw new InputError(`Float cannot represent non numeric value: ${literalText(node)}`)
      }
      const n = Number(node.value)
      if (!Number.isFinite(n)) throw new InputError(`Float cannot represent non numeric value: ${node.value}`)
      return n === 0 ? 0 : n
    }
    case "String":
      if (node.kind !== "StringValue")
        throw new InputError(`String cannot represent a non string value: ${literalText(node)}`)
      return node.value
    case "Boolean":
      if (node.kind !== "BooleanValue")
        throw new InputError(`Boolean cannot represent a non boolean value: ${literalText(node)}`)
      return node.value
    case "ID":
      if (node.kind === "StringValue") return node.value
      if (node.kind === "IntValue") return node.value
      throw new InputError(`ID cannot represent a non-string and non-integer value: ${literalText(node)}`)
  }
  return literalToJSON(node)
}

function literalText(node: ValueNode): string {
  switch (node.kind) {
    case "StringValue":
      return show(node.value)
    case "IntValue":
    case "FloatValue":
    case "EnumValue":
      return node.value
    case "BooleanValue":
      return String(node.value)
    case "NullValue":
      return "null"
    case "Variable":
      return `$${node.name.value}`
    case "ListValue":
      return `[${node.values.map(literalText).join(", ")}]`
    case "ObjectValue":
      return `{${node.fields.map((field) => `${field.name.value}: ${literalText(field.value)}`).join(", ")}}`
  }
}

function missingField(parent: string, field: InputFieldInfo): InputError {
  return new InputError(
    `Field "${parent}.${field.name}" of required type "${typeRefToString(field.type)}" was not provided.`,
  )
}

function checkOneOf(name: string, out: Record<string, unknown>) {
  const keys = Object.keys(out)
  if (keys.length !== 1) throw new InputError(`OneOf input object "${name}" must specify exactly one key.`)
  if (out[keys[0]!] === null) throw new InputError(`Field "${name}.${keys[0]}" must be non-null.`)
}

export function coerceLiteral(
  types: InputTypes,
  node: ValueNode,
  type: TypeRef,
  variables?: Record<string, unknown>,
): unknown {
  if (node.kind === "Variable") {
    if (!variables) throw new InputError(`Variable "$${node.name.value}" is not allowed here.`)
    const value = Object.hasOwn(variables, node.name.value) ? variables[node.name.value] : undefined
    if (type.kind === "nonNull" && value === null) {
      throw new InputError(`Expected non-nullable type "${typeRefToString(type)}" not to be null.`)
    }
    return value
  }
  if (type.kind === "nonNull") {
    if (node.kind === "NullValue") {
      throw new InputError(`Expected non-nullable type "${typeRefToString(type)}" not to be null.`)
    }
    return coerceLiteral(types, node, type.of, variables)
  }
  if (node.kind === "NullValue") return null
  if (type.kind === "list") {
    const item = (value: ValueNode) => {
      const coerced = coerceLiteral(types, value, type.of, variables)
      if (coerced !== undefined) return coerced
      if (type.of.kind === "nonNull") {
        throw new InputError(`Expected non-nullable type "${typeRefToString(type.of)}" not to be null.`)
      }
      return null
    }
    return node.kind === "ListValue" ? node.values.map(item) : [item(node)]
  }
  const kind = types.kindOf(type.name)
  if (kind === "enum") {
    if (node.kind !== "EnumValue" || !types.hasEnumValue(type.name, node.value)) {
      throw new InputError(`Value ${literalText(node)} does not exist in "${type.name}" enum.`)
    }
    return node.value
  }
  if (kind === "input") {
    if (node.kind !== "ObjectValue") {
      throw new InputError(`Expected type "${type.name}" to be an object, found ${literalText(node)}.`)
    }
    const fields = types.inputFields(type.name)
    const given = new Map<string, ValueNode>()
    for (const field of node.fields) {
      if (!fields.has(field.name.value)) {
        throw new InputError(`Field "${field.name.value}" is not defined by type "${type.name}".`)
      }
      if (given.has(field.name.value))
        throw new InputError(`Input field "${field.name.value}" is provided more than once.`)
      given.set(field.name.value, field.value)
    }
    const out: Record<string, unknown> = {}
    for (const field of fields.values()) {
      const value = given.get(field.name)
      const coerced = value === undefined ? undefined : coerceLiteral(types, value, field.type, variables)
      if (coerced !== undefined) {
        out[field.name] = coerced
      } else if (field.hasDefault) {
        out[field.name] = defaultInput(types, field)
      } else if (field.type.kind === "nonNull") {
        throw missingField(type.name, field)
      }
    }
    if (types.isOneOf(type.name)) checkOneOf(type.name, out)
    return out
  }
  if (BUILT_IN_SCALARS.includes(type.name as never)) return parseBuiltinScalarLiteral(type.name, node)
  return types.scalarFromLiteral ? types.scalarFromLiteral(type.name, node, variables) : literalToJSON(node, variables)
}

export function coerceInput(types: InputTypes, value: unknown, type: TypeRef): unknown {
  if (type.kind === "nonNull") {
    if (value === null || value === undefined) {
      throw new InputError(`Expected non-nullable type "${typeRefToString(type)}" not to be null.`)
    }
    return coerceInput(types, value, type.of)
  }
  if (value === null || value === undefined) return value === undefined ? undefined : null
  if (type.kind === "list") {
    const item = (entry: unknown) => coerceInput(types, entry, type.of) ?? null
    return Array.isArray(value) ? value.map(item) : [item(value)]
  }
  const kind = types.kindOf(type.name)
  if (kind === "enum") {
    if (typeof value !== "string" || !types.hasEnumValue(type.name, value)) {
      throw new InputError(`Value ${show(value)} does not exist in "${type.name}" enum.`)
    }
    return value
  }
  if (kind === "input") {
    if (!isPlainObject(value)) throw new InputError(`Expected type "${type.name}" to be an object.`)
    const fields = types.inputFields(type.name)
    for (const key of Object.keys(value)) {
      if (!fields.has(key)) throw new InputError(`Field "${key}" is not defined by type "${type.name}".`)
    }
    const out: Record<string, unknown> = {}
    for (const field of fields.values()) {
      const provided = Object.hasOwn(value, field.name) ? value[field.name] : undefined
      if (provided !== undefined) {
        out[field.name] = coerceInput(types, provided, field.type)
      } else if (field.hasDefault) {
        out[field.name] = defaultInput(types, field)
      } else if (field.type.kind === "nonNull") {
        throw missingField(type.name, field)
      }
    }
    if (types.isOneOf(type.name)) checkOneOf(type.name, out)
    return out
  }
  if (BUILT_IN_SCALARS.includes(type.name as never)) return parseBuiltinScalarValue(type.name, value)
  return types.scalarFromValue ? types.scalarFromValue(type.name, value) : value
}

export function containsVariable(node: ValueNode): boolean {
  switch (node.kind) {
    case "Variable":
      return true
    case "ListValue":
      return node.values.some(containsVariable)
    case "ObjectValue":
      return node.fields.some((field) => containsVariable(field.value))
    default:
      return false
  }
}

export interface VariableCoercionError {
  message: string
  line: number
  column: number
}

/** 6.1.2 CoerceVariableValues: a variable that is absent and has no default is left out of the result. */
export function coerceVariableValues(
  types: InputTypes,
  definitions: ReadonlyArray<VariableDefinitionNode>,
  provided: Readonly<Record<string, unknown>> | undefined,
): { values: Record<string, unknown>; errors: VariableCoercionError[] } {
  const values: Record<string, unknown> = {}
  const errors: VariableCoercionError[] = []
  for (const definition of definitions) {
    const name = definition.variable.name.value
    const type = typeRefFromNode(definition.type)
    const fail = (message: string) => errors.push({ message, line: definition.loc.line, column: definition.loc.column })
    const given = provided !== undefined && Object.hasOwn(provided, name) ? provided[name] : undefined
    if (given === undefined) {
      if (definition.defaultValue) {
        try {
          values[name] = coerceLiteral(types, definition.defaultValue, type)
        } catch (error) {
          fail(
            `Variable "$${name}" has an invalid default value; ${error instanceof Error ? error.message : String(error)}`,
          )
        }
      } else if (type.kind === "nonNull") {
        fail(`Variable "$${name}" of required type "${typeRefToString(type)}" was not provided.`)
      }
      continue
    }
    if (given === null) {
      if (type.kind === "nonNull")
        fail(`Variable "$${name}" of non-null type "${typeRefToString(type)}" must not be null.`)
      else values[name] = null
      continue
    }
    try {
      values[name] = coerceInput(types, given, type)
    } catch (error) {
      fail(
        `Variable "$${name}" got invalid value ${show(given)}; ${error instanceof Error ? error.message : String(error)}`,
      )
    }
  }
  return { values, errors }
}
