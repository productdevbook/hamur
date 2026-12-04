import type { Needle } from "./validation/types.ts"

export type { Needle }

export type CaseResolvers = Record<string, unknown>

export interface ExpectedError {
  message: string
  at?: Needle[]
  path?: Array<string | number>
  extensions?: Record<string, unknown>
}

export interface ExecutionCase {
  section: string
  name: string
  schema: string
  resolvers: () => CaseResolvers
  query: string
  operationName?: string
  variables?: Record<string, unknown>
  data: unknown
  errors?: ExpectedError[]
  verify?: () => void
}
