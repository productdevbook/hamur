import type { EnvRef } from "hamur"

export type PolarInterval = "day" | "week" | "month" | "year"

/** `fake` is Polar's side played by the module, for `hamur dev` and tests. */
export type PolarServer = "production" | "sandbox" | "fake"

export interface PolarProduct {
  /** The external IDs of the benefits a purchase opens; may be empty. */
  benefits: string[]
  /** Each seat opens the benefits only to its holder. */
  per?: "seat" | "unit"
  /** Set for a subscription. */
  interval?: PolarInterval
  /** Every how many intervals it is paid, such as 3 with `"month"` for a quarter; default 1. */
  intervalCount?: number
}

export interface PolarConfig {
  /** What the app sells, by the product's external ID in Polar. */
  products: Record<string, PolarProduct>
  /** The external IDs of the meters the app counts usage on. */
  meters?: string[]
  /** Default `"production"` in a build and `"fake"` in `hamur dev`; a test build is always the fake. */
  server?: PolarServer
  accessToken?: EnvRef
  /** One webhook secret, or a comma-separated list of them. */
  webhookSecret?: EnvRef
  /** The path of the file that default-exports who pays, `(event) => { id, email?, name?, member?, pays? } | null`; default the signed-in user of `@hamur/auth`. */
  customer?: string
  redirect?: {
    /** Where a visitor without access goes; default `"/pricing"`. */
    pricing?: string
    /** Where the buyer lands after a checkout or the portal; default `"/account"`. */
    account?: string
  }
}
