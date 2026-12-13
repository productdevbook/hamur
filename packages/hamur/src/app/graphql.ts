import { $fetch, readingFetch } from "./fetch.ts"
import { FetchError, type FetchOptions } from "../shared/fetch.ts"
import { DiagnosticError } from "../shared/diagnostic-link.ts"
import { HAMUR_E3025 } from "../shared/diagnostics/client/HAMUR_E3025.ts"

/** An operation of `app/graphql/`, as `#hamur/graphql-operations` exports it: its ID, never its text. */
export interface TypedDocument<Data = unknown, Variables = Record<string, unknown>> {
  readonly documentId: string
  readonly operationName: string
  readonly kind: "query" | "mutation" | "subscription"
  /** Types only; never set. */
  readonly __types?: { data: Data; variables: Variables }
}

export interface GraphQLResponseError {
  message: string
  locations?: Array<{ line: number; column: number }>
  path?: Array<string | number>
  extensions?: Record<string, unknown>
}

export interface GraphQLResponse<Data = unknown> {
  data?: Data | null
  errors?: GraphQLResponseError[]
  extensions?: Record<string, unknown>
}

export interface GraphQLRequestOptions {
  /** `POST` by default; `GET` sends queries only. */
  method?: "GET" | "POST"
  headers?: HeadersInit
  signal?: AbortSignal
}

type VariablesArgs<Variables> = {} extends Variables
  ? [variables?: Variables, options?: GraphQLRequestOptions]
  : [variables: Variables, options?: GraphQLRequestOptions]

let endpoint = "/api/graphql"

/** Called by `#hamur/graphql-operations` with `server.graphql.path`; `$fetch` puts the base the app started with before it. */
export function setGraphQLEndpoint(path: string): void {
  endpoint = path
}

function isResponse(body: unknown): body is GraphQLResponse<never> {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return false
  const { data, errors } = body as Record<string, unknown>
  return (errors === undefined || Array.isArray(errors)) && (errors !== undefined || data !== undefined)
}

/** Runs a trusted document through `$fetch`, in process during SSR; any well-formed GraphQL response is returned, whatever its status. */
export async function $graphql<Data, Variables>(
  document: TypedDocument<Data, Variables>,
  ...[variables, options = {}]: VariablesArgs<Variables>
): Promise<GraphQLResponse<Data>> {
  const method = options.method ?? "POST"
  if (method === "GET" && document.kind !== "query")
    throw new DiagnosticError(HAMUR_E3025, { kind: document.kind, operation: document.operationName })
  const headers = new Headers(options.headers)
  if (!headers.has("accept")) headers.set("accept", "application/graphql-response+json")
  const request: FetchOptions = { method, headers, signal: options.signal, responseType: "json" }
  if (method === "GET")
    request.query = {
      documentId: document.documentId,
      variables: variables === undefined ? undefined : JSON.stringify(variables),
    }
  else
    request.body =
      variables === undefined ? { documentId: document.documentId } : { documentId: document.documentId, variables }

  let result: { response: Response; data: unknown }
  try {
    result = await (document.kind === "query" ? readingFetch : $fetch).raw(endpoint, request)
  } catch (error) {
    if (error instanceof FetchError && isResponse(error.data)) return error.data
    throw error
  }
  if (!isResponse(result.data)) {
    throw new FetchError(endpoint, method, result.response.status, result.response.statusText, result.data)
  }
  return result.data as GraphQLResponse<Data>
}
