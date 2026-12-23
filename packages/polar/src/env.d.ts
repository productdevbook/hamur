declare module "#hamur/polar/config" {
  /** The server of the run: the fake in a test build, and in `hamur dev` until `polar.server` says otherwise. */
  export const server: import("./types.ts").PolarServer
  /** `polar.accessToken`; `undefined` where the fake needs none. */
  export const accessToken: import("hamur").EnvRef | undefined
  /** `polar.webhookSecret`; `undefined` where the fake needs none. */
  export const webhookSecret: import("hamur").EnvRef | undefined
  export const products: Record<string, import("./types.ts").PolarProduct>
  export const meters: readonly string[]
  export const redirect: Required<NonNullable<import("./types.ts").PolarConfig["redirect"]>>
}

declare module "#hamur/polar/customer" {
  /** The function of the file in `polar.customer`; `undefined` without one. */
  export const customerFile: ((event: import("hamur/server").HamurEvent) => Promise<unknown>) | undefined
  /** The `user` of the session; `undefined` where `polar.customer` says who pays. */
  export const sessionUser: ((event: import("hamur/server").HamurEvent) => Promise<unknown>) | undefined
}
