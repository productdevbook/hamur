import type {
  ConstValueNode,
  DirectiveDefinitionNode,
  DirectiveNode,
  DocumentNode,
  EnumValueDefinitionNode,
  FieldDefinitionNode,
  InputValueDefinitionNode,
  Location,
  NameNode,
  NamedTypeNode,
  OperationType,
  OperationTypeDefinitionNode,
  SchemaDefinitionNode,
  SchemaExtensionNode,
  TypeDefinitionNode,
  TypeNode,
  TypeSystemExtensionNode,
} from "./ast.ts"
import {
  BUILT_IN_SCALARS,
  coerceLiteral,
  InputError,
  namedTypeOf,
  typeRefFromNode,
  typeRefFromString,
  typeRefToString,
  type InputFieldInfo,
  type InputTypes,
  type TypeRef,
} from "./values.ts"

export type { TypeRef } from "./values.ts"

export interface AppliedDirective {
  name: string
  args: Record<string, unknown>
}

export interface InputValueDef {
  readonly name: string
  readonly description?: string
  readonly type: TypeRef
  readonly hasDefault: boolean
  readonly defaultValue?: unknown
  readonly defaultLiteral?: ConstValueNode
  readonly deprecationReason?: string
}

export interface FieldDef {
  readonly name: string
  readonly description?: string
  readonly type: TypeRef
  readonly args: ReadonlyMap<string, InputValueDef>
  readonly deprecationReason?: string
  readonly directives: ReadonlyArray<AppliedDirective>
}

export interface EnumValueDef {
  readonly name: string
  readonly description?: string
  readonly deprecationReason?: string
}

export interface ScalarType {
  readonly kind: "scalar"
  readonly name: string
  readonly description?: string
  readonly specifiedByURL?: string
  readonly builtIn: boolean
}
export interface ObjectType {
  readonly kind: "object"
  readonly name: string
  readonly description?: string
  readonly interfaces: ReadonlyArray<string>
  readonly fields: ReadonlyMap<string, FieldDef>
}
export interface InterfaceType {
  readonly kind: "interface"
  readonly name: string
  readonly description?: string
  readonly interfaces: ReadonlyArray<string>
  readonly fields: ReadonlyMap<string, FieldDef>
}
export interface UnionType {
  readonly kind: "union"
  readonly name: string
  readonly description?: string
  readonly types: ReadonlyArray<string>
}
export interface EnumType {
  readonly kind: "enum"
  readonly name: string
  readonly description?: string
  readonly values: ReadonlyMap<string, EnumValueDef>
}
export interface InputObjectType {
  readonly kind: "input"
  readonly name: string
  readonly description?: string
  readonly isOneOf: boolean
  readonly fields: ReadonlyMap<string, InputValueDef>
}
export type NamedType = ScalarType | ObjectType | InterfaceType | UnionType | EnumType | InputObjectType

export interface DirectiveDef {
  readonly name: string
  readonly description?: string
  readonly locations: ReadonlyArray<string>
  readonly repeatable: boolean
  readonly args: ReadonlyMap<string, InputValueDef>
  readonly builtIn: boolean
  readonly deprecationReason?: string
}

export interface GraphQLSchema {
  readonly description?: string
  readonly roots: { readonly query: ObjectType; readonly mutation?: ObjectType; readonly subscription?: ObjectType }
  readonly types: ReadonlyMap<string, NamedType>
  readonly directives: ReadonlyMap<string, DirectiveDef>
  getType(name: string): NamedType | undefined
  possibleTypes(type: InterfaceType | UnionType): ReadonlyArray<ObjectType>
  isSubType(abstract: InterfaceType | UnionType, maybe: ObjectType | InterfaceType): boolean
  /** The meta-field `__schema` or `__type` of the query root; only a schema extended by `introspection.ts` has it. */
  introspectionField?(parentType: NamedType, name: string): FieldDef | undefined
}

export interface CompactInputValue {
  n: string
  t: string
  d?: string
  r?: string
  dv?: unknown
  dl?: ConstValueNode
}
export interface CompactAppliedDirective {
  n: string
  a?: Record<string, unknown>
}
export interface CompactField {
  n: string
  t: string
  d?: string
  r?: string
  a?: CompactInputValue[]
  x?: CompactAppliedDirective[]
}
export interface CompactEnumValue {
  n: string
  d?: string
  r?: string
}
export type CompactType =
  | { k: "S"; n: string; d?: string; u?: string }
  | { k: "O" | "I"; n: string; d?: string; i?: string[]; f: CompactField[] }
  | { k: "U"; n: string; d?: string; m: string[] }
  | { k: "E"; n: string; d?: string; v: CompactEnumValue[] }
  | { k: "N"; n: string; d?: string; o?: true; f: CompactInputValue[] }
export interface CompactDirective {
  n: string
  d?: string
  l: string[]
  p?: true
  r?: string
  a?: CompactInputValue[]
}
export interface CompactSchema {
  v: 1
  d?: string
  roots: { query: string; mutation?: string; subscription?: string }
  types: CompactType[]
  directives: CompactDirective[]
}

export interface SchemaSource {
  file: string
  document: DocumentNode
}

export interface SchemaError {
  message: string
  rule: string
  file: string
  line: number
  column: number
}

export interface BuildSchemaResult {
  errors: SchemaError[]
  compact?: CompactSchema
  schema?: GraphQLSchema
}

export function formatSchemaError(error: SchemaError): string {
  return `${error.file}:${error.line}:${error.column} ${error.message}`
}

const DEFAULT_DEPRECATION_REASON = "No longer supported"

function builtInDirective(
  name: string,
  locations: string[],
  args: Array<[string, string, unknown?]> = [],
): DirectiveDef {
  return {
    name,
    locations,
    repeatable: false,
    builtIn: true,
    args: new Map(
      args.map(([argName, type, defaultValue]) => [
        argName,
        { name: argName, type: typeRefFromString(type), hasDefault: defaultValue !== undefined, defaultValue },
      ]),
    ),
  }
}

const BUILT_IN_DIRECTIVES: ReadonlyArray<DirectiveDef> = [
  builtInDirective("skip", ["FIELD", "FRAGMENT_SPREAD", "INLINE_FRAGMENT"], [["if", "Boolean!"]]),
  builtInDirective("include", ["FIELD", "FRAGMENT_SPREAD", "INLINE_FRAGMENT"], [["if", "Boolean!"]]),
  builtInDirective(
    "deprecated",
    ["FIELD_DEFINITION", "ARGUMENT_DEFINITION", "INPUT_FIELD_DEFINITION", "ENUM_VALUE", "DIRECTIVE_DEFINITION"],
    [["reason", "String!", DEFAULT_DEPRECATION_REASON]],
  ),
  builtInDirective("specifiedBy", ["SCALAR"], [["url", "String!"]]),
  builtInDirective("oneOf", ["INPUT_OBJECT"]),
]

const WITH_BUILT_INS = new Set(["skip", "include", "deprecated", "specifiedBy", "oneOf"])

function builtInScalar(name: string): ScalarType {
  return { kind: "scalar", name, builtIn: true }
}

function inputValueDef(value: CompactInputValue): InputValueDef {
  return {
    name: value.n,
    description: value.d,
    type: typeRefFromString(value.t),
    hasDefault: value.dv !== undefined,
    defaultValue: value.dv,
    defaultLiteral: value.dl,
    deprecationReason: value.r,
  }
}

function inputValueMap(values: CompactInputValue[] | undefined): Map<string, InputValueDef> {
  const map = new Map<string, InputValueDef>()
  for (const value of values ?? []) map.set(value.n, inputValueDef(value))
  return map
}

/** 3.5: a built-in scalar that no field, argument, input field or directive argument uses is not part of the schema. */
function removeUnreferencedBuiltIns(
  types: Map<string, NamedType>,
  directives: ReadonlyMap<string, DirectiveDef>,
): void {
  const used = new Set<string>()
  const note = (values: Iterable<InputValueDef>) => {
    for (const value of values) used.add(namedTypeOf(value.type))
  }
  for (const type of types.values()) {
    if (type.kind === "object" || type.kind === "interface") {
      for (const field of type.fields.values()) {
        used.add(namedTypeOf(field.type))
        note(field.args.values())
      }
    } else if (type.kind === "input") note(type.fields.values())
  }
  for (const directive of directives.values()) note(directive.args.values())
  for (const name of BUILT_IN_SCALARS) if (!used.has(name)) types.delete(name)
}

export function loadSchema(compact: CompactSchema): GraphQLSchema {
  if (compact.v !== 1) throw new Error(`Unsupported compact GraphQL schema version ${String(compact.v)}`)
  const types = new Map<string, NamedType>()
  for (const name of BUILT_IN_SCALARS) types.set(name, builtInScalar(name))
  for (const entry of compact.types) {
    switch (entry.k) {
      case "S":
        types.set(entry.n, {
          kind: "scalar",
          name: entry.n,
          description: entry.d,
          specifiedByURL: entry.u,
          builtIn: false,
        })
        break
      case "O":
      case "I": {
        const fields = new Map<string, FieldDef>()
        for (const field of entry.f) {
          fields.set(field.n, {
            name: field.n,
            description: field.d,
            type: typeRefFromString(field.t),
            args: inputValueMap(field.a),
            deprecationReason: field.r,
            directives: (field.x ?? []).map((applied) => ({ name: applied.n, args: applied.a ?? {} })),
          })
        }
        types.set(entry.n, {
          kind: entry.k === "O" ? "object" : "interface",
          name: entry.n,
          description: entry.d,
          interfaces: entry.i ?? [],
          fields,
        })
        break
      }
      case "U":
        types.set(entry.n, { kind: "union", name: entry.n, description: entry.d, types: entry.m })
        break
      case "E": {
        const values = new Map<string, EnumValueDef>()
        for (const value of entry.v)
          values.set(value.n, { name: value.n, description: value.d, deprecationReason: value.r })
        types.set(entry.n, { kind: "enum", name: entry.n, description: entry.d, values })
        break
      }
      case "N":
        types.set(entry.n, {
          kind: "input",
          name: entry.n,
          description: entry.d,
          isOneOf: entry.o === true,
          fields: inputValueMap(entry.f),
        })
        break
    }
  }

  const directives = new Map<string, DirectiveDef>()
  for (const directive of BUILT_IN_DIRECTIVES) directives.set(directive.name, directive)
  for (const entry of compact.directives) {
    directives.set(entry.n, {
      name: entry.n,
      description: entry.d,
      locations: entry.l,
      repeatable: entry.p === true,
      args: inputValueMap(entry.a),
      builtIn: false,
      deprecationReason: entry.r,
    })
  }

  removeUnreferencedBuiltIns(types, directives)

  const implementers = new Map<string, ObjectType[]>()
  const possible = (type: InterfaceType | UnionType): ObjectType[] => {
    let list = implementers.get(type.name)
    if (!list) {
      list = []
      if (type.kind === "union") {
        for (const member of type.types) {
          const found = types.get(member)
          if (found?.kind === "object") list.push(found)
        }
      } else {
        for (const candidate of types.values()) {
          if (candidate.kind === "object" && candidate.interfaces.includes(type.name)) list.push(candidate)
        }
      }
      implementers.set(type.name, list)
    }
    return list
  }

  const rootType = (name: string): ObjectType => {
    const found = types.get(name)
    if (found?.kind !== "object") throw new Error(`Compact GraphQL schema root "${name}" is not an object type`)
    return found
  }

  return {
    description: compact.d,
    roots: {
      query: rootType(compact.roots.query),
      mutation: compact.roots.mutation === undefined ? undefined : rootType(compact.roots.mutation),
      subscription: compact.roots.subscription === undefined ? undefined : rootType(compact.roots.subscription),
    },
    types,
    directives,
    getType: (name) => types.get(name),
    possibleTypes: possible,
    isSubType(abstract, maybe) {
      if (abstract.kind === "union") return abstract.types.includes(maybe.name)
      return maybe.interfaces.includes(abstract.name)
    },
  }
}

export function inputTypesOf(schema: GraphQLSchema): InputTypes {
  return {
    kindOf(name) {
      const type = schema.getType(name)
      return type?.kind === "scalar" || type?.kind === "enum" || type?.kind === "input" ? type.kind : undefined
    },
    hasEnumValue(type, value) {
      const found = schema.getType(type)
      return found?.kind === "enum" && found.values.has(value)
    },
    inputFields(type) {
      const found = schema.getType(type)
      return found?.kind === "input" ? found.fields : new Map<string, InputFieldInfo>()
    },
    isOneOf(type) {
      const found = schema.getType(type)
      return found?.kind === "input" && found.isOneOf
    },
  }
}

function withoutDescription<T extends { d?: string }>(value: T): T {
  const { d: _, ...rest } = value
  return rest as T
}

export function stripDescriptions(compact: CompactSchema): CompactSchema {
  const input = (value: CompactInputValue) => withoutDescription(value)
  return {
    ...withoutDescription(compact),
    types: compact.types.map((entry): CompactType => {
      switch (entry.k) {
        case "O":
        case "I":
          return {
            ...withoutDescription(entry),
            f: entry.f.map((field) => {
              const stripped = withoutDescription(field)
              return stripped.a ? { ...stripped, a: stripped.a.map(input) } : stripped
            }),
          }
        case "E":
          return { ...withoutDescription(entry), v: entry.v.map((value) => withoutDescription(value)) }
        case "N":
          return { ...withoutDescription(entry), f: entry.f.map(input) }
        default:
          return withoutDescription(entry)
      }
    }),
    directives: compact.directives.map((directive) => {
      const stripped = withoutDescription(directive)
      return stripped.a ? { ...stripped, a: stripped.a.map(input) } : stripped
    }),
  }
}

export function serializeSchema(compact: CompactSchema, options: { descriptions: boolean }): string {
  return JSON.stringify(options.descriptions ? compact : stripDescriptions(compact))
}

type Kind = NamedType["kind"]

interface Located<T> {
  node: T
  file: string
}

interface TypeInfo {
  name: string
  kind: Kind
  file: string
  node: TypeDefinitionNode
  directives: Array<Located<DirectiveNode>>
  interfaces: Array<Located<NamedTypeNode>>
  fields: Array<Located<FieldDefinitionNode>>
  inputFields: Array<Located<InputValueDefinitionNode>>
  members: Array<Located<NamedTypeNode>>
  values: Array<Located<EnumValueDefinitionNode>>
}

interface DirectiveInfoArg {
  name: string
  type: TypeRef
  hasDefault: boolean
  getDefault(): unknown
}

interface DirectiveInfo {
  name: string
  locations: Set<string>
  repeatable: boolean
  args: Map<string, DirectiveInfoArg>
  builtIn: boolean
  definition?: Located<DirectiveDefinitionNode>
  directives: Array<Located<DirectiveNode>>
}

const DEFINITION_KINDS: Record<TypeDefinitionNode["kind"], Kind> = {
  ScalarTypeDefinition: "scalar",
  ObjectTypeDefinition: "object",
  InterfaceTypeDefinition: "interface",
  UnionTypeDefinition: "union",
  EnumTypeDefinition: "enum",
  InputObjectTypeDefinition: "input",
}

const EXTENSION_KINDS = {
  ScalarTypeExtension: "scalar",
  ObjectTypeExtension: "object",
  InterfaceTypeExtension: "interface",
  UnionTypeExtension: "union",
  EnumTypeExtension: "enum",
  InputObjectTypeExtension: "input",
} as const satisfies Record<string, Kind>

const KIND_LABELS: Record<Kind, string> = {
  scalar: "scalar",
  object: "object",
  interface: "interface",
  union: "union",
  enum: "enum",
  input: "input object",
}

const LOCATION_FOR_KIND: Record<Kind, string> = {
  scalar: "SCALAR",
  object: "OBJECT",
  interface: "INTERFACE",
  union: "UNION",
  enum: "ENUM",
  input: "INPUT_OBJECT",
}

const ROOT_OPERATIONS: ReadonlyArray<OperationType> = ["query", "mutation", "subscription"]
const DEFAULT_ROOT_NAMES: Record<OperationType, string> = {
  query: "Query",
  mutation: "Mutation",
  subscription: "Subscription",
}

const isInputKind = (kind: Kind | undefined) => kind === "scalar" || kind === "enum" || kind === "input"
const isOutputKind = (kind: Kind | undefined) => kind !== undefined && kind !== "input"

export function buildSchema(sources: ReadonlyArray<SchemaSource>): BuildSchemaResult {
  const errors: SchemaError[] = []
  const fileOrder = new Map<string, number>()
  sources.forEach((source, index) => {
    if (!fileOrder.has(source.file)) fileOrder.set(source.file, index)
  })
  const fallbackFile = sources[0]?.file ?? "schema.graphql"

  function report(rule: string, file: string, at: { loc: Location }, message: string) {
    errors.push({ message, rule, file, line: at.loc.line, column: at.loc.column })
  }

  const types = new Map<string, TypeInfo>()
  const directiveInfos = new Map<string, DirectiveInfo>()
  const schemaDefinitions: Array<Located<SchemaDefinitionNode>> = []
  const schemaExtensions: Array<Located<SchemaExtensionNode>> = []
  const extensions: Array<Located<TypeSystemExtensionNode>> = []

  for (const directive of BUILT_IN_DIRECTIVES) {
    directiveInfos.set(directive.name, {
      name: directive.name,
      locations: new Set(directive.locations),
      repeatable: false,
      builtIn: true,
      directives: [],
      args: new Map(
        [...directive.args.values()].map((arg) => [
          arg.name,
          { name: arg.name, type: arg.type, hasDefault: arg.hasDefault, getDefault: () => arg.defaultValue },
        ]),
      ),
    })
  }

  const kindOf = (name: string): Kind | undefined =>
    types.get(name)?.kind ?? (BUILT_IN_SCALARS.includes(name as never) ? "scalar" : undefined)

  const located = <T>(file: string, nodes: ReadonlyArray<T>): Array<Located<T>> => nodes.map((node) => ({ node, file }))

  for (const { file, document } of sources) {
    for (const definition of document.definitions) {
      switch (definition.kind) {
        case "OperationDefinition":
        case "FragmentDefinition":
          report(
            "3.1",
            file,
            definition,
            `Unexpected ${definition.kind === "FragmentDefinition" ? "fragment" : "operation"} definition; schema files may only contain type system definitions.`,
          )
          break
        case "SchemaDefinition":
          schemaDefinitions.push({ node: definition, file })
          break
        case "SchemaExtension":
        case "ScalarTypeExtension":
        case "ObjectTypeExtension":
        case "InterfaceTypeExtension":
        case "UnionTypeExtension":
        case "EnumTypeExtension":
        case "InputObjectTypeExtension":
        case "DirectiveExtension":
          extensions.push({ node: definition, file })
          break
        case "DirectiveDefinition":
          collectDirective(definition, file)
          break
        default:
          collectType(definition, file)
      }
    }
  }

  function collectType(node: TypeDefinitionNode, file: string) {
    const name = node.name.value
    if (name.startsWith("__")) {
      report(
        "3.4",
        file,
        node.name,
        `Name "${name}" must not begin with "__", which is reserved by GraphQL introspection.`,
      )
      return
    }
    if (BUILT_IN_SCALARS.includes(name as never)) {
      report("3.5", file, node.name, `Type "${name}" is built in and cannot be redefined.`)
      return
    }
    const existing = types.get(name)
    if (existing) {
      report(
        "3.4",
        file,
        node.name,
        `There can be only one type named "${name}"; it is already defined at ${existing.file}:${existing.node.name.loc.line}:${existing.node.name.loc.column}.`,
      )
      return
    }
    const info: TypeInfo = {
      name,
      kind: DEFINITION_KINDS[node.kind],
      file,
      node,
      directives: located(file, node.directives),
      interfaces: [],
      fields: [],
      inputFields: [],
      members: [],
      values: [],
    }
    if (node.kind === "ObjectTypeDefinition" || node.kind === "InterfaceTypeDefinition") {
      info.interfaces = located(file, node.interfaces)
      info.fields = located(file, node.fields)
    } else if (node.kind === "UnionTypeDefinition") {
      info.members = located(file, node.types)
    } else if (node.kind === "EnumTypeDefinition") {
      info.values = located(file, node.values)
    } else if (node.kind === "InputObjectTypeDefinition") {
      info.inputFields = located(file, node.fields)
    }
    types.set(name, info)
  }

  function collectDirective(node: DirectiveDefinitionNode, file: string) {
    const name = node.name.value
    if (name.startsWith("__")) {
      report(
        "3.13",
        file,
        node.name,
        `Name "@${name}" must not begin with "__", which is reserved by GraphQL introspection.`,
      )
      return
    }
    if (WITH_BUILT_INS.has(name)) {
      report("3.13", file, node.name, `Directive "@${name}" is built in and cannot be redefined.`)
      return
    }
    const existing = directiveInfos.get(name)
    if (existing) {
      const at = existing.definition!
      report(
        "3.13",
        file,
        node.name,
        `There can be only one directive named "@${name}"; it is already defined at ${at.file}:${at.node.name.loc.line}:${at.node.name.loc.column}.`,
      )
      return
    }
    const args = new Map<string, DirectiveInfoArg>()
    for (const arg of node.arguments) {
      if (args.has(arg.name.value)) continue
      args.set(arg.name.value, {
        name: arg.name.value,
        type: typeRefFromNode(arg.type),
        hasDefault: arg.defaultValue !== undefined,
        getDefault: () => defaultOf(arg, `@${name}(${arg.name.value}:)`),
      })
    }
    directiveInfos.set(name, {
      name,
      locations: new Set(node.locations.map((location) => location.value)),
      repeatable: node.repeatable,
      builtIn: false,
      args,
      definition: { node, file },
      directives: located(file, node.directives),
    })
  }

  for (const { node, file } of extensions) {
    if (node.kind === "SchemaExtension") {
      schemaExtensions.push({ node, file })
      continue
    }
    const name = node.name.value
    if (node.kind === "DirectiveExtension") {
      const directive = directiveInfos.get(name)
      if (!directive) {
        report("3.13.6", file, node.name, `Cannot extend directive "@${name}" because it is not defined.`)
      } else if (directive.builtIn) {
        report("3.13.6", file, node.name, `Cannot extend directive "@${name}" because it is built in.`)
      } else {
        directive.directives.push(...located(file, node.directives))
      }
      continue
    }
    const kind = EXTENSION_KINDS[node.kind as keyof typeof EXTENSION_KINDS]
    const target = types.get(name)
    if (!target) {
      report(
        "3.4.3",
        file,
        node.name,
        kindOf(name) === "scalar"
          ? `Cannot extend type "${name}" because it is built in.`
          : `Cannot extend type "${name}" because it is not defined.`,
      )
      continue
    }
    if (target.kind !== kind) {
      report(
        "3.4.3",
        file,
        node.name,
        `Cannot extend type "${name}" because it is not ${/^[aeiou]/.test(KIND_LABELS[kind]) ? "an" : "a"} ${KIND_LABELS[kind]} type.`,
      )
      continue
    }
    for (const directive of node.directives) {
      if (kind === "input" && directive.name.value === "oneOf") {
        report(
          "3.10.2",
          file,
          directive,
          `Directive "@oneOf" cannot be added to input object "${name}" by an extension.`,
        )
        continue
      }
      target.directives.push({ node: directive, file })
    }
    if ("interfaces" in node) target.interfaces.push(...located(file, node.interfaces))
    if (node.kind === "ObjectTypeExtension" || node.kind === "InterfaceTypeExtension")
      target.fields.push(...located(file, node.fields))
    else if (node.kind === "UnionTypeExtension") target.members.push(...located(file, node.types))
    else if (node.kind === "EnumTypeExtension") target.values.push(...located(file, node.values))
    else if (node.kind === "InputObjectTypeExtension") target.inputFields.push(...located(file, node.fields))
  }

  const enumValueNames = new Map<string, Set<string>>()
  const fieldInfoCache = new Map<string, Map<string, InputFieldInfo>>()
  const defaultCache = new Map<InputValueDefinitionNode, unknown>()
  const defaultFailures = new Map<InputValueDefinitionNode, string>()
  const defaultsInProgress = new Set<InputValueDefinitionNode>()

  const isOneOf = (info: TypeInfo) => info.directives.some((directive) => directive.node.name.value === "oneOf")

  const inputTypes: InputTypes = {
    kindOf(name) {
      const kind = kindOf(name)
      return kind === "scalar" || kind === "enum" || kind === "input" ? kind : undefined
    },
    hasEnumValue(type, value) {
      let names = enumValueNames.get(type)
      if (!names) {
        names = new Set(types.get(type)?.values.map((entry) => entry.node.name.value))
        enumValueNames.set(type, names)
      }
      return names.has(value)
    },
    inputFields(type) {
      let fields = fieldInfoCache.get(type)
      if (!fields) {
        fields = new Map()
        for (const { node } of types.get(type)?.inputFields ?? []) {
          if (fields.has(node.name.value)) continue
          fields.set(node.name.value, {
            name: node.name.value,
            type: typeRefFromNode(node.type),
            hasDefault: node.defaultValue !== undefined,
            get defaultValue() {
              return defaultOf(node, `${type}.${node.name.value}`)
            },
          })
        }
        fieldInfoCache.set(type, fields)
      }
      return fields
    },
    isOneOf(type) {
      const info = types.get(type)
      return info !== undefined && isOneOf(info)
    },
  }

  function defaultOf(node: InputValueDefinitionNode, label: string): unknown {
    if (defaultCache.has(node)) return defaultCache.get(node)
    const failure = defaultFailures.get(node)
    if (failure !== undefined) throw new InputError(failure)
    if (defaultsInProgress.has(node)) {
      const message = `Default value of "${label}" refers to itself; default values must not form cycles.`
      defaultFailures.set(node, message)
      throw new InputError(message)
    }
    defaultsInProgress.add(node)
    try {
      const value = coerceLiteral(inputTypes, node.defaultValue as ConstValueNode, typeRefFromNode(node.type))
      defaultCache.set(node, value)
      return value
    } catch (error) {
      if (error instanceof InputError && !defaultFailures.has(node)) defaultFailures.set(node, error.message)
      throw error
    } finally {
      defaultsInProgress.delete(node)
    }
  }

  const evaluated = new Map<DirectiveNode, Record<string, unknown>>()

  function checkDirectives(list: ReadonlyArray<Located<DirectiveNode>>, location: string) {
    const seen = new Set<string>()
    for (const { node, file } of list) {
      const name = node.name.value
      const info = directiveInfos.get(name)
      if (!info) {
        report("3.13", file, node, `Unknown directive "@${name}".`)
        continue
      }
      if (!info.locations.has(location)) {
        report("3.13", file, node, `Directive "@${name}" may not be used on ${location}.`)
      }
      if (!info.repeatable && seen.has(name)) {
        report("3.13", file, node, `The directive "@${name}" can only be used once at this location.`)
      }
      seen.add(name)
      const args: Record<string, unknown> = {}
      const given = new Set<string>()
      for (const argument of node.arguments) {
        const argName = argument.name.value
        const arg = info.args.get(argName)
        if (!arg) {
          report("3.13", file, argument, `Unknown argument "${argName}" on directive "@${name}".`)
          continue
        }
        if (given.has(argName)) {
          report("3.13", file, argument, `There can be only one argument named "${argName}" on directive "@${name}".`)
          continue
        }
        given.add(argName)
        try {
          args[argName] = coerceLiteral(inputTypes, argument.value, arg.type)
        } catch (error) {
          if (!(error instanceof InputError)) throw error
          report(
            "3.13",
            file,
            argument.value,
            `Argument "@${name}(${argName}:)" has an invalid value: ${error.message}`,
          )
        }
      }
      for (const arg of info.args.values()) {
        if (given.has(arg.name)) continue
        if (arg.hasDefault) {
          try {
            args[arg.name] = arg.getDefault()
          } catch {
            continue
          }
        } else if (arg.type.kind === "nonNull") {
          report(
            "3.13",
            file,
            node,
            `Argument "@${name}(${arg.name}:)" of required type "${typeRefToString(arg.type)}" was not provided.`,
          )
        }
      }
      evaluated.set(node, args)
    }
  }

  function deprecationOf(directives: ReadonlyArray<DirectiveNode>): string | undefined {
    const directive = directives.find((entry) => entry.name.value === "deprecated")
    if (!directive) return undefined
    const reason = evaluated.get(directive)?.reason
    return typeof reason === "string" ? reason : DEFAULT_DEPRECATION_REASON
  }

  function checkTypeRef(node: TypeNode, file: string, position: "input" | "output", label: string): boolean {
    let named = node
    while (named.kind !== "NamedType") named = named.type
    const name = named.name.value
    const kind = kindOf(name)
    if (kind === undefined) {
      report("3.4", file, named, `Unknown type "${name}".`)
      return false
    }
    if (position === "input" ? !isInputKind(kind) : !isOutputKind(kind)) {
      report(
        "3.4.2",
        file,
        named,
        `The type of "${label}" must be ${position === "input" ? "an Input" : "an Output"} Type but got: ${typeRefToString(typeRefFromNode(node))}.`,
      )
      return false
    }
    return true
  }

  function checkInputValue(
    { node, file }: Located<InputValueDefinitionNode>,
    label: string,
    location: string,
    rule: string,
  ) {
    const typeOk = checkTypeRef(node.type, file, "input", label)
    checkDirectives(located(file, node.directives), location)
    if (typeOk && node.defaultValue !== undefined) {
      try {
        defaultOf(node, label)
      } catch (error) {
        if (!(error instanceof InputError)) throw error
        report(rule, file, node.defaultValue, `Invalid default value for "${label}": ${error.message}`)
      }
    }
    const required = node.type.kind === "NonNullType" && node.defaultValue === undefined
    if (required && node.directives.some((directive) => directive.name.value === "deprecated")) {
      report(
        rule,
        file,
        node.name,
        `Required ${location === "ARGUMENT_DEFINITION" ? "argument" : "input field"} "${label}" cannot be deprecated.`,
      )
    }
  }

  function checkUniqueMembers<T extends { name: NameNode }>(
    list: ReadonlyArray<Located<T>>,
    rule: string,
    message: (name: string) => string,
  ): Map<string, Located<T>> {
    const first = new Map<string, Located<T>>()
    for (const entry of list) {
      const name = entry.node.name.value
      if (first.has(name)) report(rule, entry.file, entry.node.name, message(name))
      else first.set(name, entry)
    }
    return first
  }

  const firstFields = new Map<string, Map<string, Located<FieldDefinitionNode>>>()
  const validInterfaces = new Map<string, Array<Located<NamedTypeNode>>>()

  function checkFielded(info: TypeInfo) {
    const rule = info.kind === "object" ? "3.6" : "3.7"
    const label = KIND_LABELS[info.kind]
    if (info.fields.length === 0) {
      report(
        rule,
        info.file,
        info.node.name,
        `${label[0]!.toUpperCase()}${label.slice(1)} type "${info.name}" must define one or more fields.`,
      )
    }
    const first = checkUniqueMembers(
      info.fields,
      rule,
      (name) => `Field "${info.name}.${name}" can only be defined once.`,
    )
    firstFields.set(info.name, first)
    for (const field of info.fields) {
      const fieldLabel = `${info.name}.${field.node.name.value}`
      if (field.node.name.value.startsWith("__")) {
        report(
          rule,
          field.file,
          field.node.name,
          `Name "${fieldLabel}" must not begin with "__", which is reserved by GraphQL introspection.`,
        )
      }
      checkTypeRef(field.node.type, field.file, "output", fieldLabel)
      checkDirectives(located(field.file, field.node.directives), "FIELD_DEFINITION")
      const args = checkUniqueMembers(
        located(field.file, field.node.arguments),
        "3.6.1",
        (name) => `Argument "${fieldLabel}(${name}:)" can only be defined once.`,
      )
      for (const arg of field.node.arguments) {
        if (arg.name.value.startsWith("__")) {
          report(
            "3.6.1",
            field.file,
            arg.name,
            `Name "${fieldLabel}(${arg.name.value}:)" must not begin with "__", which is reserved by GraphQL introspection.`,
          )
        }
        if (args.get(arg.name.value)?.node !== arg) continue
        checkInputValue(
          { node: arg, file: field.file },
          `${fieldLabel}(${arg.name.value}:)`,
          "ARGUMENT_DEFINITION",
          "3.6.1",
        )
      }
    }
    checkDirectives(info.directives, LOCATION_FOR_KIND[info.kind])

    const seen = new Set<string>()
    const valid: Array<Located<NamedTypeNode>> = []
    for (const entry of info.interfaces) {
      const name = entry.node.name.value
      const target = types.get(name)
      if (seen.has(name)) {
        report(rule, entry.file, entry.node, `Type "${info.name}" can only implement "${name}" once.`)
        continue
      }
      seen.add(name)
      if (!target) {
        report("3.4", entry.file, entry.node, `Unknown type "${name}".`)
      } else if (target.kind !== "interface") {
        report(
          rule,
          entry.file,
          entry.node,
          `Type "${info.name}" must only implement Interface types, it cannot implement ${name}.`,
        )
      } else {
        valid.push(entry)
      }
    }
    validInterfaces.set(info.name, valid)
  }

  function interfaceReaches(from: string, to: string, visited = new Set<string>()): boolean {
    if (visited.has(from)) return false
    visited.add(from)
    for (const entry of validInterfaces.get(from) ?? []) {
      const next = entry.node.name.value
      if (next === to || interfaceReaches(next, to, visited)) return true
    }
    return false
  }

  function isSubTypeName(sub: string, sup: string): boolean {
    if (sub === sup) return true
    const parent = types.get(sup)
    const child = types.get(sub)
    if (!parent || !child) return false
    if (parent.kind === "union") return parent.members.some((member) => member.node.name.value === sub)
    if (parent.kind === "interface") return child.interfaces.some((entry) => entry.node.name.value === sup)
    return false
  }

  function isValidImplementationType(fieldType: TypeRef, implementedType: TypeRef): boolean {
    if (fieldType.kind === "nonNull") {
      return isValidImplementationType(
        fieldType.of,
        implementedType.kind === "nonNull" ? implementedType.of : implementedType,
      )
    }
    if (implementedType.kind === "nonNull") return false
    if (fieldType.kind === "list") {
      return implementedType.kind === "list" && isValidImplementationType(fieldType.of, implementedType.of)
    }
    if (implementedType.kind === "list") return false
    return isSubTypeName(fieldType.name, implementedType.name)
  }

  function checkImplementations(info: TypeInfo) {
    const rule = info.kind === "object" ? "3.6" : "3.7"
    const declared = new Set((validInterfaces.get(info.name) ?? []).map((entry) => entry.node.name.value))
    const fields = firstFields.get(info.name)!
    for (const entry of validInterfaces.get(info.name) ?? []) {
      const name = entry.node.name.value
      if (name === info.name) {
        report(
          rule,
          entry.file,
          entry.node,
          `Type "${info.name}" cannot implement itself because it would create a circular reference.`,
        )
        continue
      }
      if (interfaceReaches(name, info.name)) {
        report(
          rule,
          entry.file,
          entry.node,
          `Type "${info.name}" cannot implement "${name}" because it would create a circular reference.`,
        )
        continue
      }
      for (const parent of validInterfaces.get(name) ?? []) {
        if (!declared.has(parent.node.name.value) && parent.node.name.value !== info.name) {
          report(
            rule,
            entry.file,
            entry.node,
            `Type "${info.name}" must implement "${parent.node.name.value}" because it is implemented by "${name}".`,
          )
        }
      }
      const ifaceFields = firstFields.get(name) ?? new Map<string, Located<FieldDefinitionNode>>()
      for (const [fieldName, ifaceField] of ifaceFields) {
        const field = fields.get(fieldName)
        if (!field) {
          report(
            rule,
            entry.file,
            entry.node,
            `Interface field "${name}.${fieldName}" expected but "${info.name}" does not provide it.`,
          )
          continue
        }
        const fieldLabel = `${info.name}.${fieldName}`
        const ifaceLabel = `${name}.${fieldName}`
        const args = new Map(field.node.arguments.map((arg) => [arg.name.value, arg]))
        for (const ifaceArg of ifaceField.node.arguments) {
          const arg = args.get(ifaceArg.name.value)
          if (!arg) {
            report(
              rule,
              field.file,
              field.node.name,
              `Interface field argument "${ifaceLabel}(${ifaceArg.name.value}:)" expected but "${fieldLabel}" does not provide it.`,
            )
            continue
          }
          const expected = typeRefToString(typeRefFromNode(ifaceArg.type))
          const actual = typeRefToString(typeRefFromNode(arg.type))
          if (expected !== actual) {
            report(
              rule,
              field.file,
              arg.type,
              `Interface field argument "${ifaceLabel}(${ifaceArg.name.value}:)" expects type ${expected} but "${fieldLabel}(${arg.name.value}:)" is type ${actual}.`,
            )
          }
        }
        const ifaceArgNames = new Set(ifaceField.node.arguments.map((arg) => arg.name.value))
        for (const arg of field.node.arguments) {
          if (!ifaceArgNames.has(arg.name.value) && arg.type.kind === "NonNullType" && arg.defaultValue === undefined) {
            report(
              rule,
              field.file,
              arg,
              `Object field "${fieldLabel}" includes required argument "${arg.name.value}" that is missing from the Interface field "${ifaceLabel}".`,
            )
          }
        }
        if (!isValidImplementationType(typeRefFromNode(field.node.type), typeRefFromNode(ifaceField.node.type))) {
          report(
            rule,
            field.file,
            field.node.type,
            `Interface field "${ifaceLabel}" expects type ${typeRefToString(typeRefFromNode(ifaceField.node.type))} but "${fieldLabel}" is type ${typeRefToString(typeRefFromNode(field.node.type))}.`,
          )
        }
        const deprecated = field.node.directives.some((directive) => directive.name.value === "deprecated")
        const ifaceDeprecated = ifaceField.node.directives.some((directive) => directive.name.value === "deprecated")
        if (deprecated && !ifaceDeprecated) {
          report(
            rule,
            field.file,
            field.node.name,
            `Field "${fieldLabel}" is deprecated but interface field "${ifaceLabel}" is not.`,
          )
        }
      }
    }
  }

  function checkUnion(info: TypeInfo) {
    if (info.members.length === 0) {
      report("3.8", info.file, info.node.name, `Union type "${info.name}" must define one or more member types.`)
    }
    const seen = new Set<string>()
    for (const entry of info.members) {
      const name = entry.node.name.value
      if (seen.has(name)) {
        report("3.8", entry.file, entry.node, `Union type "${info.name}" can only include type "${name}" once.`)
        continue
      }
      seen.add(name)
      const kind = kindOf(name)
      if (kind === undefined) report("3.4", entry.file, entry.node, `Unknown type "${name}".`)
      else if (kind !== "object") {
        report(
          "3.8",
          entry.file,
          entry.node,
          `Union type "${info.name}" can only include Object types, it cannot include ${name}.`,
        )
      }
    }
    checkDirectives(info.directives, "UNION")
  }

  function checkEnum(info: TypeInfo) {
    if (info.values.length === 0) {
      report("3.9", info.file, info.node.name, `Enum type "${info.name}" must define one or more values.`)
    }
    checkUniqueMembers(info.values, "3.9", (name) => `Enum value "${info.name}.${name}" can only be defined once.`)
    for (const value of info.values) checkDirectives(located(value.file, value.node.directives), "ENUM_VALUE")
    checkDirectives(info.directives, "ENUM")
  }

  function checkInput(info: TypeInfo) {
    if (info.inputFields.length === 0) {
      report("3.10", info.file, info.node.name, `Input Object type "${info.name}" must define one or more fields.`)
    }
    const first = checkUniqueMembers(
      info.inputFields,
      "3.10",
      (name) => `Field "${info.name}.${name}" can only be defined once.`,
    )
    const oneOf = isOneOf(info)
    for (const field of info.inputFields) {
      const label = `${info.name}.${field.node.name.value}`
      if (field.node.name.value.startsWith("__")) {
        report(
          "3.10",
          field.file,
          field.node.name,
          `Name "${label}" must not begin with "__", which is reserved by GraphQL introspection.`,
        )
      }
      if (first.get(field.node.name.value) !== field) continue
      checkInputValue(field, label, "INPUT_FIELD_DEFINITION", "3.10")
      if (oneOf) {
        if (field.node.type.kind === "NonNullType") {
          report("3.10.1", field.file, field.node.type, `OneOf input field "${label}" must be nullable.`)
        }
        if (field.node.defaultValue !== undefined) {
          report(
            "3.10.1",
            field.file,
            field.node.defaultValue,
            `OneOf input field "${label}" must not have a default value.`,
          )
        }
      }
    }
    checkDirectives(info.directives, "INPUT_OBJECT")
  }

  function checkInputCycles() {
    const state = new Map<string, "visiting" | "done">()
    const path: Array<{ owner: string; field: Located<InputValueDefinitionNode> }> = []
    const visit = (info: TypeInfo) => {
      state.set(info.name, "visiting")
      for (const field of info.inputFields) {
        const type = field.node.type
        if (type.kind !== "NonNullType" || type.type.kind !== "NamedType") continue
        const target = types.get(type.type.name.value)
        if (target?.kind !== "input") continue
        path.push({ owner: info.name, field })
        const status = state.get(target.name)
        if (status === "visiting") {
          const chain = path.slice(path.findIndex((entry) => entry.owner === target.name))
          report(
            "3.10",
            field.file,
            field.node.name,
            `Cannot reference Input Object "${target.name}" within itself through a series of non-null fields: "${chain.map((entry) => `${entry.owner}.${entry.field.node.name.value}`).join(", ")}".`,
          )
        } else if (status === undefined) {
          visit(target)
        }
        path.pop()
      }
      state.set(info.name, "done")
    }
    for (const info of types.values()) {
      if (info.kind === "input" && !state.has(info.name)) visit(info)
    }
  }

  function checkOneOfInhabitants() {
    const unbreakable = (info: TypeInfo, visited: ReadonlySet<string>): boolean => {
      if (visited.has(info.name)) return true
      const next = new Set(visited).add(info.name)
      const leadsBack = (type: TypeNode): boolean => {
        if (type.kind === "ListType") return false
        if (type.kind === "NonNullType") return leadsBack(type.type)
        const target = types.get(type.name.value)
        return target?.kind === "input" && unbreakable(target, next)
      }
      if (isOneOf(info)) return info.inputFields.every((field) => leadsBack(field.node.type))
      return info.inputFields.some((field) => field.node.type.kind === "NonNullType" && leadsBack(field.node.type))
    }
    for (const info of types.values()) {
      if (info.kind !== "input" || !isOneOf(info) || !unbreakable(info, new Set())) continue
      report(
        "3.10",
        info.file,
        info.node.name,
        `OneOf Input Object "${info.name}" has no field that can be given a finite value.`,
      )
    }
  }

  for (const info of types.values()) {
    switch (info.kind) {
      case "scalar":
        checkDirectives(info.directives, "SCALAR")
        break
      case "object":
      case "interface":
        checkFielded(info)
        break
      case "union":
        checkUnion(info)
        break
      case "enum":
        checkEnum(info)
        break
      case "input":
        checkInput(info)
        break
    }
  }
  for (const info of types.values()) {
    if (info.kind === "object" || info.kind === "interface") checkImplementations(info)
  }
  checkInputCycles()
  checkOneOfInhabitants()

  function referencedDirectives(info: DirectiveInfo): Set<string> {
    const names = new Set<string>()
    const visitedTypes = new Set<string>()
    const fromDirectives = (list: ReadonlyArray<DirectiveNode>) => {
      for (const directive of list) names.add(directive.name.value)
    }
    const fromType = (typeName: string) => {
      if (visitedTypes.has(typeName)) return
      visitedTypes.add(typeName)
      const found = types.get(typeName)
      if (!found) return
      fromDirectives(found.directives.map((entry) => entry.node))
      for (const value of found.values) fromDirectives(value.node.directives)
      for (const field of found.inputFields) {
        fromDirectives(field.node.directives)
        fromType(namedTypeOf(typeRefFromNode(field.node.type)))
      }
    }
    fromDirectives(info.directives.map((entry) => entry.node))
    for (const arg of info.definition?.node.arguments ?? []) {
      fromDirectives(arg.directives)
      fromType(namedTypeOf(typeRefFromNode(arg.type)))
    }
    return names
  }

  const directiveEdges = new Map<string, Set<string>>()
  for (const info of directiveInfos.values()) {
    if (!info.definition) continue
    directiveEdges.set(info.name, referencedDirectives(info))
  }
  const directiveReaches = (from: string, to: string, visited = new Set<string>()): boolean => {
    if (visited.has(from)) return false
    visited.add(from)
    for (const next of directiveEdges.get(from) ?? []) {
      if (next === to || directiveReaches(next, to, visited)) return true
    }
    return false
  }

  for (const info of directiveInfos.values()) {
    const definition = info.definition
    if (!definition) continue
    const { node, file } = definition
    const args = checkUniqueMembers(
      located(file, node.arguments),
      "3.13",
      (name) => `Argument "@${info.name}(${name}:)" can only be defined once.`,
    )
    for (const arg of node.arguments) {
      if (arg.name.value.startsWith("__")) {
        report(
          "3.13",
          file,
          arg.name,
          `Name "@${info.name}(${arg.name.value}:)" must not begin with "__", which is reserved by GraphQL introspection.`,
        )
      }
      if (args.get(arg.name.value)?.node !== arg) continue
      checkInputValue({ node: arg, file }, `@${info.name}(${arg.name.value}:)`, "ARGUMENT_DEFINITION", "3.13")
    }
    checkDirectives(info.directives, "DIRECTIVE_DEFINITION")
    const appliedSelf = info.directives.find((entry) => entry.node.name.value === info.name)
    const appliedReaching = info.directives.find((entry) => directiveReaches(entry.node.name.value, info.name))
    if (node.arguments.some((arg) => arg.directives.some((directive) => directive.name.value === info.name))) {
      report("3.13", file, node.name, `Directive "@${info.name}" must not reference itself directly.`)
    } else if (appliedSelf) {
      report(
        "3.13",
        appliedSelf.file,
        appliedSelf.node,
        `Directive "@${info.name}" must not reference itself directly.`,
      )
    } else if (directiveReaches(info.name, info.name)) {
      report(
        "3.13",
        appliedReaching?.file ?? file,
        appliedReaching?.node ?? node.name,
        `Directive "@${info.name}" must not reference itself indirectly.`,
      )
    }
  }

  interface RootEntry {
    name: string
    file: string
    at: { loc: Location }
  }
  const roots = new Map<OperationType, RootEntry>()
  const hasSchemaDefinition = schemaDefinitions.length > 0
  for (const extra of schemaDefinitions.slice(1)) {
    report("3.3", extra.file, extra.node, "Must provide only one schema definition.")
  }
  const addRoots = (file: string, nodes: ReadonlyArray<OperationTypeDefinitionNode>) => {
    for (const entry of nodes) {
      if (roots.has(entry.operation)) {
        report("3.3.1", file, entry, `Must provide only one ${entry.operation} type in schema.`)
        continue
      }
      roots.set(entry.operation, { name: entry.type.name.value, file, at: entry })
    }
  }
  const [definition] = schemaDefinitions
  if (definition) addRoots(definition.file, definition.node.operationTypes)
  for (const extension of schemaExtensions) addRoots(extension.file, extension.node.operationTypes)
  const schemaParts = definition ? [definition, ...schemaExtensions] : schemaExtensions
  checkDirectives(
    schemaParts.flatMap(({ file, node }) => located(file, node.directives)),
    "SCHEMA",
  )
  if (!hasSchemaDefinition) {
    for (const operation of ROOT_OPERATIONS) {
      const name = DEFAULT_ROOT_NAMES[operation]
      const found = types.get(name)
      if (!roots.has(operation) && found) {
        roots.set(operation, { name, file: found.file, at: found.node.name })
      }
    }
  }

  const rootNames = new Map<string, OperationType>()
  for (const operation of ROOT_OPERATIONS) {
    const root = roots.get(operation)
    if (!root) continue
    const info = types.get(root.name)
    if (!info) {
      report("3.3.1", root.file, root.at, `Unknown type "${root.name}".`)
    } else if (info.kind !== "object") {
      report(
        "3.3.1",
        root.file,
        root.at,
        `The ${operation} root type must be an Object type but "${root.name}" is ${KIND_LABELS[info.kind] === "object" ? "an object" : `a ${KIND_LABELS[info.kind]}`} type.`,
      )
    } else if (rootNames.has(root.name)) {
      report(
        "3.3.1",
        root.file,
        root.at,
        `The ${rootNames.get(root.name)} and ${operation} root types must be different types, but both are "${root.name}".`,
      )
    } else {
      rootNames.set(root.name, operation)
    }
  }
  if (!roots.has("query")) {
    const definition = schemaDefinitions[0]
    report(
      "3.3.1",
      definition?.file ?? fallbackFile,
      definition?.node ?? { loc: { start: 0, end: 0, line: 1, column: 1 } },
      "Query root type must be provided.",
    )
  }

  errors.sort(
    (a, b) => (fileOrder.get(a.file) ?? 0) - (fileOrder.get(b.file) ?? 0) || a.line - b.line || a.column - b.column,
  )
  if (errors.length > 0) return { errors }

  const compactInput = (node: InputValueDefinitionNode, file: string, label: string): CompactInputValue => {
    const value: CompactInputValue = { n: node.name.value, t: typeRefToString(typeRefFromNode(node.type)) }
    if (node.description) value.d = node.description.value
    const reason = deprecationOf(node.directives)
    if (reason !== undefined) value.r = reason
    if (node.defaultValue !== undefined) {
      value.dv = defaultOf(node, label)
      const named = namedTypeOf(typeRefFromNode(node.type))
      if (value.dv !== null && (typeof value.dv === "object" || types.get(named)?.kind === "scalar")) {
        value.dl = node.defaultValue
      }
    }
    return value
  }

  const compactTypes: CompactType[] = []
  for (const info of types.values()) {
    const description = info.node.description?.value
    switch (info.kind) {
      case "scalar": {
        const entry: CompactType = { k: "S", n: info.name }
        if (description !== undefined) entry.d = description
        const url = info.directives.find((directive) => directive.node.name.value === "specifiedBy")
        const value = url ? evaluated.get(url.node)?.url : undefined
        if (typeof value === "string") entry.u = value
        compactTypes.push(entry)
        break
      }
      case "object":
      case "interface": {
        const fields: CompactField[] = []
        for (const { node, file } of firstFields.get(info.name)!.values()) {
          const field: CompactField = { n: node.name.value, t: typeRefToString(typeRefFromNode(node.type)) }
          if (node.description) field.d = node.description.value
          const reason = deprecationOf(node.directives)
          if (reason !== undefined) field.r = reason
          if (node.arguments.length > 0) {
            field.a = node.arguments.map((arg) =>
              compactInput(arg, file, `${info.name}.${node.name.value}(${arg.name.value}:)`),
            )
          }
          const applied = node.directives
            .filter((directive) => !WITH_BUILT_INS.has(directive.name.value))
            .map((directive): CompactAppliedDirective => {
              const args = evaluated.get(directive) ?? {}
              return Object.keys(args).length > 0 ? { n: directive.name.value, a: args } : { n: directive.name.value }
            })
          if (applied.length > 0) field.x = applied
          fields.push(field)
        }
        const entry: CompactType = { k: info.kind === "object" ? "O" : "I", n: info.name, f: fields }
        if (description !== undefined) entry.d = description
        const interfaces = [...new Set(info.interfaces.map((iface) => iface.node.name.value))]
        if (interfaces.length > 0) entry.i = interfaces
        compactTypes.push(entry)
        break
      }
      case "union": {
        const entry: CompactType = {
          k: "U",
          n: info.name,
          m: [...new Set(info.members.map((member) => member.node.name.value))],
        }
        if (description !== undefined) entry.d = description
        compactTypes.push(entry)
        break
      }
      case "enum": {
        const seen = new Set<string>()
        const values: CompactEnumValue[] = []
        for (const { node } of info.values) {
          if (seen.has(node.name.value)) continue
          seen.add(node.name.value)
          const value: CompactEnumValue = { n: node.name.value }
          if (node.description) value.d = node.description.value
          const reason = deprecationOf(node.directives)
          if (reason !== undefined) value.r = reason
          values.push(value)
        }
        const entry: CompactType = { k: "E", n: info.name, v: values }
        if (description !== undefined) entry.d = description
        compactTypes.push(entry)
        break
      }
      case "input": {
        const fields = inputTypes.inputFields(info.name)
        const list: CompactInputValue[] = []
        for (const { node, file } of info.inputFields) {
          if (fields.get(node.name.value) === undefined) continue
          list.push(compactInput(node, file, `${info.name}.${node.name.value}`))
        }
        const entry: CompactType = { k: "N", n: info.name, f: dedupeByName(list) }
        if (description !== undefined) entry.d = description
        if (isOneOf(info)) entry.o = true
        compactTypes.push(entry)
        break
      }
    }
  }

  const compactDirectives: CompactDirective[] = []
  for (const info of directiveInfos.values()) {
    if (!info.definition) continue
    const { node, file } = info.definition
    const directive: CompactDirective = { n: info.name, l: node.locations.map((location) => location.value) }
    if (node.description) directive.d = node.description.value
    if (node.repeatable) directive.p = true
    const reason = deprecationOf(info.directives.map((entry) => entry.node))
    if (reason !== undefined) directive.r = reason
    if (node.arguments.length > 0) {
      directive.a = node.arguments.map((arg) => compactInput(arg, file, `@${info.name}(${arg.name.value}:)`))
    }
    compactDirectives.push(directive)
  }

  const compact: CompactSchema = {
    v: 1,
    roots: { query: roots.get("query")!.name },
    types: compactTypes,
    directives: compactDirectives,
  }
  const mutation = roots.get("mutation")
  if (mutation) compact.roots.mutation = mutation.name
  const subscription = roots.get("subscription")
  if (subscription) compact.roots.subscription = subscription.name
  const described = schemaDefinitions[0]?.node.description
  if (described) compact.d = described.value
  return { errors, compact, schema: loadSchema(compact) }
}

function dedupeByName<T extends { n: string }>(list: T[]): T[] {
  const seen = new Set<string>()
  return list.filter((entry) => (seen.has(entry.n) ? false : (seen.add(entry.n), true)))
}
