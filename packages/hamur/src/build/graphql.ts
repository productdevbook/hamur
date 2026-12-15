import { relative } from "node:path"
import { slashPath } from "../shared/slash-path.ts"
import { kitState } from "../kit/context.ts"
import { countSchemaFiles, scanGraphQL, type GraphQLFiles } from "../scan/graphql.ts"
import type { DefinitionNode, FieldDefinitionNode, NameNode } from "../server/graphql/ast.ts"
import { GraphQLSyntaxError } from "../server/graphql/lexer.ts"
import { parse } from "../server/graphql/parser.ts"
import { buildSchema, formatSchemaError, type CompactSchema, type SchemaSource } from "../server/graphql/schema.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"
import type { HamurContext } from "./context.ts"
import { buildOperations, type GraphQLOperation } from "./graphql-operations.ts"

/** What the build knows of the GraphQL files. */
export interface GraphQLState {
  files: GraphQLFiles
  errors: string[]
  compact?: CompactSchema
  /** The errors of the files under `app/graphql/`, reported apart from the schema's. */
  operationErrors: string[]
  /** Set when the schema built and no operation file has an error. */
  operations?: GraphQLOperation[]
}

const errorBlock = (title: string, errors: string[]) =>
  `${title} ${errors.length} error${errors.length === 1 ? "" : "s"}:\n${errors.join("\n")}`

/** The schema errors and the operation errors as two blocks; undefined without either. */
export function graphqlErrorReport(state: GraphQLState | undefined): string | undefined {
  if (!state) return undefined
  const blocks = [
    ...(state.errors.length ? [errorBlock("The GraphQL schema has", state.errors)] : []),
    ...(state.operationErrors.length ? [errorBlock("The GraphQL operations have", state.operationErrors)] : []),
  ]
  return blocks.length ? blocks.join("\n\n") : undefined
}

function costErrors(compact: CompactSchema, cost: Record<string, number>): string[] {
  const types = new Map(compact.types.map((type) => [type.n, type]))
  const errors: string[] = []
  for (const key of Object.keys(cost)) {
    const [name, field] = key.split(".") as [string, string | undefined]
    const type = types.get(name)
    if (!type) errors.push(`server.graphql.cost key "${key}" names no type "${name}" of the schema`)
    else if (
      field !== undefined &&
      !((type.k === "O" || type.k === "I") && type.f.some((entry) => entry.n === field))
    ) {
      errors.push(`server.graphql.cost key "${key}" names no field "${field}" of type "${name}"`)
    }
  }
  return errors
}

const DEFAULT_ROOTS: Record<string, string> = { query: "Query", mutation: "Mutation", subscription: "Subscription" }

type Named = DefinitionNode & { name: NameNode }
const isTypeDefinition = (node: DefinitionNode): node is Named => node.kind.endsWith("TypeDefinition") && "name" in node
const isTypeExtension = (node: DefinitionNode): node is Named => node.kind.endsWith("TypeExtension") && "name" in node
const fieldsOf = (node: DefinitionNode): ReadonlyArray<FieldDefinitionNode> =>
  "fields" in node && node.kind.startsWith("Object") ? (node.fields as ReadonlyArray<FieldDefinitionNode>) : []

/**
 * `addServerGraphQL`: the app's sources, then each module's. A module's root type (`Query`, `Mutation`,
 * `Subscription`, or what the app's `schema { … }` names) extends one an earlier source defines; any other type or
 * root field an earlier source has is an error naming both files.
 */
export function mergeModuleSchemas(
  app: SchemaSource[],
  modules: SchemaSource[],
): { sources: SchemaSource[]; errors: string[] } {
  const roots = new Set(Object.values(DEFAULT_ROOTS))
  for (const { document } of app) {
    for (const node of document.definitions) {
      if (node.kind !== "SchemaDefinition") continue
      for (const { operation } of node.operationTypes) roots.delete(DEFAULT_ROOTS[operation]!)
      for (const { type } of node.operationTypes) roots.add(type.name.value)
    }
  }
  const types = new Map<string, string>()
  const rootFields = new Map<string, string>()
  const note = ({ file, document }: SchemaSource) => {
    for (const node of document.definitions) {
      if (isTypeDefinition(node) && !types.has(node.name.value)) types.set(node.name.value, file)
      if ((isTypeDefinition(node) || isTypeExtension(node)) && roots.has(node.name.value)) {
        for (const field of fieldsOf(node))
          if (!rootFields.has(`${node.name.value}.${field.name.value}`))
            rootFields.set(`${node.name.value}.${field.name.value}`, file)
      }
    }
  }
  app.forEach(note)
  const errors: string[] = []
  const merged = modules.map((source) => {
    const definitions = source.document.definitions.map((node): DefinitionNode => {
      if (!isTypeDefinition(node)) return node
      const name = node.name.value
      const other = types.get(name)
      if (other === undefined) return node
      if (roots.has(name) && node.kind === "ObjectTypeDefinition") {
        const { description: _, ...rest } = node
        return { ...rest, kind: "ObjectTypeExtension" }
      }
      errors.push(`${source.file}: type "${name}" is also defined in ${other}`)
      return node
    })
    for (const node of definitions) {
      if (!(isTypeDefinition(node) || isTypeExtension(node)) || !roots.has(node.name.value)) continue
      for (const field of fieldsOf(node)) {
        const other = rootFields.get(`${node.name.value}.${field.name.value}`)
        if (other !== undefined && other !== source.file)
          errors.push(`${source.file}: field "${node.name.value}.${field.name.value}" is also defined in ${other}`)
      }
    }
    const next = { file: source.file, document: { ...source.document, definitions } }
    note(next)
    return next
  })
  return { sources: [...app, ...merged], errors }
}

/** Scans, parses and builds the schema; undefined, and nothing read, while `server.graphql` is off. Errors are collected, not thrown. */
export async function buildGraphQL(hamur: HamurContext): Promise<GraphQLState | undefined> {
  const { options } = hamur
  const config = options.server.graphql
  if (config === false) return undefined
  const scanned = await scanGraphQL({ serverDir: options.serverDir, srcDir: options.srcDir })
  const added = kitState(hamur).graphql
  const files: GraphQLFiles = {
    ...scanned,
    schemaFiles: [...scanned.schemaFiles, ...added.map(({ schema }) => schema)],
    resolverFiles: [...scanned.resolverFiles, ...added.map(({ resolvers }) => resolvers)],
  }
  const errors: string[] = []

  const read = async (path: string, module?: string): Promise<SchemaSource | undefined> => {
    const file = slashPath(relative(options.rootDir, path))
    let text: string
    try {
      text = await Bun.file(path).text()
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT" || module === undefined) throw error
      errors.push(`${file}: the GraphQL schema of module "${module}" does not exist`)
      return undefined
    }
    try {
      return { file, document: parse(text) }
    } catch (error) {
      if (!(error instanceof GraphQLSyntaxError)) throw error
      errors.push(`${file}:${error.line}:${error.column} ${error.message}`)
      return undefined
    }
  }
  const appSources: SchemaSource[] = []
  for (const path of scanned.schemaFiles) {
    const source = await read(path)
    if (source) appSources.push(source)
  }
  const moduleSources: SchemaSource[] = []
  for (const { schema, module } of added) {
    const source = await read(schema, module ?? "(config)")
    if (source) moduleSources.push(source)
  }
  const state: GraphQLState = { files, errors, operationErrors: [] }
  const { sources, errors: clashes } = mergeModuleSchemas(appSources, moduleSources)
  errors.push(...clashes)
  if (errors.length === 0) {
    const built = buildSchema(sources)
    errors.push(...built.errors.map(formatSchemaError))
    if (built.compact) {
      state.compact = built.compact
      errors.push(...costErrors(built.compact, config.cost))
    }
  }
  for (const route of hamur.serverRoutes) {
    if (route.path === config.path) {
      errors.push(
        `${slashPath(relative(options.rootDir, route.file))}: the server route ${route.method ? `${route.method} ` : ""}${route.path} is the GraphQL endpoint (server.graphql.path); move one of them`,
      )
    }
  }
  if (errors.length) delete state.compact
  const built = await buildOperations(state.compact, files.operationFiles, config, options.rootDir)
  state.operationErrors = built.errors
  if (state.compact) state.operations = built.operations
  return state
}

/** Runs `buildGraphQL` into `hamur.graphql`; a build (not `hamur dev`) with an error fails here. */
export async function refreshGraphQL(hamur: HamurContext): Promise<void> {
  const state = await buildGraphQL(hamur)
  if (state) hamur.graphql = state
  else delete hamur.graphql
  const report = graphqlErrorReport(state)
  if (report && !hamur.options.dev) throw new Error(report)
}

/** The build warning for `.graphql` files under `server/graphql/` while `server.graphql` is off. */
export async function graphqlOffWarning(hamur: HamurContext): Promise<string | undefined> {
  if (hamur.options.server.graphql !== false) return undefined
  const count = await countSchemaFiles({ serverDir: hamur.options.serverDir })
  return count ? diagnostic("HAMUR_W1192", { count, files: count === 1 ? "file" : "files" }) : undefined
}
