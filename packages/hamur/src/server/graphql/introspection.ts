import {
  loadSchema,
  type CompactField,
  type CompactInputValue,
  type CompactType,
  type DirectiveDef,
  type EnumValueDef,
  type FieldDef,
  type GraphQLSchema,
  type InputValueDef,
  type NamedType,
} from "./schema.ts"
import type { FieldResolver, LoadedResolvers } from "./resolvers.ts"
import { typeRefFromString, type TypeRef } from "./values.ts"

type Source = Record<string, unknown>

const KINDS = {
  scalar: "SCALAR",
  object: "OBJECT",
  interface: "INTERFACE",
  union: "UNION",
  enum: "ENUM",
  input: "INPUT_OBJECT",
} as const

const DESCRIPTIONS: Record<string, string> = {
  Int: "The `Int` scalar type represents non-fractional signed whole numeric values. Int can represent values between -(2^31) and 2^31 - 1.",
  Float:
    "The `Float` scalar type represents signed double-precision fractional values as specified by [IEEE 754](https://en.wikipedia.org/wiki/IEEE_floating_point).",
  String:
    "The `String` scalar type represents textual data, represented as UTF-8 character sequences. The String type is most often used by GraphQL to represent free-form human-readable text.",
  Boolean: "The `Boolean` scalar type represents `true` or `false`.",
  ID: 'The `ID` scalar type represents a unique identifier, often used to refetch an object or as key for a cache. The ID type appears in a JSON response as a String; however, it is not intended to be human-readable. When expected as an input type, any string (such as `"4"`) or integer (such as `4`) input value will be accepted as an ID.',
  "@skip": "Directs the executor to skip this field or fragment when the `if` argument is true.",
  "@skip(if)": "Skipped when true.",
  "@include": "Directs the executor to include this field or fragment only when the `if` argument is true.",
  "@include(if)": "Included when true.",
  "@deprecated": "Marks an element of a GraphQL schema as no longer supported.",
  "@deprecated(reason)":
    "Explains why this element was deprecated, usually also including a suggestion for how to access supported similar data. Formatted using the Markdown syntax, as specified by [CommonMark](https://commonmark.org/).",
  "@specifiedBy": "Exposes a URL that specifies the behavior of this scalar.",
  "@specifiedBy(url)": "The URL that specifies the behavior of this scalar.",
  "@oneOf": "Indicates exactly one field must be supplied and this field must not be `null`.",
}

const includeDeprecated = (): CompactInputValue => ({ n: "includeDeprecated", t: "Boolean!", dv: false })
const field = (n: string, t: string, a?: CompactInputValue[]): CompactField => ({ n, t, ...(a ? { a } : {}) })
const names = (values: string[]) => values.map((n) => ({ n }))

const INTROSPECTION_TYPES: CompactType[] = [
  {
    k: "O",
    n: "__Schema",
    f: [
      field("description", "String"),
      field("types", "[__Type!]!"),
      field("queryType", "__Type!"),
      field("mutationType", "__Type"),
      field("subscriptionType", "__Type"),
      field("directives", "[__Directive!]!", [includeDeprecated()]),
    ],
  },
  {
    k: "O",
    n: "__Type",
    f: [
      field("kind", "__TypeKind!"),
      field("name", "String"),
      field("description", "String"),
      field("specifiedByURL", "String"),
      field("fields", "[__Field!]", [includeDeprecated()]),
      field("interfaces", "[__Type!]"),
      field("possibleTypes", "[__Type!]"),
      field("enumValues", "[__EnumValue!]", [includeDeprecated()]),
      field("inputFields", "[__InputValue!]", [includeDeprecated()]),
      field("ofType", "__Type"),
      field("isOneOf", "Boolean"),
    ],
  },
  {
    k: "E",
    n: "__TypeKind",
    v: names(["SCALAR", "OBJECT", "INTERFACE", "UNION", "ENUM", "INPUT_OBJECT", "LIST", "NON_NULL"]),
  },
  {
    k: "O",
    n: "__Field",
    f: [
      field("name", "String!"),
      field("description", "String"),
      field("args", "[__InputValue!]!", [includeDeprecated()]),
      field("type", "__Type!"),
      field("isDeprecated", "Boolean!"),
      field("deprecationReason", "String"),
    ],
  },
  {
    k: "O",
    n: "__InputValue",
    f: [
      field("name", "String!"),
      field("description", "String"),
      field("type", "__Type!"),
      field("defaultValue", "String"),
      field("isDeprecated", "Boolean!"),
      field("deprecationReason", "String"),
    ],
  },
  {
    k: "O",
    n: "__EnumValue",
    f: [
      field("name", "String!"),
      field("description", "String"),
      field("isDeprecated", "Boolean!"),
      field("deprecationReason", "String"),
    ],
  },
  {
    k: "O",
    n: "__Directive",
    f: [
      field("name", "String!"),
      field("description", "String"),
      field("isRepeatable", "Boolean!"),
      field("locations", "[__DirectiveLocation!]!"),
      field("args", "[__InputValue!]!", [includeDeprecated()]),
      field("isDeprecated", "Boolean!"),
      field("deprecationReason", "String"),
    ],
  },
  {
    k: "E",
    n: "__DirectiveLocation",
    v: names([
      "QUERY",
      "MUTATION",
      "SUBSCRIPTION",
      "FIELD",
      "FRAGMENT_DEFINITION",
      "FRAGMENT_SPREAD",
      "INLINE_FRAGMENT",
      "VARIABLE_DEFINITION",
      "SCHEMA",
      "SCALAR",
      "OBJECT",
      "FIELD_DEFINITION",
      "ARGUMENT_DEFINITION",
      "INTERFACE",
      "UNION",
      "ENUM",
      "ENUM_VALUE",
      "INPUT_OBJECT",
      "INPUT_FIELD_DEFINITION",
      "DIRECTIVE_DEFINITION",
    ]),
  },
]

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function printLiteral(value: unknown): string {
  if (value === null || value === undefined) return "null"
  if (Array.isArray(value)) return `[${value.map(printLiteral).join(", ")}]`
  if (isObject(value))
    return `{${Object.entries(value)
      .map(([key, item]) => `${key}: ${printLiteral(item)}`)
      .join(", ")}}`
  return typeof value === "string" ? JSON.stringify(value) : String(value)
}

function printDefault(schema: GraphQLSchema, type: TypeRef, value: unknown): string {
  if (value === null || value === undefined) return "null"
  if (type.kind === "nonNull") return printDefault(schema, type.of, value)
  if (type.kind === "list") {
    return `[${(Array.isArray(value) ? value : [value]).map((item) => printDefault(schema, type.of, item)).join(", ")}]`
  }
  const named = schema.getType(type.name)
  if (named?.kind === "enum") return String(value)
  if (named?.kind === "input" && isObject(value)) {
    return `{${Object.entries(value)
      .map(([key, item]) => {
        const def = named.fields.get(key)
        return `${key}: ${def ? printDefault(schema, def.type, item) : printLiteral(item)}`
      })
      .join(", ")}}`
  }
  return printLiteral(value)
}

function createSources(schema: GraphQLSchema) {
  const named = new Map<string, Source>()

  const typeRef = (ref: TypeRef): Source =>
    ref.kind === "named"
      ? namedType(schema.getType(ref.name)!)
      : { kind: ref.kind === "list" ? "LIST" : "NON_NULL", ofType: typeRef(ref.of) }

  const visible = <T extends { readonly deprecationReason?: string }>(items: Iterable<T>, include: boolean): T[] =>
    [...items].filter((item) => include || item.deprecationReason === undefined)

  const inputValue = (value: InputValueDef, descriptionKey?: string): Source => ({
    name: value.name,
    description: value.description ?? (descriptionKey === undefined ? undefined : DESCRIPTIONS[descriptionKey]),
    get type() {
      return typeRef(value.type)
    },
    defaultValue: value.hasDefault ? printDefault(schema, value.type, value.defaultValue) : undefined,
    isDeprecated: value.deprecationReason !== undefined,
    deprecationReason: value.deprecationReason,
  })

  const fieldSource = (def: FieldDef): Source => ({
    name: def.name,
    description: def.description,
    get type() {
      return typeRef(def.type)
    },
    isDeprecated: def.deprecationReason !== undefined,
    deprecationReason: def.deprecationReason,
    listArgs: (include: boolean) => visible(def.args.values(), include).map((arg) => inputValue(arg)),
  })

  const enumValue = (value: EnumValueDef): Source => ({
    name: value.name,
    description: value.description,
    isDeprecated: value.deprecationReason !== undefined,
    deprecationReason: value.deprecationReason,
  })

  function namedType(type: NamedType): Source {
    let source = named.get(type.name)
    if (source) return source
    const fields = type.kind === "object" || type.kind === "interface" ? type.fields : undefined
    source = {
      kind: KINDS[type.kind],
      name: type.name,
      description: type.description ?? (type.kind === "scalar" && type.builtIn ? DESCRIPTIONS[type.name] : undefined),
      specifiedByURL: type.kind === "scalar" ? type.specifiedByURL : undefined,
      isOneOf: type.kind === "input" ? type.isOneOf : undefined,
      get interfaces() {
        return type.kind === "object" || type.kind === "interface"
          ? type.interfaces.map((name) => namedType(schema.getType(name)!))
          : undefined
      },
      get possibleTypes() {
        return type.kind === "interface" || type.kind === "union"
          ? schema.possibleTypes(type).map(namedType)
          : undefined
      },
      listFields: fields && ((include: boolean) => visible(fields.values(), include).map(fieldSource)),
      listEnumValues:
        type.kind === "enum" ? (include: boolean) => visible(type.values.values(), include).map(enumValue) : undefined,
      listInputFields:
        type.kind === "input"
          ? (include: boolean) => visible(type.fields.values(), include).map((value) => inputValue(value))
          : undefined,
    }
    named.set(type.name, source)
    return source
  }

  const directive = (def: DirectiveDef): Source => ({
    name: def.name,
    description: def.description ?? (def.builtIn ? DESCRIPTIONS[`@${def.name}`] : undefined),
    isRepeatable: def.repeatable,
    locations: def.locations,
    isDeprecated: def.deprecationReason !== undefined,
    deprecationReason: def.deprecationReason,
    listArgs: (include: boolean) =>
      visible(def.args.values(), include).map((arg) =>
        inputValue(arg, def.builtIn ? `@${def.name}(${arg.name})` : undefined),
      ),
  })

  const rootType = (type: NamedType | undefined): Source | undefined => (type ? namedType(type) : undefined)

  return {
    schema: {
      description: schema.description,
      get types() {
        return [...schema.types.values()].map(namedType)
      },
      get queryType() {
        return rootType(schema.roots.query)
      },
      get mutationType() {
        return rootType(schema.roots.mutation)
      },
      get subscriptionType() {
        return rootType(schema.roots.subscription)
      },
      listDirectives: (include: boolean) => visible(schema.directives.values(), include).map(directive),
    } as Source,
    type: (name: string) => {
      const found = schema.getType(name)
      return found ? namedType(found) : null
    },
  }
}

const withIncludeDeprecated =
  (method: string): FieldResolver =>
  (source, args: { includeDeprecated: boolean }) => {
    const list = (source as Source)[method] as ((include: boolean) => unknown) | undefined
    return list ? list(args.includeDeprecated) : null
  }

/**
 * Adds the introspection types to `schema` and the resolvers of `__schema`, `__type` and of the introspection fields
 * with arguments to `resolvers`. The returned schema keeps the roots of `schema` and lists the
 * introspection types in `__schema { types }` like any other type.
 */
const SCHEMA_FIELD: FieldDef = {
  name: "__schema",
  type: typeRefFromString("__Schema!"),
  args: new Map(),
  directives: [],
}
const TYPE_FIELD: FieldDef = {
  name: "__type",
  type: typeRefFromString("__Type"),
  args: new Map([["name", { name: "name", type: typeRefFromString("String!"), hasDefault: false }]]),
  directives: [],
}

export function extendSchema(schema: GraphQLSchema, resolvers: LoadedResolvers): GraphQLSchema {
  const types = new Map(schema.types)
  const added = loadSchema({ v: 1, roots: { query: "__Schema" }, types: INTROSPECTION_TYPES, directives: [] })
  for (const entry of INTROSPECTION_TYPES) types.set(entry.n, added.getType(entry.n)!)
  const extended: GraphQLSchema = {
    ...schema,
    types,
    getType: (name) => types.get(name),
    introspectionField: (parentType, name) =>
      parentType !== schema.roots.query
        ? undefined
        : name === "__schema"
          ? SCHEMA_FIELD
          : name === "__type"
            ? TYPE_FIELD
            : undefined,
  }

  const sources = createSources(extended)
  const query = schema.roots.query.name
  resolvers.fields.set(`${query}.__schema`, () => sources.schema)
  resolvers.fields.set(`${query}.__type`, (_parent, args: { name: string }) => sources.type(args.name))
  resolvers.fields.set("__Type.fields", withIncludeDeprecated("listFields"))
  resolvers.fields.set("__Type.enumValues", withIncludeDeprecated("listEnumValues"))
  resolvers.fields.set("__Type.inputFields", withIncludeDeprecated("listInputFields"))
  resolvers.fields.set("__Schema.directives", withIncludeDeprecated("listDirectives"))
  resolvers.fields.set("__Field.args", withIncludeDeprecated("listArgs"))
  resolvers.fields.set("__Directive.args", withIncludeDeprecated("listArgs"))
  return extended
}
