import type {
  DirectiveNode,
  DocumentNode,
  FieldNode,
  FragmentDefinitionNode,
  FragmentSpreadNode,
  InlineFragmentNode,
  Location,
  ObjectValueNode,
  OperationDefinitionNode,
  SelectionSetNode,
  ValueNode,
  VariableNode,
} from "./ast.ts"
import type {
  DirectiveDef,
  FieldDef,
  GraphQLSchema,
  InputObjectType,
  NamedType,
  ObjectType,
  TypeRef,
} from "./schema.ts"
import { namedTypeOf, typeRefFromNode } from "./values.ts"

export const MAX_VALIDATION_ERRORS = 100

export interface ValidationOptions {
  suggestions?: boolean
  introspection?: boolean
}

export class ValidationError extends Error {
  readonly locations: ReadonlyArray<{ line: number; column: number }>
  readonly extensions: { code: string }
  readonly rule: string

  constructor(message: string, locations: ReadonlyArray<{ line: number; column: number }>, rule: string, code: string) {
    super(message)
    this.name = "GraphQLError"
    this.locations = locations
    this.extensions = { code }
    this.rule = rule
  }
}

export class ErrorLimitReached extends Error {}

export interface FieldEntry {
  readonly node: FieldNode
  readonly parentType: NamedType | undefined
  readonly def: FieldDef | undefined
}

export interface SpreadEntry {
  readonly node: FragmentSpreadNode
  readonly parentType: NamedType | undefined
}

export interface InlineEntry {
  readonly node: InlineFragmentNode
  readonly parentType: NamedType | undefined
  readonly conditionType: NamedType | undefined
}

export interface DirectiveEntry {
  readonly node: DirectiveNode
  readonly def: DirectiveDef | undefined
  readonly location: string
  readonly siblings: ReadonlyArray<DirectiveNode>
}

export interface ValueRoot {
  readonly node: ValueNode
  readonly type: TypeRef | undefined
  readonly hasDefault: boolean
  readonly required: boolean
  readonly owner: "argument" | "default"
}

export interface SetEntry {
  readonly node: SelectionSetNode
  readonly type: NamedType | undefined
}

export interface Scope {
  readonly definition: OperationDefinitionNode | FragmentDefinitionNode
  readonly rootType: NamedType | undefined
  readonly fields: FieldEntry[]
  readonly spreads: SpreadEntry[]
  readonly inlines: InlineEntry[]
  readonly directives: DirectiveEntry[]
  readonly values: ValueRoot[]
  readonly sets: SetEntry[]
}

export interface ValidationContext {
  readonly schema: GraphQLSchema
  readonly document: DocumentNode
  readonly suggestions: boolean
  readonly introspection: boolean
  readonly errors: ValidationError[]
  readonly operations: ReadonlyArray<OperationDefinitionNode>
  readonly fragments: ReadonlyArray<FragmentDefinitionNode>
  readonly scopes: ReadonlyArray<Scope>
  fragment(name: string): FragmentDefinitionNode | undefined
  scopeOf(definition: OperationDefinitionNode | FragmentDefinitionNode): Scope
  fieldDef(type: NamedType | undefined, name: string): FieldDef | undefined
  report(section: string, message: string, nodes: ReadonlyArray<{ readonly loc: Location }>, code?: string): void
}

export function isCompositeType(
  type: NamedType | undefined,
): type is ObjectType | Extract<NamedType, { kind: "interface" | "union" }> {
  return type?.kind === "object" || type?.kind === "interface" || type?.kind === "union"
}

export function isLeafType(type: NamedType | undefined): boolean {
  return type?.kind === "scalar" || type?.kind === "enum"
}

export function isInputType(type: NamedType | undefined): boolean {
  return type?.kind === "scalar" || type?.kind === "enum" || type?.kind === "input"
}

export function rootTypeOf(
  schema: GraphQLSchema,
  operation: OperationDefinitionNode["operation"],
): ObjectType | undefined {
  return schema.roots[operation]
}

export function possibleObjectTypes(schema: GraphQLSchema, type: NamedType): ReadonlyArray<ObjectType> {
  if (type.kind === "object") return [type]
  if (type.kind === "interface" || type.kind === "union") return schema.possibleTypes(type)
  return []
}

const STRING_TYPE: TypeRef = { kind: "nonNull", of: { kind: "named", name: "String" } }
const TYPENAME: FieldDef = { name: "__typename", type: STRING_TYPE, args: new Map(), directives: [] }

export function printValue(node: ValueNode): string {
  switch (node.kind) {
    case "Variable":
      return `$${node.name.value}`
    case "IntValue":
    case "FloatValue":
    case "EnumValue":
      return node.value
    case "StringValue":
      return JSON.stringify(node.value)
    case "BooleanValue":
      return String(node.value)
    case "NullValue":
      return "null"
    case "ListValue":
      return `[${node.values.map(printValue).join(", ")}]`
    case "ObjectValue":
      return `{${node.fields.map((field) => `${field.name.value}: ${printValue(field.value)}`).join(", ")}}`
  }
}

function distance(a: string, b: string): number {
  if (a === b) return 0
  const lowerA = a.toLowerCase()
  const lowerB = b.toLowerCase()
  if (lowerA === lowerB) return 1
  let previous = Array.from({ length: lowerB.length + 1 }, (_, index) => index)
  for (let i = 1; i <= lowerA.length; i++) {
    const row = [i]
    for (let j = 1; j <= lowerB.length; j++) {
      const cost = lowerA[i - 1] === lowerB[j - 1] ? 0 : 1
      row.push(Math.min(previous[j]! + 1, row[j - 1]! + 1, previous[j - 1]! + cost))
    }
    previous = row
  }
  return previous[lowerB.length]!
}

export function suggestionList(input: string, options: Iterable<string>): string[] {
  const threshold = Math.floor(input.length * 0.4) + 1
  const scored: Array<[string, number]> = []
  for (const option of options) {
    if (option === input) continue
    const score = distance(input, option)
    if (score <= threshold) scored.push([option, score])
  }
  return scored.sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1)).map(([name]) => name)
}

export function didYouMean(context: ValidationContext, input: string, options: Iterable<string>): string {
  if (!context.suggestions) return ""
  const names = suggestionList(input, options)
    .slice(0, 5)
    .map((name) => `"${name}"`)
  if (names.length === 0) return ""
  if (names.length === 1) return ` Did you mean ${names[0]}?`
  if (names.length === 2) return ` Did you mean ${names[0]} or ${names[1]}?`
  return ` Did you mean ${names.slice(0, -1).join(", ")}, or ${names[names.length - 1]}?`
}

export function unwrapNullable(type: TypeRef): TypeRef {
  return type.kind === "nonNull" ? type.of : type
}

export function inputObjectOf(schema: GraphQLSchema, type: TypeRef | undefined): InputObjectType | undefined {
  if (!type) return undefined
  const found = schema.getType(namedTypeOf(type))
  return found?.kind === "input" ? found : undefined
}

export function forEachObjectValue(
  schema: GraphQLSchema,
  node: ValueNode,
  type: TypeRef | undefined,
  visit: (value: ObjectValueNode, expected: InputObjectType | undefined) => void,
): void {
  if (node.kind === "ListValue") {
    const nullable = type ? unwrapNullable(type) : undefined
    const item = nullable?.kind === "list" ? nullable.of : undefined
    for (const value of node.values) forEachObjectValue(schema, value, item, visit)
    return
  }
  if (node.kind !== "ObjectValue") return
  const expected = inputObjectOf(schema, type)
  visit(node, expected)
  for (const field of node.fields) {
    forEachObjectValue(schema, field.value, expected?.fields.get(field.name.value)?.type, visit)
  }
}

export interface VariableUse {
  readonly variable: VariableNode
  readonly type: TypeRef | undefined
  readonly hasLocationDefault: boolean
  readonly oneOfField: boolean
}

export function forEachVariableUse(
  schema: GraphQLSchema,
  node: ValueNode,
  type: TypeRef | undefined,
  hasLocationDefault: boolean,
  oneOfField: boolean,
  visit: (use: VariableUse) => void,
): void {
  if (node.kind === "Variable") {
    visit({ variable: node, type, hasLocationDefault, oneOfField })
    return
  }
  const nullable = type ? unwrapNullable(type) : undefined
  if (node.kind === "ListValue") {
    const item = nullable?.kind === "list" ? nullable.of : undefined
    for (const value of node.values) forEachVariableUse(schema, value, item, false, false, visit)
    return
  }
  if (node.kind === "ObjectValue") {
    const expected = inputObjectOf(schema, type)
    for (const field of node.fields) {
      const def = expected?.fields.get(field.name.value)
      forEachVariableUse(schema, field.value, def?.type, def?.hasDefault ?? false, expected?.isOneOf ?? false, visit)
    }
  }
}

export function variableUsesOf(context: ValidationContext, operation: OperationDefinitionNode): VariableUse[] {
  const uses: VariableUse[] = []
  const visited = new Set<string>()
  const visit = (scope: Scope) => {
    for (const root of scope.values) {
      if (root.owner === "argument") {
        forEachVariableUse(context.schema, root.node, root.type, root.hasDefault, false, (use) => uses.push(use))
      }
    }
    for (const { node } of scope.spreads) {
      if (visited.has(node.name.value)) continue
      visited.add(node.name.value)
      const fragment = context.fragment(node.name.value)
      if (fragment) visit(context.scopeOf(fragment))
    }
  }
  visit(context.scopeOf(operation))
  return uses
}

export function createValidationContext(
  schema: GraphQLSchema,
  document: DocumentNode,
  options: ValidationOptions = {},
): ValidationContext {
  const operations: OperationDefinitionNode[] = []
  const fragments: FragmentDefinitionNode[] = []
  const fragmentsByName = new Map<string, FragmentDefinitionNode>()
  for (const definition of document.definitions) {
    if (definition.kind === "OperationDefinition") operations.push(definition)
    else if (definition.kind === "FragmentDefinition") {
      fragments.push(definition)
      if (!fragmentsByName.has(definition.name.value)) fragmentsByName.set(definition.name.value, definition)
    }
  }

  const introspection = options.introspection === true
  const errors: ValidationError[] = []
  const scopeByDefinition = new Map<OperationDefinitionNode | FragmentDefinitionNode, Scope>()

  function fieldDef(type: NamedType | undefined, name: string): FieldDef | undefined {
    if (!isCompositeType(type)) return undefined
    if (name === "__typename") return TYPENAME
    if (introspection && type === schema.roots.query && (name === "__schema" || name === "__type"))
      return schema.introspectionField?.(type, name)
    return type.kind === "union" ? undefined : type.fields.get(name)
  }

  function buildScope(definition: OperationDefinitionNode | FragmentDefinitionNode): Scope {
    const rootType =
      definition.kind === "OperationDefinition"
        ? rootTypeOf(schema, definition.operation)
        : schema.getType(definition.typeCondition.name.value)
    const scope: Scope = {
      definition,
      rootType: isCompositeType(rootType) ? rootType : undefined,
      fields: [],
      spreads: [],
      inlines: [],
      directives: [],
      values: [],
      sets: [],
    }

    const addDirectives = (directives: ReadonlyArray<DirectiveNode>, location: string) => {
      for (const node of directives) {
        const def = schema.directives.get(node.name.value)
        scope.directives.push({ node, def, location, siblings: directives })
        for (const argument of node.arguments) {
          const argDef = def?.args.get(argument.name.value)
          scope.values.push({
            node: argument.value,
            type: argDef?.type,
            hasDefault: argDef?.hasDefault ?? false,
            required: argDef !== undefined && argDef.type.kind === "nonNull" && !argDef.hasDefault,
            owner: "argument",
          })
        }
      }
    }

    const walk = (set: SelectionSetNode, type: NamedType | undefined) => {
      scope.sets.push({ node: set, type })
      for (const selection of set.selections) {
        if (selection.kind === "Field") {
          const def = fieldDef(type, selection.name.value)
          scope.fields.push({ node: selection, parentType: type, def })
          for (const argument of selection.arguments) {
            const argDef = def?.args.get(argument.name.value)
            scope.values.push({
              node: argument.value,
              type: argDef?.type,
              hasDefault: argDef?.hasDefault ?? false,
              required: argDef !== undefined && argDef.type.kind === "nonNull" && !argDef.hasDefault,
              owner: "argument",
            })
          }
          addDirectives(selection.directives, "FIELD")
          if (selection.selectionSet) {
            const returned = def ? schema.getType(namedTypeOf(def.type)) : undefined
            walk(selection.selectionSet, isCompositeType(returned) ? returned : undefined)
          }
        } else if (selection.kind === "FragmentSpread") {
          scope.spreads.push({ node: selection, parentType: type })
          addDirectives(selection.directives, "FRAGMENT_SPREAD")
        } else {
          const condition = selection.typeCondition ? schema.getType(selection.typeCondition.name.value) : type
          scope.inlines.push({
            node: selection,
            parentType: type,
            conditionType: selection.typeCondition ? condition : undefined,
          })
          addDirectives(selection.directives, "INLINE_FRAGMENT")
          walk(selection.selectionSet, isCompositeType(condition) ? condition : undefined)
        }
      }
    }

    if (definition.kind === "OperationDefinition") {
      addDirectives(definition.directives, definition.operation.toUpperCase())
      for (const variable of definition.variableDefinitions) {
        addDirectives(variable.directives, "VARIABLE_DEFINITION")
        if (variable.defaultValue) {
          scope.values.push({
            node: variable.defaultValue,
            type: typeRefFromNode(variable.type),
            hasDefault: false,
            required: false,
            owner: "default",
          })
        }
      }
    } else {
      addDirectives(definition.directives, "FRAGMENT_DEFINITION")
    }
    walk(definition.selectionSet, scope.rootType)
    return scope
  }

  function scopeOf(definition: OperationDefinitionNode | FragmentDefinitionNode): Scope {
    let scope = scopeByDefinition.get(definition)
    if (!scope) {
      scope = buildScope(definition)
      scopeByDefinition.set(definition, scope)
    }
    return scope
  }

  let all: Scope[] | undefined

  return {
    schema,
    document,
    suggestions: options.suggestions === true,
    introspection,
    errors,
    operations,
    fragments,
    get scopes() {
      all ??= document.definitions.flatMap((definition) =>
        definition.kind === "OperationDefinition" || definition.kind === "FragmentDefinition"
          ? [scopeOf(definition)]
          : [],
      )
      return all
    },
    fragment: (name) => fragmentsByName.get(name),
    scopeOf,
    fieldDef,
    report(section, message, nodes, code = "GRAPHQL_VALIDATION_FAILED") {
      errors.push(
        new ValidationError(
          message,
          nodes.map((node) => ({ line: node.loc.line, column: node.loc.column })),
          section,
          code,
        ),
      )
      if (errors.length >= MAX_VALIDATION_ERRORS) throw new ErrorLimitReached()
    },
  }
}
