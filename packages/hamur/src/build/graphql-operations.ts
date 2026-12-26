import { relative } from "node:path"
import { slashPath } from "../shared/slash-path.ts"
import type { ResolvedGraphQLConfig } from "../config/graphql.ts"
import type {
  DocumentNode,
  FragmentDefinitionNode,
  OperationDefinitionNode,
  SelectionSetNode,
} from "../server/graphql/ast.ts"
import { extendSchema } from "../server/graphql/introspection.ts"
import { GraphQLSyntaxError } from "../server/graphql/lexer.ts"
import { aliasCount, checkCost, checkStaticLimits, operationDepth } from "../server/graphql/limits.ts"
import { parse } from "../server/graphql/parser.ts"
import { print } from "../server/graphql/printer.ts"
import { inputTypesOf, loadSchema, type CompactSchema } from "../server/graphql/schema.ts"
import { validate } from "../server/graphql/validate.ts"
import { coerceVariableValues } from "../server/graphql/values.ts"

// with what a module cannot declare and the name the generated module imports
const RESERVED_WORDS = new Set(
  "arguments eval setGraphQLEndpoint await break case catch class const continue debugger default delete do else enum export extends false finally for function if implements import in instanceof interface let new null package private protected public return static super switch this throw true try typeof var void while with yield".split(
    " ",
  ),
)

/** The export name of an operation: its own, unless that is a reserved word, which only `export { … as name }` can carry. */
export const operationBinding = (name: string): string => (RESERVED_WORDS.has(name) ? `operation$${name}` : name)

/** One operation of `app/graphql/`. */
export interface GraphQLOperation {
  name: string
  kind: "query" | "mutation" | "subscription"
  /** Relative to `rootDir`. */
  file: string
  documentId: string
  /** The operation and the fragments it spreads, sorted by name. */
  document: DocumentNode
  depth: number
  aliases: number
}

function usedFragments(
  operation: OperationDefinitionNode,
  fragments: Map<string, FragmentDefinitionNode>,
): FragmentDefinitionNode[] {
  const used = new Map<string, FragmentDefinitionNode>()
  const walk = (set: SelectionSetNode) => {
    for (const selection of set.selections) {
      if (selection.kind === "FragmentSpread") {
        const fragment = fragments.get(selection.name.value)
        if (fragment && !used.has(fragment.name.value)) {
          used.set(fragment.name.value, fragment)
          walk(fragment.selectionSet)
        }
      } else if (selection.selectionSet) {
        walk(selection.selectionSet)
      }
    }
  }
  walk(operation.selectionSet)
  return [...used.values()].sort((a, b) => (a.name.value < b.name.value ? -1 : a.name.value > b.name.value ? 1 : 0))
}

/** `"sha256:" + <lowercase hex SHA-256>` of the text. */
export async function documentIdOf(text: string): Promise<string> {
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)))
  return `sha256:${Array.from(digest, (byte) => byte.toString(16).padStart(2, "0")).join("")}`
}

/** The operation with the fragments it spreads, from any file, in the form its `documentId` is taken of. */
export function canonicalDocument(
  document: DocumentNode,
  operation: OperationDefinitionNode,
  fragments: Map<string, FragmentDefinitionNode>,
): DocumentNode {
  return { kind: "Document", loc: document.loc, definitions: [operation, ...usedFragments(operation, fragments)] }
}

interface Located {
  file: string
  line: number
  column: number
  message: string
}

interface ParsedFile {
  file: string
  text: string
  document: DocumentNode
  /** The line of the joined text that is this file's first line. */
  firstLine: number
}

/** Rules whose cross-file form `buildOperations` reports itself, naming both places. */
const OWN_RULES = new Set(["5.2.2.1", "5.2.3.1", "5.5.1.1"])

/**
 * Parses every operation file, checks the operation names and the one fragment namespace of all files,
 * validates the files as one document, checks the limits at default variables and hashes each operation. Without
 * `compact` (the schema did not build) only the parse and name checks run. Any error leaves `operations` empty.
 */
export async function buildOperations(
  compact: CompactSchema | undefined,
  files: ReadonlyArray<string>,
  config: ResolvedGraphQLConfig,
  rootDir: string,
): Promise<{ operations: GraphQLOperation[]; errors: string[] }> {
  const errors: Located[] = []
  const parsed: ParsedFile[] = []
  let firstLine = 1
  for (const path of files) {
    const file = slashPath(relative(rootDir, path))
    const text = await Bun.file(path).text()
    try {
      parsed.push({ file, text, document: parse(text), firstLine })
    } catch (error) {
      if (!(error instanceof GraphQLSyntaxError)) throw error
      errors.push({ file, line: error.line, column: error.column, message: error.message })
    }
    firstLine += text.split("\n").length
  }

  const operationsAt = new Map<string, string>()
  const fragmentsAt = new Map<string, string>()
  const fragments = new Map<string, FragmentDefinitionNode>()
  const named: Array<{
    source: ParsedFile
    operation: OperationDefinitionNode & { name: NonNullable<OperationDefinitionNode["name"]> }
  }> = []
  for (const source of parsed) {
    for (const definition of source.document.definitions) {
      const at = { file: source.file, line: definition.loc.line, column: definition.loc.column }
      const place = `${at.file}:${at.line}:${at.column}`
      if (definition.kind === "FragmentDefinition") {
        const other = fragmentsAt.get(definition.name.value)
        if (other)
          errors.push({
            ...at,
            message: `The fragment name "${definition.name.value}" is also used at ${other}; fragment names are shared across app/graphql.`,
          })
        else {
          fragmentsAt.set(definition.name.value, place)
          fragments.set(definition.name.value, definition)
        }
      } else if (definition.kind === "OperationDefinition") {
        if (!definition.name) {
          errors.push({ ...at, message: "An operation in app/graphql needs a name." })
          continue
        }
        const other = operationsAt.get(definition.name.value)
        if (other)
          errors.push({
            ...at,
            message: `The operation name "${definition.name.value}" is also used at ${other}; names are unique across app/graphql.`,
          })
        else operationsAt.set(definition.name.value, place)
        named.push({ source, operation: definition as (typeof named)[number]["operation"] })
      }
    }
  }

  const operations: GraphQLOperation[] = []
  if (compact && parsed.length && errors.length === 0) {
    const base = loadSchema(compact)
    const schema = config.introspection
      ? extendSchema(base, { fields: new Map(), abstract: new Map(), scalars: new Map() })
      : base
    // One text for all files, so a fragment of one file is defined and used in another; a line maps back by range.
    const joined = parse(parsed.map((source) => source.text).join("\n"))
    const locate = (at: { line: number; column: number } | undefined) => {
      const source = at ? parsed.findLast((candidate) => candidate.firstLine <= at.line)! : parsed[0]!
      return { file: source.file, line: at ? at.line - source.firstLine + 1 : 1, column: at?.column ?? 1 }
    }
    for (const error of validate(schema, joined, { suggestions: true, introspection: config.introspection })) {
      if (!OWN_RULES.has(error.rule)) errors.push({ ...locate(error.locations[0]), message: error.message })
    }
    if (errors.length === 0) {
      const types = inputTypesOf(schema)
      for (const { source, operation } of named) {
        const canonical = canonicalDocument(source.document, operation, fragments)
        const variables = coerceVariableValues(types, operation.variableDefinitions, {}).values
        const overCost = checkCost(schema, canonical, operation, config.limits, { cost: config.cost, variables })
        for (const error of [
          ...checkStaticLimits(canonical, operation, config.limits),
          ...(overCost ? [overCost] : []),
        ]) {
          errors.push({ file: source.file, ...error.locations[0]!, message: error.message })
        }
        operations.push({
          name: operation.name.value,
          kind: operation.operation as GraphQLOperation["kind"],
          file: source.file,
          documentId: await documentIdOf(print(canonical)),
          document: canonical,
          depth: operationDepth(canonical, operation),
          aliases: aliasCount(canonical, operation),
        })
      }
    }
  }

  const order = new Map(files.map((path, index) => [slashPath(relative(rootDir, path)), index]))
  errors.sort((a, b) => order.get(a.file)! - order.get(b.file)! || a.line - b.line || a.column - b.column)
  return {
    operations: errors.length ? [] : operations,
    errors: errors.map(({ file, line, column, message }) => `${file}:${line}:${column} ${message}`),
  }
}
