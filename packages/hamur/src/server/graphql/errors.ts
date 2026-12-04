export interface SourceLocation {
  line: number
  column: number
}

export interface GraphQLErrorOptions {
  extensions?: Record<string, unknown>
  cause?: unknown
  locations?: ReadonlyArray<SourceLocation>
  path?: ReadonlyArray<string | number>
}

export class GraphQLError extends Error {
  extensions: Record<string, unknown>
  locations?: ReadonlyArray<SourceLocation>
  path?: ReadonlyArray<string | number>
  /** Set by the executor on a thrown value that is neither a `GraphQLError` nor a `HamurError`. */
  unexpected?: boolean
  /** Set by the executor: the schema coordinate of the failing field. */
  coordinate?: string

  constructor(message: string, options: GraphQLErrorOptions = {}) {
    super(message, options.cause === undefined ? undefined : { cause: options.cause })
    this.name = "GraphQLError"
    this.extensions = options.extensions ?? {}
    this.locations = options.locations
    this.path = options.path
  }
}

export interface FormattedError {
  message: string
  locations?: SourceLocation[]
  path?: Array<string | number>
  extensions?: Record<string, unknown>
}

export interface ErrorLike {
  message: string
  locations?: ReadonlyArray<SourceLocation>
  path?: ReadonlyArray<string | number>
  extensions?: Record<string, unknown>
  unexpected?: boolean
  cause?: unknown
}

export const MASKED_MESSAGE = "Internal server error"

/** `{ message, locations?, path?, extensions? }`; the `rule` of a validation error is not written. */
export function formatError(error: ErrorLike, options: { maskErrors: boolean }): FormattedError {
  const formatted: FormattedError = { message: error.message }
  if (error.locations?.length) formatted.locations = error.locations.map(({ line, column }) => ({ line, column }))
  if (error.path) formatted.path = [...error.path]
  if (error.unexpected) {
    if (options.maskErrors) {
      formatted.message = MASKED_MESSAGE
      formatted.extensions = { code: "INTERNAL_SERVER_ERROR" }
    } else {
      const stack = error.cause instanceof Error ? error.cause.stack : undefined
      if (stack) formatted.extensions = { stack }
    }
  } else if (error.extensions && Object.keys(error.extensions).length > 0) {
    formatted.extensions = { ...error.extensions }
  }
  return formatted
}
