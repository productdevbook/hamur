import { createError, isHamurError } from "../../app/error.ts"
import type { ResolvedGraphQLConfig } from "../../config/graphql.ts"
import { readBodyBytes } from "../body.ts"
import { reportError, useLogger, type HamurEvent } from "../event.ts"
import { errorJson, toResponse } from "../handler.ts"
import { once } from "../in-flight.ts"
import type { DocumentNode, OperationDefinitionNode } from "./ast.ts"
import { createLRU } from "./cache.ts"
import { execute, createPlanStore, inputTypesFor, type PlanStore } from "./execute.ts"
import { formatError, GraphQLError, type ErrorLike } from "./errors.ts"
import { checkCost, checkStaticLimits } from "./limits.ts"
import type { GraphQLSyntaxError } from "./lexer.ts"
import type { parse } from "./parser.ts"
import { loadSchema, type CompactSchema, type GraphQLSchema } from "./schema.ts"
import { loadResolvers, type GraphQLResolverModules, type LoadedResolvers } from "./resolvers.ts"
import type { validate } from "./validate.ts"
import { coerceVariableValues } from "./values.ts"

/** A trusted document of `#hamur/graphql-documents`: parsed, validated and measured at build. */
export interface CompactDocument {
  /** One operation and the fragments it spreads, sorted by name. */
  document: DocumentNode
  depth: number
  aliases: number
}

export interface CreateGraphQLOptions {
  config: ResolvedGraphQLConfig
  schema: CompactSchema
  resolvers: GraphQLResolverModules
  documents?: Record<string, CompactDocument>
  parse?: typeof parse
  validate?: typeof validate
  /** The module `introspection.ts`; absent when introspection is off, in which case `__schema` and `__type` are refused. */
  introspection?: typeof import("./introspection.ts")
  /** The module `subscribe.ts`; passed only when the schema has a subscription root. */
  subscriptions?: typeof import("./subscribe.ts")
  /** Receives every error that is neither a `GraphQLError` nor a `HamurError`: the server `error` hook. */
  onError?: (error: unknown, event: HamurEvent) => void | Promise<void>
  dev: boolean
}

export interface GraphQLServer {
  path: string
  serve(event: HamurEvent): Promise<Response>
}

interface Media {
  type: string
  modern: boolean
}

interface Params {
  query?: string
  documentId?: string
  operationName?: string
  variables?: Record<string, unknown>
}

interface Entry {
  document?: DocumentNode
  parseErrors?: ErrorLike[]
  errors: ErrorLike[]
  plans: PlanStore
  limits: Map<OperationDefinitionNode, ErrorLike[]>
  /** The cost check of an operation without variables, whose cost cannot change between requests. */
  costs: Map<OperationDefinitionNode, ErrorLike | null>
}

interface Problem {
  status: 400 | 422
  errors: ErrorLike[]
}

type CompileQuery = (rt: Runtime, query: string) => Entry | Problem

interface Runtime {
  schema: GraphQLSchema
  resolvers: LoadedResolvers
}

class ParameterError extends Error {
  readonly status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

const MODERN: Media = { type: "application/graphql-response+json; charset=utf-8", modern: true }
const LEGACY: Media = { type: "application/json; charset=utf-8", modern: false }
/** A request that accepts `text/event-stream` and neither JSON type: answered like MODERN until the operation is known. */
const STREAM: Media = { type: MODERN.type, modern: true }
const NOT_ACCEPTABLE = "Use accept: application/graphql-response+json or application/json"
const decoder = new TextDecoder("utf-8", { fatal: true })

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value)

function quality(accept: string, type: string): number {
  const [major] = type.split("/")
  let best = -1
  let result = 0
  for (const part of accept.split(",")) {
    const [range = "", ...params] = part.trim().toLowerCase().split(";")
    const specificity = range.trim() === type ? 2 : range.trim() === `${major}/*` ? 1 : range.trim() === "*/*" ? 0 : -1
    if (specificity <= best) continue
    const q = params.map((param) => param.trim()).find((param) => param.startsWith("q="))
    const value = q ? Number(q.slice(2)) : 1
    best = specificity
    result = Number.isFinite(value) ? value : 0
  }
  return result
}

function negotiate(accept: string | null): Media | undefined {
  if (accept === null || accept.trim() === "") return LEGACY
  if (quality(accept, "application/graphql-response+json") > 0) return MODERN
  if (quality(accept, "application/json") > 0) return LEGACY
  return undefined
}

function problem(status: 400 | 422, message: string, code: string, locations?: ErrorLike["locations"]): Problem {
  return { status, errors: [new GraphQLError(message, { extensions: { code }, locations })] }
}

function jsonParam(text: string, name: string): Record<string, unknown> | undefined {
  let value: unknown
  try {
    value = JSON.parse(text)
  } catch {
    throw new ParameterError(400, `The "${name}" parameter is not valid JSON`)
  }
  if (value === null) return undefined
  if (!isObject(value)) throw new ParameterError(400, `The "${name}" parameter must be a JSON object`)
  return value
}

function checkParams(source: Record<string, unknown>): Params {
  const text = (name: string): string | undefined => {
    const value = source[name]
    if (value === undefined || value === null) return undefined
    if (typeof value !== "string") throw new ParameterError(400, `The "${name}" parameter must be a string`)
    return value
  }
  const object = (name: string): Record<string, unknown> | undefined => {
    const value = source[name]
    if (value === undefined || value === null) return undefined
    if (!isObject(value)) throw new ParameterError(400, `The "${name}" parameter must be an object`)
    return value
  }
  const query = text("query")
  const documentId = text("documentId")
  if ((query === undefined) === (documentId === undefined)) {
    throw new ParameterError(
      400,
      query === undefined
        ? 'The request needs a "query" or a "documentId"'
        : 'The request cannot have both "query" and "documentId"',
    )
  }
  const operationName = text("operationName")
  const variables = object("variables")
  object("extensions")
  return { query, documentId, operationName, variables }
}

function readQuery(event: HamurEvent): Params {
  const source: Record<string, unknown> = {}
  for (const name of ["query", "documentId", "operationName"]) {
    const value = event.url.searchParams.get(name)
    if (value) source[name] = value
  }
  for (const name of ["variables", "extensions"]) {
    const value = event.url.searchParams.get(name)
    if (value) source[name] = jsonParam(value, name)
  }
  return checkParams(source)
}

async function readJson(event: HamurEvent): Promise<Params> {
  const header = event.request.headers.get("content-type")
  const [type = "", ...parameters] = (header ?? "").split(";").map((part) => part.trim())
  const charset = parameters.find((parameter) => parameter.toLowerCase().startsWith("charset="))
  const charsetValue = charset?.slice(8).replace(/^"|"$/g, "").toLowerCase()
  if (type.toLowerCase() !== "application/json" || (charsetValue !== undefined && charsetValue !== "utf-8")) {
    throw new ParameterError(415, "Expected content-type: application/json")
  }
  const raw = await readBodyBytes(event)
  if (!raw) throw new ParameterError(400, "The request body is empty")
  let body: unknown
  try {
    body = JSON.parse(decoder.decode(raw))
  } catch {
    throw new ParameterError(400, "Invalid JSON body")
  }
  if (!isObject(body))
    throw new ParameterError(
      400,
      Array.isArray(body) ? "Batched requests are not supported" : "The body must be a JSON object",
    )
  return checkParams(body)
}

export function createGraphQL(options: CreateGraphQLOptions): GraphQLServer {
  return createEndpoint(options, queryCompiler(options))
}

/** `createGraphQL` for a build with `documents: "trusted"`: it answers `documentId` alone, so the query path stays out of the bundle. */
export function createTrustedGraphQL(options: CreateGraphQLOptions): GraphQLServer {
  return createEndpoint(options, undefined)
}

function queryCompiler(options: CreateGraphQLOptions): CompileQuery | undefined {
  const { config, dev, parse, validate } = options
  if ((config.documents === "trusted" && !dev) || !parse || !validate) return undefined
  const cache = createLRU<string, Entry>(config.cache.documents)
  const encoder = new TextEncoder()
  const introspection = config.introspection && options.introspection !== undefined

  const compile = (schema: GraphQLSchema, query: string): Entry => {
    const entry: Entry = { errors: [], plans: createPlanStore(), limits: new Map(), costs: new Map() }
    try {
      entry.document = parse(query, config.limits.tokens === false ? {} : { maxTokens: config.limits.tokens })
    } catch (error) {
      // Matched by name: importing the class would pull the lexer into a trusted build, which has no parser.
      if (!(error instanceof Error) || error.name !== "GraphQLSyntaxError") throw error
      const { locations } = error as GraphQLSyntaxError
      entry.parseErrors = [new GraphQLError(error.message, { extensions: { code: "GRAPHQL_PARSE_FAILED" }, locations })]
      return entry
    }
    entry.errors = validate(schema, entry.document, { suggestions: config.suggestions, introspection })
    if (entry.errors.length === 0) {
      for (const definition of entry.document.definitions) {
        if (definition.kind === "OperationDefinition")
          entry.limits.set(definition, checkStaticLimits(entry.document, definition, config.limits))
      }
    }
    return entry
  }

  return (rt, query) => {
    const { documentBytes } = config.limits
    if (
      query.length > documentBytes ||
      (query.length * 3 > documentBytes && encoder.encode(query).byteLength > documentBytes)
    ) {
      return problem(400, `The document is larger than the limit of ${documentBytes} bytes.`, "GRAPHQL_PARSE_FAILED")
    }
    let entry = cache.get(query)
    if (!entry) {
      if (config.documents === "trusted")
        useLogger()
          .child({ name: "hamur" })
          .warn("graphql: a document that is not a trusted document was sent (documents is trusted)")
      entry = compile(rt.schema, query)
      cache.set(query, entry)
    }
    return entry
  }
}

function createEndpoint(options: CreateGraphQLOptions, compileQuery: CompileQuery | undefined): GraphQLServer {
  const { config, dev } = options
  const persisted = new Map<string, Entry>()
  const introspection = config.introspection ? options.introspection : undefined
  const load = once(async (): Promise<Runtime> => {
    try {
      const base = loadSchema(options.schema)
      const resolvers = await loadResolvers(options.resolvers, base, options.subscriptions?.loadSubscriber)
      return { schema: introspection ? introspection.extendSchema(base, resolvers) : base, resolvers }
    } catch (error) {
      useLogger().child({ name: "hamur" }).error(error, "graphql: the resolvers could not be loaded")
      throw error
    }
  })

  function httpError(event: HamurEvent, status: number, message: string, allow?: string): Response {
    const headers = new Headers(event.response.headers)
    if (allow) headers.set("allow", allow)
    return errorJson(createError({ status, message: status === 405 ? undefined : message }), headers)
  }

  function send(event: HamurEvent, media: Media, status: number, body: unknown): Response {
    return toResponse(new Response(JSON.stringify(body), { status, headers: { "content-type": media.type } }), event)
  }

  function fail(event: HamurEvent, media: Media, { status, errors }: Problem): Response {
    return send(event, media, media.modern ? status : 200, {
      errors: errors.map((error) => formatError(error, { maskErrors: false })),
    })
  }

  function entryFor(rt: Runtime, params: Params): Entry | Problem {
    if (params.documentId !== undefined) {
      const found =
        options.documents && Object.hasOwn(options.documents, params.documentId)
          ? options.documents[params.documentId]
          : undefined
      if (!found) return problem(400, `Unknown document ID "${params.documentId}".`, "PERSISTED_DOCUMENT_NOT_FOUND")
      let entry = persisted.get(params.documentId)
      if (!entry) {
        entry = { document: found.document, errors: [], plans: createPlanStore(), limits: new Map(), costs: new Map() }
        persisted.set(params.documentId, entry)
      }
      return entry
    }
    if (!compileQuery)
      return problem(400, "Only persisted documents are accepted; send a documentId.", "PERSISTED_DOCUMENT_REQUIRED")
    return compileQuery(rt, params.query!)
  }

  function pickOperation(document: DocumentNode, name: string | undefined): OperationDefinitionNode | Problem {
    const operations = document.definitions.filter(
      (definition): definition is OperationDefinitionNode => definition.kind === "OperationDefinition",
    )
    if (name !== undefined) {
      const found = operations.find((operation) => operation.name?.value === name)
      return found ?? problem(400, `Unknown operation named "${name}".`, "OPERATION_NOT_FOUND")
    }
    if (operations.length === 1) return operations[0]!
    return problem(
      400,
      operations.length === 0
        ? "The document contains no operation."
        : "Must provide an operation name if the document contains multiple operations.",
      "OPERATION_NOT_FOUND",
    )
  }

  async function run(event: HamurEvent, media: Media, rt: Runtime, params: Params): Promise<Response> {
    const entry = entryFor(rt, params)
    if ("status" in entry) return fail(event, media, entry)
    if (entry.parseErrors) return fail(event, media, { status: 400, errors: entry.parseErrors })
    if (entry.errors.length > 0) return fail(event, media, { status: 422, errors: entry.errors })
    const document = entry.document!
    const operation = pickOperation(document, params.operationName)
    if ("status" in operation) return fail(event, media, operation)
    if (event.method === "GET" && operation.operation === "mutation") {
      return httpError(event, 405, "A mutation cannot be sent with GET", "POST")
    }
    const subscription = operation.operation === "subscription"
    const refused = subscription ? options.subscriptions!.refuse(event) : media === STREAM && NOT_ACCEPTABLE
    if (refused) return httpError(event, 406, refused)

    const limits = entry.limits.get(operation) ?? []
    if (limits.length > 0) return fail(event, media, { status: 422, errors: limits })

    const coerced = coerceVariableValues(
      inputTypesFor(rt.schema, rt.resolvers),
      operation.variableDefinitions,
      params.variables,
    )
    if (coerced.errors.length > 0) {
      return fail(event, media, {
        status: 422,
        errors: coerced.errors.map(
          ({ message, line, column }) =>
            new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" }, locations: [{ line, column }] }),
        ),
      })
    }
    let overCost = entry.costs.get(operation)
    if (overCost === undefined) {
      overCost =
        checkCost(rt.schema, document, operation, config.limits, { cost: config.cost, variables: coerced.values }) ??
        null
      if (operation.variableDefinitions.length === 0) entry.costs.set(operation, overCost)
    }
    if (overCost) return fail(event, media, { status: 422, errors: [overCost] })

    const context = { event, ...(rt.resolvers.context ? await rt.resolvers.context(event) : {}) }
    const args = {
      schema: rt.schema,
      resolvers: rt.resolvers,
      document,
      operation,
      plans: entry.plans,
      variables: coerced.values,
      context,
      signal: event.request.signal,
    }
    if (subscription)
      return options.subscriptions!.serveSubscription({
        event,
        args,
        maskErrors: config.maskErrors,
        heartbeat: config.heartbeat,
        onError: options.onError,
      })
    const result = await execute(args)

    const errors = result.errors?.map((error) => formatError(error, { maskErrors: config.maskErrors }))
    for (const error of result.errors ?? []) {
      if (!error.unexpected) continue
      try {
        await (options.onError ?? ((cause, caller) => reportError(caller, cause, "graphql")))(
          error.cause ?? error,
          event,
        )
      } catch (hookError) {
        useLogger(event).error(hookError, undefined, { phase: "hook" })
      }
    }
    return send(event, media, 200, errors ? { errors, data: result.data } : { data: result.data })
  }

  return {
    path: config.path,
    async serve(event) {
      const method = event.request.method
      if (method !== "GET" && method !== "POST") return httpError(event, 405, "Method Not Allowed", "GET, POST")
      const accept = event.request.headers.get("accept")
      const media = negotiate(accept) ?? (options.subscriptions?.acceptsEventStream(accept) ? STREAM : undefined)
      if (!media) return httpError(event, 406, NOT_ACCEPTABLE)

      let rt: Runtime
      try {
        rt = await load()
      } catch (error) {
        const message = dev && error instanceof Error ? error.message : "Internal server error"
        return send(event, media, 500, { errors: [{ message, extensions: { code: "INTERNAL_SERVER_ERROR" } }] })
      }

      let params: Params
      try {
        params = method === "GET" ? readQuery(event) : await readJson(event)
      } catch (error) {
        if (error instanceof ParameterError) return httpError(event, error.status, error.message)
        if (isHamurError(error)) return errorJson(error, new Headers(event.response.headers))
        throw error
      }
      return run(event, media, rt, params)
    },
  }
}
