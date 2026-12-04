import type { ValidationOptions } from "../../../../../packages/hamur/src/server/graphql/validate.ts"

export type Needle = string | [needle: string, occurrence: number]

export interface ExpectedError {
  rule?: string
  message: string
  at: Needle[]
  code?: string
}

interface Base {
  name: string
  source: string
  schema?: string
  extraSchema?: string
  subscription?: boolean
  options?: ValidationOptions
}

export interface ValidCase extends Base {}

export interface InvalidCase extends Base {
  errors: ExpectedError[]
}

export interface RuleCases {
  valid: ValidCase[]
  invalid: InvalidCase[]
}
