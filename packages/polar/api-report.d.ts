// Written by scripts/api-report.ts from the declarations tsc emits for each entry point; run bun run api-report after a change.

// @hamur/polar
declare module "@hamur/polar" {
  export type BenefitName = NameOf<"benefit">
  export interface HamurPolar {}
  export type MeterName = NameOf<"meter">
  type NameOf<K extends string> = HamurPolar extends Record<K, infer Name extends string> ? Name : string
  export interface PolarConfig {
    products: Record<string, PolarProduct>
    meters?: string[]
    server?: PolarServer
    accessToken?: EnvRef
    webhookSecret?: EnvRef
    customer?: string
    redirect?: {
      pricing?: string
      account?: string
    }
  }
  export type PolarInterval = "day" | "week" | "month" | "year"
  export interface PolarProduct {
    benefits: string[]
    interval?: PolarInterval
  }
  export type PolarServer = "production" | "sandbox" | "fake"
  export type ProductName = NameOf<"product">
  const _default: import("hamur/kit").HamurModule<PolarConfig, PolarConfig>
  export { _default as default }
}

// @hamur/polar/server
declare module "@hamur/polar/server" {
  type PolarMethod = "GET" | "POST" | "PUT" | "PATCH" | "DELETE"
  export class PolarRefusedError extends Error {
    readonly status: number
    readonly type: string | undefined
    readonly detail: unknown
    constructor(request: string, status: number, type: string | undefined, detail: unknown)
  }
  interface PolarRequestOptions {
    body?: unknown
    query?: Record<string, QueryValue | readonly QueryValue[] | undefined>
  }
  type QueryValue = string | number | boolean
  export function polarRequest(method: PolarMethod, path: string, options?: PolarRequestOptions): Promise<unknown>
}

// @hamur/polar/middleware
declare module "@hamur/polar/middleware" {}

// @hamur/polar/test
declare module "@hamur/polar/test" {}

// @hamur/polar/cli
declare module "@hamur/polar/cli" {}
