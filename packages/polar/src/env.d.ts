declare module "#hamur/polar/config" {
  /** The server of the run: the fake in a test build, and in `hamur dev` until `polar.server` says otherwise. */
  export const server: import("./types.ts").PolarServer
  /** `polar.accessToken`; `undefined` where the fake needs none. */
  export const accessToken: import("hamur").EnvRef | undefined
  /** `polar.webhookSecret`; `undefined` where the fake needs none. */
  export const webhookSecret: import("hamur").EnvRef | undefined
}
